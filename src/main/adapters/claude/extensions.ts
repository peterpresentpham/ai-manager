import { readdir, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { t } from '../../../shared/i18n';
import type { TExtension } from '../../../shared/types';
import { isInside, resolveAllowed } from '../../security/paths';
import { redact } from '../../security/redact';
import { asArray, asObject } from '../values';

const MAX_BODY = 50_000;

type TContext = {
  root: string;
  /** Real paths of files outside `root` that the user has allowed one by one. */
  granted: readonly string[];
};

/** Names inside a folder of the profile. A missing folder, or one leading outside, is empty. */
async function names(root: string, dir: string): Promise<string[]> {
  try {
    return (await readdir(await resolveAllowed([root], dir))).sort();
  } catch {
    return [];
  }
}

/** `name` and `description` from the frontmatter, and the text after it. */
function parseMarkdown(text: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  const lines = match?.[1]?.split(/\r?\n/) ?? [];
  const field = (key: string): string => {
    const at = lines.findIndex((line) => line.startsWith(`${key}:`));
    if (at < 0) return '';
    let value = lines[at].slice(key.length + 1).trim();
    // `>` or `|` means the value is on the indented lines below
    if (/^[>|][+-]?$/.test(value)) {
      const rest = lines.slice(at + 1);
      const end = rest.findIndex((line) => line && !/^\s/.test(line));
      value = rest
        .slice(0, end < 0 ? undefined : end)
        .map((line) => line.trim())
        .join(' ')
        .trim();
    }
    return value.replace(/^(["'])(.*)\1$/, '$2');
  };
  return {
    name: field('name'),
    description: field('description'),
    body: text.slice(match?.[0].length ?? 0).trim(),
  };
}

/**
 * One agent or skill file. A link leading outside the profile is listed but not read until the
 * user allows that exact file.
 */
async function readExtension(
  { root, granted }: TContext,
  file: string,
  fallbackName: string,
  source: string
): Promise<TExtension | null> {
  try {
    const real = await realpath(file);
    // only markdown, so a link cannot be used to show some other kind of file
    if (!real.endsWith('.md')) return null;
    const inside = isInside(root, real);
    if (!inside && !granted.includes(real)) {
      return { name: fallbackName, description: '', source, path: real, body: null };
    }
    const text = await readFile(await resolveAllowed([inside ? root : real], file), 'utf8');
    const { name, description, body } = parseMarkdown(text);
    return {
      name: name || fallbackName,
      description: redact(description),
      source,
      path: real,
      body: redact(body.slice(0, MAX_BODY)),
    };
  } catch {
    return null; // no such file, or it cannot be read
  }
}

/** The `agents/` and `skills/` folders found in `base`. */
async function readFrom(context: TContext, base: string, source: string) {
  const { root } = context;
  const agents = (await names(root, path.join(base, 'agents')))
    .filter((n) => n.endsWith('.md'))
    .map((n) => readExtension(context, path.join(base, 'agents', n), n.slice(0, -3), source));
  const skills = (await names(root, path.join(base, 'skills'))).map((n) =>
    readExtension(context, path.join(base, 'skills', n, 'SKILL.md'), n, source)
  );
  const found = async (list: Promise<TExtension | null>[]) =>
    (await Promise.all(list)).filter((e) => e !== null);
  return { agents: await found(agents), skills: await found(skills) };
}

/** Folders of installed plugins, with the plugin name. The marketplace catalog is not installed. */
async function pluginDirs(root: string): Promise<[dir: string, name: string][]> {
  const found: [string, string][] = [];

  const synced = path.join(root, 'plugins', 'synced');
  for (const bucket of await names(root, synced)) {
    for (const name of await names(root, path.join(synced, bucket))) {
      found.push([path.join(synced, bucket, name), name]);
    }
  }

  try {
    const file = path.join(root, 'plugins', 'installed_plugins.json');
    const json = asObject(JSON.parse(await readFile(await resolveAllowed([root], file), 'utf8')));
    for (const [id, installs] of Object.entries(asObject(json.plugins))) {
      for (const install of asArray(installs).map(asObject)) {
        // paths outside the profile are rejected later by resolveAllowed
        if (typeof install.installPath === 'string')
          found.push([install.installPath, id.split('@')[0]]);
      }
    }
  } catch {
    // no plugin installed from a marketplace
  }
  return found;
}

/** Agents and skills of a Claude Code profile: the user's own, synced ones and plugin ones. */
export async function readExtensions(root: string, granted: readonly string[]) {
  const context = { root, granted };
  const own = await readFrom(context, root, t('Tự cài', 'Installed by you'));
  const agents = [...own.agents];
  const skills = [...own.skills];

  // skills synced from claude.ai: skills/synced/<account>/<name>/SKILL.md
  const synced = path.join(root, 'skills', 'synced');
  for (const bucket of await names(root, synced)) {
    for (const name of await names(root, path.join(synced, bucket))) {
      const file = path.join(synced, bucket, name, 'SKILL.md');
      const skill = await readExtension(context, file, name, 'claude.ai');
      if (skill) skills.push(skill);
    }
  }

  for (const [dir, name] of await pluginDirs(root)) {
    const plugin = await readFrom(context, dir, `Plugin ${name}`);
    agents.push(...plugin.agents);
    skills.push(...plugin.skills);
  }
  return { agents, skills };
}
