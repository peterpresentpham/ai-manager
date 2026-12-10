import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readMessages } from '../src/main/adapters/claude/messages';

let tmp: string;
let root: string;

const jsonl = (records: object[]) => records.map((r) => JSON.stringify(r)).join('\n') + '\n';
const save = (records: object[]) =>
  writeFile(path.join(root, 'projects', '-app', 'a.jsonl'), jsonl(records));

beforeEach(async () => {
  tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(tmp, 'config');
  await mkdir(path.join(root, 'projects', '-app'), { recursive: true });
});

afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('readMessages', () => {
  it('lấy câu hỏi, câu trả lời, tên tool và bỏ phần còn lại', async () => {
    await save([
      { type: 'user', message: { content: '<system-reminder>ẩn</system-reminder>' } },
      { type: 'user', message: { content: 'xin chào' } },
      { type: 'assistant', message: { content: [{ type: 'thinking', thinking: 'ẩn' }] } },
      { type: 'assistant', message: { content: [{ type: 'text', text: 'chào bạn' }] } },
      { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: {} }] } },
      { type: 'user', message: { content: [{ type: 'tool_result', content: 'ẩn' }] } },
      { type: 'user', isMeta: true, message: { content: 'ẩn' } },
      { type: 'ai-title', aiTitle: 'ẩn' },
    ]);
    expect(await readMessages(root, '-app', 'a', 0)).toEqual({
      messages: [
        { role: 'user', text: 'xin chào' },
        { role: 'assistant', text: 'chào bạn' },
        { role: 'tool', text: 'Bash' },
      ],
      nextOffset: null,
    });
  });

  it('chia trang không mất và không lặp tin nhắn', async () => {
    await save(
      Array.from({ length: 201 }, (_, i) => ({ type: 'user', message: { content: `câu ${i}` } }))
    );
    const all: string[] = [];
    let offset: number | null = 0;
    let pages = 0;
    while (offset !== null) {
      const page = await readMessages(root, '-app', 'a', offset);
      all.push(...page.messages.map((m) => m.text));
      offset = page.nextOffset;
      pages++;
    }
    expect(pages).toBe(3);
    expect(all).toEqual(Array.from({ length: 201 }, (_, i) => `câu ${i}`));
  });

  it('từ chối id có đường dẫn', async () => {
    await writeFile(path.join(tmp, 'secret.jsonl'), '');
    await expect(readMessages(root, '..', 'secret', 0)).rejects.toThrow('Id');
    await expect(readMessages(root, '-app', '../../../secret', 0)).rejects.toThrow('Id');
  });
});
