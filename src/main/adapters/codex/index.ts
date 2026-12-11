import { t } from '../../../shared/i18n';
import { lstat, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { TConversation, TMessage, TMessagePage, TProfile } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { readLines } from '../claude/lines';
import { cached } from '../summaryCache';
import { messagesOf, parseRecord, summarize, type TSummary } from './parse';

const PAGE_SIZE = 100;
const FILE = /^(rollout-[A-Za-z0-9._-]+?)\.jsonl(\.zst)?$/;
/** `sessions.2026.09.09` is the folder `sessions/2026/09/09`. */
const FOLDER = /^(archived_sessions|sessions\.\d{4}\.\d{2}\.\d{2})$/;

async function entries(root: string, dir: string) {
  try {
    return await readdir(await resolveAllowed([root], dir), { withFileTypes: true });
  } catch {
    return []; // the folder does not exist yet, or is not allowed
  }
}

/** Folders containing rollout files, as ids. */
async function folders(root: string): Promise<string[]> {
  const subfolders = async (parts: string[]) =>
    (await entries(root, path.join(root, ...parts)))
      .filter((e) => e.isDirectory())
      .map((e) => [...parts, e.name]);
  let days = [['sessions']];
  // sessions/year/month/day
  for (let depth = 0; depth < 3; depth++) days = (await Promise.all(days.map(subfolders))).flat();
  return ['archived_sessions', ...days.map((d) => d.join('.')).filter((id) => FOLDER.test(id))];
}

/** Names given to sessions by the user or Codex. Later lines replace earlier ones. */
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
    // without this file the first prompt is used as the name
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
    const summary = await cached<TSummary>(file, stamp, () => summarize(readLines(file)));
    if (summary.subagent) return null;
    return {
      id,
      profileId: profile.id,
      projectId: folder,
      project: summary.cwd || t('(không rõ dự án)', '(unknown project)'),
      title:
        names.get(summary.threadId) || summary.firstPrompt || t('(chưa có tiêu đề)', '(untitled)'),
      bytes: info.size,
      createdAt: summary.createdAt ?? info.birthtimeMs,
      updatedAt: info.mtimeMs,
      expiresAt: null,
    };
  } catch {
    return null; // the file was just deleted, is broken or cannot be read
  }
}

export async function listConversations(profile: TProfile): Promise<TConversation[]> {
  const names = await threadNames(profile.dir);
  const found: TConversation[] = [];
  for (const folder of await folders(profile.dir)) {
    // read one at a time to avoid opening too many files at once
    for (const entry of await entries(profile.dir, path.join(profile.dir, ...folder.split('.')))) {
      if (!entry.isFile()) continue;
      const conversation = await readConversation(profile, folder, entry.name, names);
      if (conversation) found.push(conversation);
    }
  }
  return found;
}

/**
 * The file of a session. Ids from the UI must match the expected format so they cannot build other
 * paths.
 */
async function locate(root: string, folder: unknown, id: unknown): Promise<string> {
  if (
    typeof folder !== 'string' ||
    !FOLDER.test(folder) ||
    typeof id !== 'string' ||
    !FILE.test(`${id}.jsonl`)
  ) {
    throw new Error(t('Id không hợp lệ', 'Invalid id'));
  }
  for (const extension of ['.jsonl', '.jsonl.zst']) {
    const named = path.join(root, ...folder.split('.'), id + extension);
    const info = await lstat(named).catch(() => null);
    if (info?.isFile()) return resolveAllowed([root], named);
  }
  throw new Error(t('Không tìm thấy file conversation', 'Conversation file not found'));
}

/** Every item of a session, in order. */
export async function* allMessages(root: string, folder: unknown, id: unknown) {
  for await (const line of readLines(await locate(root, folder, id))) yield* messagesOf(line);
}

export async function readMessages(
  root: string,
  folder: unknown,
  id: unknown,
  offset: unknown
): Promise<TMessagePage> {
  if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0)
    throw new Error(t('Vị trí không hợp lệ', 'Invalid position'));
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

export { readConfig } from './config';
