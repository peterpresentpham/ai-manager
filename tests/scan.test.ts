import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readLines } from '../src/main/adapters/claude/lines';
import { listConversations } from '../src/main/adapters/claude/scan';

let tmp: string;
let root: string;
const profile = () => ({ id: 'p1', name: 'test', dir: root, kind: 'claude' as const });

const jsonl = (...records: object[]) => records.map((r) => JSON.stringify(r)).join('\n') + '\n';
const user = (content: unknown, extra = {}) => ({
  type: 'user',
  cwd: '/work/app',
  message: { content },
  ...extra,
});
const reply = (id: string) => ({ type: 'assistant', message: { id, content: [] } });

async function write(name: string, content: string, base = root) {
  const dir = path.join(base, 'projects', '-work-app');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), content);
}

beforeEach(async () => {
  tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(tmp, 'config');
  await mkdir(root);
});

afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('listConversations', () => {
  it('lấy tiêu đề và dự án', async () => {
    await write(
      'a.jsonl',
      jsonl(
        user('<system-reminder>bỏ qua</system-reminder>'),
        user('câu hỏi đầu'),
        reply('m1'),
        reply('m1'),
        user([{ type: 'tool_result', content: 'x' }]),
        reply('m2')
      )
    );
    const [c] = await listConversations([profile()]);
    expect(c).toMatchObject({ id: 'a', title: 'câu hỏi đầu', project: '/work/app' });
  });

  it('ưu tiên tên: custom-title, agent-name, ai-title, câu hỏi đầu', async () => {
    const ai = { type: 'ai-title', aiTitle: 'AI đặt' };
    const agent = { type: 'agent-name', agentName: 'agent đặt' };
    const custom = (customTitle: string) => ({ type: 'custom-title', customTitle });
    await write('ai.jsonl', jsonl(user('hỏi'), ai));
    await write('agent.jsonl', jsonl(user('hỏi'), agent, ai));
    await write('custom.jsonl', jsonl(user('hỏi'), custom('cũ'), custom('mới'), agent, ai));
    const titles = Object.fromEntries(
      (await listConversations([profile()])).map((c) => [c.id, c.title])
    );
    expect(titles).toEqual({ ai: 'AI đặt', agent: 'agent đặt', custom: 'mới' });
  });

  it('ngày tạo lấy từ dòng đầu tiên có ghi giờ', async () => {
    await write(
      'a.jsonl',
      jsonl(
        { type: 'custom-title', customTitle: 'tên' },
        user('hỏi', { timestamp: '2026-11-09T08:00:00.000Z' }),
        user('hỏi tiếp', { timestamp: '2026-12-01T08:00:00.000Z' })
      )
    );
    const [c] = await listConversations([profile()]);
    expect(c.createdAt).toBe(Date.parse('2026-11-09T08:00:00.000Z'));
  });

  it('file lớn: lấy câu hỏi ở đầu và tên đặt ở cuối', async () => {
    const filler = Array.from({ length: 100 }, (_, i) => reply(`m${i}`.padEnd(10_000, 'x')));
    await write('plain.jsonl', jsonl(user('câu hỏi đầu'), ...filler));
    await write(
      'renamed.jsonl',
      jsonl(user('hỏi'), ...filler, { type: 'custom-title', customTitle: 'tên mới' })
    );
    // the first prompt comes after a very large line, such as a pasted image
    await write('late.jsonl', jsonl(reply('x'.repeat(600_000)), user('hỏi sau ảnh'), ...filler));
    const titles = Object.fromEntries(
      (await listConversations([profile()])).map((c) => [c.id, c.title])
    );
    expect(titles).toEqual({ plain: 'câu hỏi đầu', renamed: 'tên mới', late: 'hỏi sau ảnh' });
  });

  it('vẫn liệt kê file hỏng hoặc rỗng', async () => {
    await write('broken.jsonl', 'không phải json\n{"type":');
    await write('empty.jsonl', '');
    expect(await listConversations([profile()])).toHaveLength(2);
  });

  it('không đi theo symlink ra ngoài thư mục được phép', async () => {
    const outside = path.join(tmp, 'outside');
    await write('secret.jsonl', jsonl(user('riêng tư')), outside);
    await mkdir(path.join(root, 'projects'));
    await symlink(
      path.join(outside, 'projects', '-work-app'),
      path.join(root, 'projects', 'link'),
      'junction'
    );
    expect(await listConversations([profile()])).toEqual([]);
  });

  it('không đi theo thư mục projects là symlink ra ngoài', async () => {
    const outside = path.join(tmp, 'outside');
    await write('secret.jsonl', jsonl(user('riêng tư')), outside);
    await symlink(path.join(outside, 'projects'), path.join(root, 'projects'), 'junction');
    expect(await listConversations([profile()])).toEqual([]);
  });
});

describe('hạn tự xoá', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const keptDays = async () => {
    const [c] = await listConversations([profile()]);
    return c.expiresAt === null ? null : Math.round((c.expiresAt - c.updatedAt) / DAY);
  };
  const settings = (content: string) => writeFile(path.join(root, 'settings.json'), content);

  beforeEach(() => write('a.jsonl', jsonl(user('hỏi'))));

  it('mặc định 30 ngày khi không cấu hình', async () => {
    expect(await keptDays()).toBe(30);
    await settings('{}');
    expect(await keptDays()).toBe(30);
  });

  it('theo cleanupPeriodDays', async () => {
    await settings('{"cleanupPeriodDays": 14}');
    expect(await keptDays()).toBe(14);
  });

  it('không đoán khi file hỏng hoặc giá trị lạ', async () => {
    await settings('{');
    expect(await keptDays()).toBeNull();
    await settings('{"cleanupPeriodDays": "14"}');
    expect(await keptDays()).toBeNull();
  });
});

describe('readLines', () => {
  it('giữ nguyên chữ tiếng Việt ở file lớn và bỏ dòng quá dài', async () => {
    const file = path.join(tmp, 'big.txt');
    const long = 'ệ'.repeat(200_000);
    await writeFile(file, `${long}\n${'x'.repeat(900_000)}\ncuối`);
    const lines: string[] = [];
    for await (const line of readLines(file, 700_000)) lines.push(line);
    expect(lines).toEqual([long, 'cuối']);
  });
});
