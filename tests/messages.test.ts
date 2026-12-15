import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allMessages, readMessages } from '../src/main/adapters/claude/messages';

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
    expect(await readMessages(root, '-app', 'a', null)).toEqual({
      messages: [
        { role: 'user', text: 'xin chào' },
        { role: 'assistant', text: 'chào bạn' },
        { role: 'tool', text: 'Bash' },
      ],
      nextBefore: null,
    });
  });

  it('loads the newest page first, then older ones without losing or repeating', async () => {
    await save(
      Array.from({ length: 201 }, (_, i) => ({ type: 'user', message: { content: `câu ${i}` } }))
    );
    const all: string[] = [];
    const sizes: number[] = [];
    let before: number | null = null;
    do {
      const page = await readMessages(root, '-app', 'a', before);
      all.unshift(...page.messages.map((m) => m.text));
      sizes.push(page.messages.length);
      before = page.nextBefore;
    } while (before !== null);
    expect(sizes).toEqual([100, 100, 1]);
    expect(all).toEqual(Array.from({ length: 201 }, (_, i) => `câu ${i}`));
    await expect(readMessages(root, '-app', 'a', -1)).rejects.toThrow();
  });

  it('shortens long texts on screen but keeps them whole for export and copy', async () => {
    const long = 'x'.repeat(30_000);
    await save([{ type: 'user', message: { content: long } }]);
    const [shown] = (await readMessages(root, '-app', 'a', null)).messages;
    expect(shown.text.length).toBeLessThan(long.length);
    const full: string[] = [];
    for await (const m of allMessages(root, '-app', 'a')) full.push(m.text);
    expect(full).toEqual([long]);
  });

  it('từ chối id có đường dẫn', async () => {
    await writeFile(path.join(tmp, 'secret.jsonl'), '');
    await expect(readMessages(root, '..', 'secret', null)).rejects.toThrow('Id');
    await expect(readMessages(root, '-app', '../../../secret', null)).rejects.toThrow('Id');
  });
});
