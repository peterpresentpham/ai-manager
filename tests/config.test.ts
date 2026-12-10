import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readConfig } from '../src/main/adapters/claude/config';
import { ProfileStore } from '../src/main/profiles/store';
import { redact } from '../src/main/security/redact';

let home: string;
let root: string;
const json = (file: string, value: unknown) => writeFile(file, JSON.stringify(value));

beforeEach(async () => {
  home = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(home, '.claude-a');
  await mkdir(root);
});

afterEach(() => rm(home, { recursive: true, force: true }));

describe('readConfig', () => {
  it('đọc hook, permission, plugin, MCP', async () => {
    await json(path.join(root, 'settings.json'), {
      hooks: {
        PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'check.sh' }] }],
      },
      permissions: { allow: ['Bash(ls)'], deny: ['Read(.env)'] },
      enabledPlugins: { 'a@market': true, 'b@market': false },
    });
    await json(path.join(root, '.claude.json'), {
      mcpServers: {
        docs: { command: 'npx', args: ['server'], env: { API_KEY: 'gia-tri-bi-mat' } },
      },
      projects: {
        '/work/app': {
          mcpServers: {
            web: { url: 'https://x.test/mcp?key=abc', headers: { Authorization: 'Bearer zzz' } },
          },
        },
      },
      oauthAccount: { emailAddress: 'a@b.test' },
    });
    const config = await readConfig(root, path.join(root, '.claude.json'));
    expect(config.hooks).toEqual([
      { file: 'settings.json', event: 'PreToolUse', matcher: 'Bash', command: 'check.sh' },
    ]);
    expect(config.permissions.map((p) => `${p.kind} ${p.rule}`)).toEqual([
      'allow Bash(ls)',
      'deny Read(.env)',
    ]);
    expect(config.plugins.map((p) => p.enabled)).toEqual([true, false]);
    expect(config.mcp).toEqual([
      { scope: 'Mọi dự án', name: 'docs', target: 'npx server', secretKeys: ['API_KEY'] },
      {
        scope: '/work/app',
        name: 'web',
        target: 'https://x.test/mcp?••••',
        secretKeys: ['Authorization'],
      },
    ]);
    // không có giá trị bí mật hay thông tin tài khoản nào lọt ra
    expect(JSON.stringify(config)).not.toMatch(/gia-tri-bi-mat|zzz|abc|a@b\.test/);
  });

  it('đọc các mục settings khác và che bí mật', async () => {
    await json(path.join(root, 'settings.json'), {
      model: 'opus',
      includeCoAuthoredBy: false,
      env: { ANTHROPIC_API_KEY: 'bi-mat-1', MAX_THINKING_TOKENS: '8000', DEBUG: '1' },
      statusLine: { type: 'command', command: 'line.sh --token bi-mat-2' },
      extra: { headers: { 'X-Custom': 'bi-mat-3' } },
      apiKeyHelper: 'echo bi-mat-4',
      hooks: {
        SessionStart: [
          { hooks: [{ type: 'http', url: 'https://x.test/h', headers: { 'X-Key': 'bi-mat-5' } }] },
        ],
      },
      enabledPlugins: {},
      permissions: { allow: ['Bash(ls)'], defaultMode: 'plan', additionalDirectories: ['/work'] },
    });
    const { settings, settingsFiles } = await readConfig(root, null);
    expect(Object.fromEntries(settings.map((s) => [s.key, s.value]))).toEqual({
      model: 'opus',
      includeCoAuthoredBy: false,
      env: [
        { name: 'ANTHROPIC_API_KEY', value: '••••' },
        { name: 'MAX_THINKING_TOKENS', value: '8000' },
        { name: 'DEBUG', value: '1' },
      ],
      statusLine: [
        { name: 'type', value: 'command' },
        { name: 'command', value: 'line.sh --token ••••' },
      ],
      extra: [{ name: 'headers', value: '{"X-Custom":"••••"}' }],
      apiKeyHelper: '••••',
      'permissions.defaultMode': 'plan',
      'permissions.additionalDirectories': ['/work'],
    });
    expect(JSON.stringify(settings)).not.toContain('bi-mat');

    expect(settingsFiles.map((f) => f.file)).toEqual(['settings.json']);
    expect(settingsFiles[0].json).not.toContain('bi-mat');
    const whole = JSON.parse(settingsFiles[0].json);
    expect(whole.hooks.SessionStart[0].hooks[0].url).toBe('https://x.test/h');
    expect(whole.permissions.allow).toEqual(['Bash(ls)']);
  });

  it('không có file thì trống, file hỏng thì báo', async () => {
    expect((await readConfig(root, path.join(root, '.claude.json'))).problems).toEqual([]);
    await writeFile(path.join(root, 'settings.json'), '{');
    expect((await readConfig(root, null)).problems).toEqual(['Không đọc được settings.json']);
  });
});

describe('~/.claude.json', () => {
  it('chỉ đọc sau khi được cho phép, gỡ ~/.claude thì mất quyền', async () => {
    const main = path.join(home, '.claude');
    await mkdir(main);
    await json(path.join(home, '.claude.json'), { mcpServers: { docs: { command: 'npx' } } });
    const store = new ProfileStore(path.join(home, 'data', 'profiles.json'), home);
    const [profile] = await store.add(main);

    expect(await store.stateFile(main)).toBeNull();
    expect((await readConfig(main, null)).needsHomeState).toBe(true);

    await store.allowHomeState();
    expect((await readConfig(main, await store.stateFile(main))).mcp).toHaveLength(1);

    await store.remove(profile.id);
    await store.add(main);
    expect(await store.stateFile(main)).toBeNull();
  });
});

describe('redact', () => {
  it.each([
    'curl -H "Authorization: Bearer abcdef123456" x',
    'API_KEY=abcdef123456 run',
    'cli --token abcdef123456',
    'git clone https://user:abcdef123456@host/repo',
    'echo sk-abcdef123456',
  ])('che bí mật trong: %s', (text) => {
    expect(redact(text)).not.toContain('abcdef123456');
  });

  it('giữ nguyên lệnh bình thường', () => {
    expect(redact('pnpm test --filter app')).toBe('pnpm test --filter app');
  });
});
