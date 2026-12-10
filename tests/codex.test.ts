import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listConversations, readMessages } from '../src/main/adapters/codex';
import { ProfileStore } from '../src/main/profiles/store';
import { resolveAllowed } from '../src/main/security/paths';

let home: string;
let root: string;
let day: string;

const lines = (...records: unknown[]) => records.map((r) => JSON.stringify(r)).join('\n') + '\n';
const meta = (id: string, extra = {}) => ({
  type: 'session_meta',
  payload: { id, cwd: '/work/app', ...extra },
});
const say = (role: string, text: string) => ({
  type: 'response_item',
  payload: {
    type: 'message',
    role,
    content: [{ type: role === 'user' ? 'input_text' : 'output_text', text }],
  },
});

beforeEach(async () => {
  home = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(home, '.codex');
  day = path.join(root, 'sessions', '2026', '12', '01');
  await mkdir(day, { recursive: true });
  await mkdir(path.join(root, 'archived_sessions'));
});

afterEach(() => rm(home, { recursive: true, force: true }));

const profile = async () =>
  (await new ProfileStore(path.join(home, 'data', 'p.json'), home).add(root))[0];

describe('Codex', () => {
  it('nhận ra thư mục Codex', async () => {
    expect((await profile()).kind).toBe('codex');
  });

  it('liệt kê phiên, lấy tên, bỏ phần chèn sẵn và agent phụ', async () => {
    await writeFile(
      path.join(day, 'rollout-a.jsonl'),
      lines(
        meta('a'),
        say('developer', 'hướng dẫn hệ thống'),
        say('user', '<environment_context>x</environment_context>'),
        say('user', '# Files\n\n## My request for Codex:\nSửa lỗi giúp'),
        { type: 'response_item', payload: { type: 'function_call', name: 'exec_command' } },
        say('assistant', 'Đã sửa')
      )
    );
    await writeFile(
      path.join(root, 'archived_sessions', 'rollout-b.jsonl.zst'),
      zstdCompressSync(lines(meta('b'), say('user', 'cũ')))
    );
    await writeFile(
      path.join(day, 'rollout-c.jsonl'),
      lines(meta('c', { source: { subagent: {} } }), say('user', 'phụ'))
    );
    await writeFile(
      path.join(root, 'session_index.jsonl'),
      lines({ id: 'b', thread_name: 'Tên đã đặt' })
    );

    const owner = await profile();
    const found = await listConversations(owner);
    expect(found.map((c) => [c.title, c.messages, c.project]).sort()).toEqual([
      ['Sửa lỗi giúp', 2, '/work/app'],
      ['Tên đã đặt', 1, '/work/app'],
    ]);

    const first = found.find((c) => c.id === 'rollout-a')!;
    expect((await readMessages(owner.dir, first.projectId, first.id, 0)).messages).toEqual([
      { role: 'user', text: 'Sửa lỗi giúp' },
      { role: 'tool', text: 'exec_command' },
      { role: 'assistant', text: 'Đã sửa' },
    ]);
    const archived = found.find((c) => c.id === 'rollout-b')!;
    expect(
      (await readMessages(owner.dir, archived.projectId, archived.id, 0)).messages
    ).toHaveLength(1);
  });

  it('từ chối id ghép ra đường dẫn khác', async () => {
    await expect(readMessages(root, '..', 'rollout-a', 0)).rejects.toThrow('Id không hợp lệ');
    await expect(readMessages(root, 'archived_sessions', '../auth', 0)).rejects.toThrow(
      'Id không hợp lệ'
    );
  });

  it('không đọc file đăng nhập', async () => {
    await writeFile(path.join(root, 'auth.json'), '{}');
    await expect(resolveAllowed([root], path.join(root, 'auth.json'))).rejects.toThrow('đăng nhập');
  });
});
