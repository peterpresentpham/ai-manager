import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { TConfig, TSettingValue } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { mask, redact } from '../../security/redact';

const SETTINGS = ['settings.json', 'settings.local.json'];

const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asText = (value: unknown): string => (typeof value === 'string' ? redact(value) : '');

/** Đọc một file JSON. Không có file thì bỏ qua, hỏng thì ghi vào `problems`. */
async function readJson(
  allowed: string,
  file: string,
  problems: string[]
): Promise<Record<string, unknown>> {
  try {
    return asObject(JSON.parse(await readFile(await resolveAllowed([allowed], file), 'utf8')));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
      problems.push(`Không đọc được ${path.basename(file)}`);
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
      // chỉ gửi tên biến, không bao giờ gửi giá trị
      secretKeys: [...Object.keys(asObject(server.env)), ...Object.keys(asObject(server.headers))],
    });
  }
}

const asLine = (value: unknown): string =>
  typeof value === 'string' ? value : JSON.stringify(value);

/** Đưa một giá trị đã che bí mật về dạng giao diện hiển thị được. */
function toSettingValue(value: unknown): TSettingValue {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value;
  if (Array.isArray(value)) return value.map(asLine);
  if (value === null) return 'null';
  return Object.entries(asObject(value)).map(([name, inner]) => ({ name, value: asLine(inner) }));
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

/** Nội dung cả file để xem dạng JSON, đã che bí mật. */
function toMaskedJson(settings: Record<string, unknown>): string {
  const masked = Object.entries(settings).map(([key, value]) => {
    if (key !== 'hooks') return [key, mask(value, key)];
    // tên sự kiện như SessionStart không phải tên trường bí mật, chỉ xét các trường bên trong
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
 * Cấu hình của một profile. `stateFile` là file chứa MCP: `<root>/.claude.json`, hoặc `~/.claude.json`
 * với profile mặc định, `null` nếu người dùng chưa cho phép đọc file đó.
 */
export async function readConfig(root: string, stateFile: string | null): Promise<TConfig> {
  const config: TConfig = {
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
    // file mặc định nằm ngoài profile, nên chỉ cho phép đúng file đó
    const inside = path.dirname(stateFile) === root;
    const state = await readJson(inside ? root : stateFile, stateFile, config.problems);
    readServers(config, 'Mọi dự án', state.mcpServers);
    for (const [project, value] of Object.entries(asObject(state.projects))) {
      readServers(config, project, asObject(value).mcpServers);
    }
  }

  return config;
}
