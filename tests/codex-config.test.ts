import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readConfig } from '../src/main/adapters/codex/config';

let root: string;

beforeEach(async () => {
  root = await realpath(await mkdtemp(path.join(tmpdir(), 'codex-config-')));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const TOML = `
model = "gpt-test"
approval_policy = "on-request"

[mcp_servers.auth-helper]
command = "node"
args = ["server.js"]

[mcp_servers.auth-helper.env]
PLAIN_NAME = "hidden-value-1"

[mcp_servers.remote]
url = "https://example.com/mcp"
http_headers = { Authorization = "Bearer hidden-value-2" }

[plugins."pdf@bundled"]
enabled = true

[plugins."old@bundled"]
enabled = false

[projects."/work/auth-service"]
trust_level = "trusted"
`;

test('đọc settings, MCP, plugin và mức tin cậy dự án', async () => {
  await writeFile(path.join(root, 'config.toml'), TOML);
  const config = await readConfig(root);

  expect(config.problems).toEqual([]);
  expect(config.settings.map((s) => s.key)).toEqual(['model', 'approval_policy']);
  expect(config.mcp.map((s) => [s.name, s.target, s.secretKeys])).toEqual([
    ['auth-helper', 'node server.js', ['PLAIN_NAME']],
    ['remote', 'https://example.com/mcp', ['Authorization']],
  ]);
  expect(config.plugins.map((p) => [p.name, p.enabled])).toEqual([
    ['pdf@bundled', true],
    ['old@bundled', false],
  ]);
  expect(config.permissions).toEqual([
    { file: 'config.toml', kind: 'trusted', rule: '/work/auth-service' },
  ]);
});

test('không gửi giá trị env và header, kể cả trong bản JSON', async () => {
  await writeFile(path.join(root, 'config.toml'), TOML);
  const config = await readConfig(root);

  expect(JSON.stringify(config)).not.toContain('hidden-value');
  // a server name or path containing "auth" does not get the whole entry masked
  expect(config.settingsFiles[0]?.json).toContain('server.js');
  expect(config.settingsFiles[0]?.json).toContain('"trust_level": "trusted"');
});

test('đọc rule trong thư mục rules', async () => {
  await mkdir(path.join(root, 'rules'));
  await writeFile(
    path.join(root, 'rules', 'default.rules'),
    [
      'prefix_rule(pattern=["git", "status"], decision="allow")',
      'prefix_rule(pattern=["git", ["push", "reset"]], decision="prompt")',
      'prefix_rule(pattern=["rm", "-rf"], decision="forbidden")',
      'prefix_rule(pattern=["echo", "a]b) c"])',
    ].join('\n')
  );
  const config = await readConfig(root);

  expect(config.permissions.map((p) => [p.kind, p.rule])).toEqual([
    ['allow', 'git status'],
    ['ask', 'git push|reset'],
    ['deny', 'rm -rf'],
    ['allow', 'echo a]b) c'],
  ]);
});

test('thư mục trống thì không lỗi, file hỏng thì báo', async () => {
  expect((await readConfig(root)).problems).toEqual([]);
  await writeFile(path.join(root, 'config.toml'), 'model = ');
  expect((await readConfig(root)).problems).toEqual(['Không đọc được config.toml']);
});
