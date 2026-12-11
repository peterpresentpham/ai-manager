import { t } from '../../../shared/i18n';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { TConfig } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { mask, redact } from '../../security/redact';
import { asArray, asObject, asText, toSettingValue } from '../values';

const SETTINGS = ['settings.json', 'settings.local.json'];

/** Reads a JSON file. A missing file is skipped, a broken one is added to `problems`. */
async function readJson(
  allowed: string,
  file: string,
  problems: string[]
): Promise<Record<string, unknown>> {
  try {
    return asObject(JSON.parse(await readFile(await resolveAllowed([allowed], file), 'utf8')));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
      problems.push(`${t('Không đọc được', 'Could not read')} ${path.basename(file)}`);
    return {};
  }
}

function readServers(config: TConfig, scope: string, servers: unknown): void {
  for (const [name, value] of Object.entries(asObject(servers))) {
    const server = asObject(value);
    const command = [server.command, ...asArray(server.args)]
      .filter((p) => typeof p === 'string')
      .join(' ');
    config.mcp.push({
      scope,
      name,
      target: asText(server.url) || redact(command),
      // send variable names only, never their values
      secretKeys: [...Object.keys(asObject(server.env)), ...Object.keys(asObject(server.headers))],
    });
  }
}

function readSettings(config: TConfig, file: string, settings: Record<string, unknown>): void {
  const add = (key: string, name: string, value: unknown) =>
    config.settings.push({ file, key, value: toSettingValue(mask(value, name)) });

  for (const [key, value] of Object.entries(settings)) {
    if (key === 'hooks' || key === 'enabledPlugins') continue;
    if (key !== 'permissions') {
      add(key, key, value);
      continue;
    }
    for (const [inner, rest] of Object.entries(asObject(value))) {
      if (!['allow', 'ask', 'deny'].includes(inner)) add(`permissions.${inner}`, inner, rest);
    }
  }
}

/** The whole file for the JSON view, with secrets masked. */
function toMaskedJson(settings: Record<string, unknown>): string {
  const masked = Object.entries(settings).map(([key, value]) => {
    if (key !== 'hooks') return [key, mask(value, key)];
    // event names such as SessionStart are not secret field names, only check the fields inside
    return [
      key,
      Object.fromEntries(
        Object.entries(asObject(value)).map(([event, groups]) => [event, mask(groups)])
      ),
    ];
  });
  return JSON.stringify(Object.fromEntries(masked), null, 2);
}

/**
 * Config of a profile. `stateFile` is the file holding MCP servers: `<root>/.claude.json`, or
 * `~/.claude.json` for the default profile, `null` if the user has not allowed reading it.
 */
export async function readConfig(root: string, stateFile: string | null): Promise<TConfig> {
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
    needsHomeState: !stateFile,
  };

  for (const file of SETTINGS) {
    const settings = await readJson(root, path.join(root, file), config.problems);
    readSettings(config, file, settings);
    if (Object.keys(settings).length)
      config.settingsFiles.push({ file, json: toMaskedJson(settings) });

    for (const [event, groups] of Object.entries(asObject(settings.hooks))) {
      for (const group of asArray(groups).map(asObject)) {
        for (const hook of asArray(group.hooks).map(asObject)) {
          config.hooks.push({
            file,
            event,
            matcher: asText(group.matcher),
            command: asText(hook.command) || asText(hook.prompt) || asText(hook.url),
          });
        }
      }
    }

    const permissions = asObject(settings.permissions);
    for (const kind of ['allow', 'ask', 'deny'] as const) {
      for (const rule of asArray(permissions[kind])) {
        if (typeof rule === 'string') config.permissions.push({ file, kind, rule: redact(rule) });
      }
    }

    for (const [name, enabled] of Object.entries(asObject(settings.enabledPlugins))) {
      config.plugins.push({ file, name, enabled: enabled !== false });
    }
  }

  if (stateFile) {
    // the default file is outside the profile, so allow exactly that file
    const inside = path.dirname(stateFile) === root;
    const state = await readJson(inside ? root : stateFile, stateFile, config.problems);
    readServers(config, t('Mọi dự án', 'All projects'), state.mcpServers);
    for (const [project, value] of Object.entries(asObject(state.projects))) {
      readServers(config, project, asObject(value).mcpServers);
    }
  }

  return config;
}
