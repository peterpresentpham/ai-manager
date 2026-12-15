import type { TConfig, TSettingValue } from '../../../shared/types';

/** Whether any of the texts contains the query, ignoring case. A blank query matches everything. */
export function matches(query: string, ...texts: string[]) {
  const needle = query.trim().toLocaleLowerCase('vi');
  return !needle || texts.some((s) => s.toLocaleLowerCase('vi').includes(needle));
}

/** The searchable text of a setting value. */
export function valueTexts(value: TSettingValue): string[] {
  if (typeof value !== 'object') return [String(value)];
  return value.flatMap((item) => (typeof item === 'string' ? [item] : [item.name, item.value]));
}

/** The config with hooks, MCP servers, plugins and permissions narrowed down to the query. */
export function searchConfig(config: TConfig, query: string): TConfig {
  return {
    ...config,
    hooks: config.hooks.filter((h) => matches(query, h.event, h.matcher, h.command, h.file)),
    mcp: config.mcp.filter((s) => matches(query, s.name, s.target, s.scope, ...s.secretKeys)),
    plugins: config.plugins.filter((p) => matches(query, p.name, p.file)),
    permissions: config.permissions.filter((p) => matches(query, p.rule, p.kind, p.file)),
  };
}
