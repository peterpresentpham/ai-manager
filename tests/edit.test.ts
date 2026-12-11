import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isRecentlyActive, planRemoval, removeTargets } from '../src/main/adapters/claude/remove';
import { renameConversation } from '../src/main/adapters/claude/rename';
import { listConversations } from '../src/main/adapters/claude/scan';
import { extendConversation } from '../src/main/adapters/claude/extend';
import { allMessages } from '../src/main/adapters/claude/messages';
import { deleteConversations } from '../src/main/deleteConversation';
import { exportConversations, fileName } from '../src/main/exportConversations';
import { toRefs } from '../src/main/refs';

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

describe('xoá conversation', () => {
  const record = () => {
    const trashed: string[] = [];
    return { trashed, trash: async (target: string) => void trashed.push(target) };
  };
  const remove = async (trash: (target: string) => Promise<void>, id = 'a', projectId = '-app') =>
    removeTargets(root, await planRemoval(root, projectId, id), trash);
  const extras = () => [path.join(root, 'file-history', 'a'), path.join(root, 'session-env', 'a')];
  const makeExtras = async () => {
    for (const dir of extras()) await mkdir(dir, { recursive: true });
  };
  /** Answers the confirm box and keeps every box that was shown. */
  const dialogs = (response: number, checkboxChecked: boolean) => {
    const shown: { message: string; detail?: string; checkboxLabel?: string }[] = [];
    return {
      shown,
      showMessageBox: async (options: (typeof shown)[number]) => {
        shown.push(options);
        return { response, checkboxChecked };
      },
    };
  };

  const one = [{ projectId: '-app', id: 'a', title: 'tên' }];

  it('đưa dữ liệu phụ, thư mục phụ rồi tới file vào Thùng rác, không đụng cái khác', async () => {
    await makeExtras();
    await mkdir(path.join(root, 'file-history', 'b'));
    await mkdir(path.join(project, 'a'));
    await writeFile(path.join(project, 'b.jsonl'), '');
    const { trashed, trash } = record();
    await remove(trash);
    expect(trashed).toEqual([...extras(), path.join(project, 'a'), file]);
  });

  it('giữ dữ liệu phụ khi conversation cùng id còn ở dự án khác', async () => {
    await makeExtras();
    await mkdir(path.join(root, 'projects', '-other'));
    await writeFile(path.join(root, 'projects', '-other', 'a.jsonl'), '');
    const { trashed, trash } = record();
    await remove(trash);
    expect(trashed).toEqual([file]);
  });

  it('Thùng rác lỗi thì dừng, file vẫn còn', async () => {
    await makeExtras();
    const result = await remove(async (target) => {
      if (target.includes('session-env')) throw new Error('không có Thùng rác');
    });
    expect(result.moved.map((x) => x.kind)).toEqual(['fileHistory']);
    expect(result.left.map((x) => x.kind)).toEqual(['sessionEnv', 'chat']);
    expect(await readFile(file, 'utf8')).toBe(original);
  });

  it('từ chối symlink và id có đường dẫn', async () => {
    await symlink(file, path.join(project, 'link.jsonl'));
    await expect(planRemoval(root, '-app', 'link')).rejects.toThrow();
    await expect(planRemoval(root, '..', 'a')).rejects.toThrow('Id');
  });

  it('không xoá theo thư mục là symlink hoặc nằm ngoài', async () => {
    await symlink(root, path.join(project, 'a'), 'junction');
    await mkdir(path.join(tmp, 'outside', 'a'), { recursive: true });
    await symlink(path.join(tmp, 'outside'), path.join(root, 'file-history'), 'junction');
    const { trashed, trash } = record();
    await remove(trash);
    expect(trashed).toEqual([file]);
  });

  it('bấm Huỷ thì không xoá gì', async () => {
    const { trashed, trash } = record();
    const { shown, showMessageBox } = dialogs(0, true);
    const done = await deleteConversations(root, one, {
      showMessageBox,
      trash,
    });
    expect(done).toBe(false);
    expect(trashed).toEqual([]);
    expect(shown).toHaveLength(1);
    // no extra data, so no checkbox
    expect(shown[0].checkboxLabel).toBeUndefined();
  });

  it('xoá xong thì báo kết quả kèm đường dẫn để khôi phục', async () => {
    await makeExtras();
    const { trashed, trash } = record();
    const { shown, showMessageBox } = dialogs(1, true);
    expect(await deleteConversations(root, one, { showMessageBox, trash })).toBe(true);
    expect(trashed).toEqual([...extras(), file]);
    expect(shown[0].checkboxLabel).toBeDefined();
    expect(shown[1].detail).toContain(file);
  });

  it('bỏ tick thì giữ dữ liệu phụ', async () => {
    await makeExtras();
    const { trashed, trash } = record();
    const { showMessageBox } = dialogs(1, false);
    await deleteConversations(root, one, { showMessageBox, trash });
    expect(trashed).toEqual([file]);
  });

  it('xoá nhiều: hỏi một lần, báo một lần', async () => {
    await writeFile(path.join(project, 'b.jsonl'), '');
    const { trashed, trash } = record();
    const { shown, showMessageBox } = dialogs(1, true);
    const refs = [...one, { projectId: '-app', id: 'b', title: 'tên b' }];
    expect(await deleteConversations(root, refs, { showMessageBox, trash })).toBe(true);
    expect(trashed).toEqual([file, path.join(project, 'b.jsonl')]);
    expect(shown).toHaveLength(2);
    expect(shown[0].detail).toContain('tên b');
    expect(shown[1].message).toContain('2/2');
  });

  it('xoá nhiều: một cái lỗi thì vẫn xoá cái còn lại và báo ra', async () => {
    const other = path.join(project, 'b.jsonl');
    await writeFile(other, '');
    const { shown, showMessageBox } = dialogs(1, true);
    const refs = [...one, { projectId: '-app', id: 'b', title: 'tên b' }];
    const trash = async (target: string) => {
      if (target === file) throw new Error('bị khoá');
    };
    expect(await deleteConversations(root, refs, { showMessageBox, trash })).toBe(true);
    expect(shown[1].message).toContain('1/2');
    expect(shown[1].detail).toContain('bị khoá');
  });

  it('nhận ra conversation vừa được ghi', async () => {
    expect(await isRecentlyActive(root, '-app', 'a')).toBe(true);
    const old = new Date(Date.now() - 3_600_000);
    await utimes(file, old, old);
    expect(await isRecentlyActive(root, '-app', 'a')).toBe(false);
  });
});

