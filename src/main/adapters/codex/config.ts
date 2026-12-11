import { t } from '../../../shared/i18n';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'smol-toml';
import type { TConfig } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { mask, redact } from '../../security/redact';
import { asArray, asObject, asText, toSettingValue } from '../values';

const FILE = 'config.toml';
/** Tables that have their own page, so Settings does not repeat them. */
const OWN_PAGE = ['mcp_servers', 'plugins', 'projects'];
/** Tables whose child keys are user-chosen names (server names, paths), not field names. */
const NAMED = ['mcp_servers', 'plugins', 'projects', 'marketplaces'];
/** Values of these tables inside an MCP server are never sent out. */
const SECRET_TABLES = ['env', 'http_headers', 'env_http_headers'];

const DECISIONS = { allow: 'allow', prompt: 'ask', forbidden: 'deny' } as const;

const isMissing = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT';

async function readText(root: string, file: string): Promise<string> {
  return readFile(await resolveAllowed([root], file), 'utf8');
}

function hideServerSecrets(server: unknown): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(asObject(server)).map(([key, value]) => [
      key,
      SECRET_TABLES.includes(key)
        ? Object.fromEntries(Object.keys(asObject(value)).map((name) => [name, '••••']))
        : mask(value, key),
    ])
  );
}

/** Masks secrets in one top-level entry of `config.toml`. */
function maskEntry(key: string, value: unknown): unknown {
  if (!NAMED.includes(key)) return mask(value, key);
  return Object.fromEntries(
    Object.entries(asObject(value)).map(([name, inner]) => [
      name,
      key === 'mcp_servers' ? hideServerSecrets(inner) : mask(inner),
    ])
  );
}

function readToml(config: TConfig, toml: Record<string, unknown>): void {
  const masked = Object.entries(toml).map(([key, value]) => [key, maskEntry(key, value)] as const);
  if (masked.length)
    config.settingsFiles.push({
      file: FILE,
      json: JSON.stringify(Object.fromEntries(masked), null, 2),
    });
  for (const [key, value] of masked) {
    if (!OWN_PAGE.includes(key))
      config.settings.push({ file: FILE, key, value: toSettingValue(value) });
  }

  for (const [name, value] of Object.entries(asObject(toml.mcp_servers))) {
    const server = asObject(value);
    const command = [server.command, ...asArray(server.args)]
      .filter((p) => typeof p === 'string')
      .join(' ');
    config.mcp.push({
      scope: FILE,
      name,
      target: asText(server.url) || redact(command),
      secretKeys: SECRET_TABLES.flatMap((table) => Object.keys(asObject(server[table]))),
    });
  }

  for (const [name, value] of Object.entries(asObject(toml.plugins))) {
    config.plugins.push({ file: FILE, name, enabled: asObject(value).enabled !== false });
  }

  for (const [project, value] of Object.entries(asObject(toml.projects))) {
    const level = asObject(value).trust_level;
    if (typeof level !== 'string') continue;
    config.permissions.push({
      file: FILE,
      kind: level === 'trusted' ? 'trusted' : 'untrusted',
      rule: project,
    });
  }
}

/**
 * Turns `["git", ["status", "log"]]` into `git status|log`. Keeps the raw text if it cannot be
 * parsed.
 */
function commandOf(pattern: string): string {
  try {
    return asArray(JSON.parse(pattern))
      .map((part) => (Array.isArray(part) ? part.join('|') : String(part)))
      .join(' ');
  } catch {
    return pattern;
  }
}

/** The `prefix_rule(pattern=[...], decision="allow")` entries of a `.rules` file. */
function readRules(config: TConfig, file: string, text: string): void {
  // strings may contain brackets, so skip whole strings when looking for the closing one
  const str = String.raw`"(?:[^"\\\n]|\\.)*"`;
  const list = String.raw`\[(?:${str}|\[(?:${str}|[^\]"])*\]|[^\[\]"])*\]`;
  const rule = new RegExp(
    String.raw`^prefix_rule\(\s*pattern\s*=\s*(${list})((?:${str}|[^)"])*)\)`,
    'gm'
  );
  for (const [, pattern = '', rest = ''] of text.matchAll(rule)) {
    // Codex treats a missing decision as allow
    const decision = /\bdecision\s*=\s*"(\w+)"/.exec(rest)?.[1] ?? 'allow';
    config.permissions.push({
      file,
      kind: DECISIONS[decision as keyof typeof DECISIONS] ?? 'ask',
      rule: redact(commandOf(pattern)),
    });
  }
}

/** Config of a Codex folder: `config.toml` and `rules/*.rules`. Read-only. */
export async function readConfig(root: string): Promise<TConfig> {
  const config: TConfig = {
    agents: [],
    skills: [],
    settingsFiles: [],
    settings: [],
    hooks: [],
    permissions: [],
    plugins: [],
    mcp: [],
    problems: [],
    needsHomeState: false,
  };

  try {
    readToml(config, parse(await readText(root, path.join(root, FILE))));
  } catch (e) {
    if (!isMissing(e)) config.problems.push(`${t('Không đọc được', 'Could not read')} ${FILE}`);
  }

  const dir = path.join(root, 'rules');
  let names: string[] = [];
  try {
    names = await readdir(await resolveAllowed([root], dir));
  } catch (e) {
    if (!isMissing(e))
      config.problems.push(t('Không đọc được thư mục rules', 'Could not read the rules folder'));
  }
  for (const name of names.filter((n) => n.endsWith('.rules')).sort()) {
    try {
      readRules(config, `rules/${name}`, await readText(root, path.join(dir, name)));
    } catch {
      config.problems.push(`${t('Không đọc được', 'Could not read')} rules/${name}`);
    }
  }

  return config;
}
