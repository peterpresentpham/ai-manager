import { describe, expect, it } from 'vitest';
import { matches, searchConfig, valueTexts } from '../src/renderer/src/lib/search';
import type { TConfig } from '../src/shared/types';

const config: TConfig = {
  agents: [],
  skills: [],
  settingsFiles: [],
  settings: [],
  hooks: [{ file: 'settings.json', event: 'PreToolUse', matcher: 'Bash', command: 'lint.sh' }],
  permissions: [
    { file: 'settings.json', kind: 'allow', rule: 'Bash(ls:*)' },
    { file: 'settings.json', kind: 'deny', rule: 'Read(.env)' },
  ],
  plugins: [{ file: 'settings.json', name: 'demo@market', enabled: true }],
  mcp: [{ scope: 'user', name: 'docs', target: 'npx docs-server', secretKeys: ['DOCS_TOKEN'] }],
  problems: [],
  needsHomeState: false,
};

describe('matches', () => {
  it('ignores case and accepts a blank query', () => {
    expect(matches('BASH', 'a bash rule')).toBe(true);
    expect(matches(' ', 'anything')).toBe(true);
    expect(matches('zsh', 'a bash rule')).toBe(false);
  });
});

describe('searchConfig', () => {
  it('narrows each list down to the query', () => {
    expect(searchConfig(config, 'deny').permissions).toEqual([config.permissions[1]]);
    expect(searchConfig(config, 'lint').hooks).toEqual(config.hooks);
    expect(searchConfig(config, 'token').mcp).toEqual(config.mcp);
    expect(searchConfig(config, 'nothing').plugins).toEqual([]);
  });
});

describe('valueTexts', () => {
  it('flattens lists and name/value pairs', () => {
    expect(valueTexts(true)).toEqual(['true']);
    expect(valueTexts(['a', 'b'])).toEqual(['a', 'b']);
    expect(valueTexts([{ name: 'b', value: 'c' }])).toEqual(['b', 'c']);
  });
});