describe('thao tác khác trên nhiều conversation', () => {
  it('xuất Markdown, không ghi đè file có sẵn', async () => {
    const out = path.join(tmp, 'out');
    await mkdir(out);
    await writeFile(path.join(out, 'tên.md'), 'cũ');
    const ref = { projectId: '-app', id: 'a', title: 'tên' };
    const report = await exportConversations(out, [ref], (r) =>
      allMessages(root, r.projectId, r.id)
    );
    expect(report.message).toContain('1/1');
    expect(await readFile(path.join(out, 'tên.md'), 'utf8')).toBe('cũ');
    expect(await readFile(path.join(out, 'tên (2).md'), 'utf8')).toBe('# tên\n\n## Bạn\n\nhỏi\n');
  });

  it('tên file không thoát ra khỏi thư mục', () => {
    expect(fileName('../../etc/passwd')).toBe('etc passwd');
    expect(fileName('///')).toBe('conversation');
  });

  it('gia hạn đổi giờ sửa, giữ nguyên nội dung', async () => {
    const old = new Date(Date.now() - 20 * 86_400_000);
    await mkdir(path.join(project, 'a'));
    const inner = path.join(project, 'a', 'x.txt');
    await writeFile(inner, 'x');
    for (const target of [file, inner]) await utimes(target, old, old);
    await extendConversation(root, '-app', 'a');
    for (const target of [file, inner])
      expect(Date.now() - (await stat(target)).mtimeMs).toBeLessThan(60_000);
    expect(await readFile(file, 'utf8')).toBe(original);
  });

  it('từ chối danh sách sai và bỏ mục trùng', () => {
    expect(() => toRefs([])).toThrow();
    expect(() => toRefs([{ id: 1 }])).toThrow('Id');
    const ref = { projectId: '-app', id: 'a', title: 'tên' };
    expect(toRefs([ref, ref])).toEqual([ref]);
  });
});
