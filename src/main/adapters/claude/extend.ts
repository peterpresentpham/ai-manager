import { readdir, utimes } from 'node:fs/promises';
import path from 'node:path';
import { resolveAllowed } from '../../security/paths';
import { locate } from './locate';

/**
 * Restarts the auto-delete countdown, which Claude Code counts from the last write. Only the file
 * times change, never the content.
 */
export async function extendConversation(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  now = new Date()
): Promise<void> {
  const { file } = await locate(root, projectId, conversationId);
  // subagent chats and tool results have their own times; symlinks are skipped
  const sidecar = file.slice(0, -'.jsonl'.length);
  const inside = await readdir(sidecar, { recursive: true, withFileTypes: true }).catch(() => []);
  for (const entry of inside) {
    if (!entry.isFile()) continue;
    const target = await resolveAllowed([root], path.join(entry.parentPath, entry.name));
    await utimes(target, now, now);
  }
  await utimes(file, now, now);
}
