import { lstat, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { TConversation, TMessage, TMessagePage, TProfile } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { readLines } from '../claude/lines';
import { messagesOf, parseRecord, summarize, type TSummary } from './parse';

const PAGE_SIZE = 100;
const FILE = /^(rollout-[A-Za-z0-9._-]+?)\.jsonl(\.zst)?$/;
/** `sessions.2026.09.09` là thư mục `sessions/2026/09/09`. */
const FOLDER = /^(archived_sessions|sessions\.\d{4}\.\d{2}\.\d{2})$/;

const cache = new Map<string, { stamp: string; summary: TSummary }>();

async function entries(root: string, dir: string) {
  try {
    return await readdir(await resolveAllowed([root], dir), { withFileTypes: true });
  } catch {
    return []; // chưa có thư mục, hoặc không được phép
  }
}

/** Các thư mục chứa file rollout, dưới dạng id. */
async function folders(root: string): Promise<string[]> {
  const subfolders = async (parts: string[]) =>
    (await entries(root, path.join(root, ...parts)))
      .filter((e) => e.isDirectory())
      .map((e) => [...parts, e.name]);
  let days = [['sessions']];
  // sessions/năm/tháng/ngày
  for (let depth = 0; depth < 3; depth++) days = (await Promise.all(days.map(subfolders))).flat();
  return ['archived_sessions', ...days.map((d) => d.join('.')).filter((id) => FOLDER.test(id))];
}

/** Tên người dùng hoặc Codex đặt cho từng phiên. Dòng sau thay dòng trước. */
async function threadNames(root: string): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  try {
    for await (const line of readLines(
      await resolveAllowed([root], path.join(root, 'session_index.jsonl'))
    )) {
      const entry = parseRecord(line);
      if (typeof entry?.id !== 'string' || typeof entry.thread_name !== 'string') continue;
      names.set(entry.id, entry.thread_name.trim());
    }
  } catch {
    // không có file này thì dùng câu hỏi đầu tiên làm tên
  }
  return names;
}

async function readConversation(
  profile: TProfile,
  folder: string,
  fileName: string,
  names: Map<string, string>
): Promise<TConversation | null> {
  const id = FILE.exec(fileName)?.[1];
  if (!id) return null;
  try {
    const file = await resolveAllowed(
      [profile.dir],
      path.join(profile.dir, ...folder.split('.'), fileName)
    );
    const info = await stat(file);
    const stamp = `${info.mtimeMs}:${info.size}`;
    let hit = cache.get(file);
    if (hit?.stamp !== stamp) {
      hit = { stamp, summary: await summarize(readLines(file)) };
      cache.set(file, hit);
    }
    const { summary } = hit;
    if (summary.subagent) return null;
    return {
      id,
      profileId: profile.id,
      projectId: folder,
      project: summary.cwd || '(không rõ dự án)',
      title: names.get(summary.threadId) || summary.firstPrompt || '(chưa có tiêu đề)',
      messages: summary.messages,
      bytes: info.size,
      updatedAt: info.mtimeMs,
    };
  } catch {
    return null; // file vừa bị xoá, hỏng hoặc không đọc được
  }
}

export async function listConversations(profile: TProfile): Promise<TConversation[]> {
  const names = await threadNames(profile.dir);
  const found: TConversation[] = [];
  for (const folder of await folders(profile.dir)) {
    // đọc lần lượt để không mở quá nhiều file cùng lúc
    for (const entry of await entries(profile.dir, path.join(profile.dir, ...folder.split('.')))) {
      if (!entry.isFile()) continue;
      const conversation = await readConversation(profile, folder, entry.name, names);
      if (conversation) found.push(conversation);
    }
  }
  return found;
}

/** File của một phiên. Id từ giao diện phải đúng dạng, không ghép được đường dẫn khác. */
async function locate(root: string, folder: unknown, id: unknown): Promise<string> {
  if (
    typeof folder !== 'string' ||
    !FOLDER.test(folder) ||
    typeof id !== 'string' ||
    !FILE.test(`${id}.jsonl`)
  ) {
    throw new Error('Id không hợp lệ');
  }
  for (const extension of ['.jsonl', '.jsonl.zst']) {
    const named = path.join(root, ...folder.split('.'), id + extension);
    const info = await lstat(named).catch(() => null);
    if (info?.isFile()) return resolveAllowed([root], named);
  }
  throw new Error('Không tìm thấy file conversation');
}

export async function readMessages(
  root: string,
  folder: unknown,
  id: unknown,
  offset: unknown
): Promise<TMessagePage> {
  if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0)
    throw new Error('Vị trí không hợp lệ');
  const messages: TMessage[] = [];
  let index = 0;
  for await (const line of readLines(await locate(root, folder, id))) {
    for (const message of messagesOf(line)) {
      if (index++ < offset) continue;
      if (messages.length === PAGE_SIZE) return { messages, nextOffset: offset + PAGE_SIZE };
      messages.push(message);
    }
  }
  return { messages, nextOffset: null };
}
