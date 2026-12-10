import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isRecentlyActive, removeConversation } from '../src/main/adapters/claude/remove';
import { renameConversation } from '../src/main/adapters/claude/rename';
import { listConversations } from '../src/main/adapters/claude/scan';

let tmp: string;
let root: string;
let project: string;
let file: string;
const original = JSON.stringify({ type: 'user', message: { content: 'hỏi' } });

beforeEach(async () => {
  tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  root = path.join(tmp, 'config');
  project = path.join(root, 'projects', '-app');
  file = path.join(project, 'a.jsonl');
  await mkdir(project, { recursive: true });
  // deliberately no trailing newline
  await writeFile(file, original);
});

afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('renameConversation', () => {
  it('chỉ thêm dòng, giữ nguyên nội dung cũ', async () => {
    await renameConversation(root, '-app', 'a', '  tên "mới"\n  đây ');
    const lines = (await readFile(file, 'utf8')).trimEnd().split('\n');
    expect(lines[0]).toBe(original);
    expect(lines.slice(1).map((l) => JSON.parse(l))).toEqual([
      { type: 'custom-title', customTitle: 'tên "mới" đây', sessionId: 'a' },
      { type: 'agent-name', agentName: 'tên "mới" đây', sessionId: 'a' },
    ]);
    const [c] = await listConversations([{ id: 'p', name: 'p', dir: root, kind: 'claude' }]);
    expect(c.title).toBe('tên "mới" đây');
  });

  it('từ chối tên rỗng hoặc quá dài', async () => {
    await expect(renameConversation(root, '-app', 'a', '   ')).rejects.toThrow('Tên');
    await expect(renameConversation(root, '-app', 'a', 'x'.repeat(161))).rejects.toThrow('Tên');
    expect(await readFile(file, 'utf8')).toBe(original);
  });

  it('không tạo file mới cho id không tồn tại', async () => {
    await expect(renameConversation(root, '-app', 'khong-co', 'tên')).rejects.toThrow();
    await expect(readFile(path.join(project, 'khong-co.jsonl'))).rejects.toThrow();
  });
});

describe('removeConversation', () => {
  const record = () => {
    const trashed: string[] = [];
    return { trashed, trash: async (target: string) => void trashed.push(target) };
  };

  it('đưa thư mục phụ rồi tới file vào Thùng rác, không đụng file khác', async () => {
    await mkdir(path.join(project, 'a'));
    await writeFile(path.join(project, 'b.jsonl'), '');
    const { trashed, trash } = record();
    await removeConversation(root, '-app', 'a', trash);
    expect(trashed).toEqual([path.join(project, 'a'), file]);
  });

  it('Thùng rác lỗi thì file vẫn còn', async () => {
    const fail = async () => {
      throw new Error('không có Thùng rác');
    };
    await expect(removeConversation(root, '-app', 'a', fail)).rejects.toThrow('Thùng rác');
    expect(await readFile(file, 'utf8')).toBe(original);
  });

  it('từ chối symlink và id có đường dẫn', async () => {
    await symlink(file, path.join(project, 'link.jsonl'));
    const { trashed, trash } = record();
    await expect(removeConversation(root, '-app', 'link', trash)).rejects.toThrow();
    await expect(removeConversation(root, '..', 'a', trash)).rejects.toThrow('Id');
    expect(trashed).toEqual([]);
  });

  it('không xoá theo thư mục phụ là symlink', async () => {
    await symlink(root, path.join(project, 'a'), 'junction');
    const { trashed, trash } = record();
    await removeConversation(root, '-app', 'a', trash);
    expect(trashed).toEqual([file]);
  });

  it('nhận ra conversation vừa được ghi', async () => {
    expect(await isRecentlyActive(root, '-app', 'a')).toBe(true);
    const old = new Date(Date.now() - 3_600_000);
    await utimes(file, old, old);
    expect(await isRecentlyActive(root, '-app', 'a')).toBe(false);
  });
});
