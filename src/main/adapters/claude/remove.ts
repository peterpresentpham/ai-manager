import { lstat, stat } from 'node:fs/promises';
import { resolveAllowed } from '../../security/paths';
import { locate } from './locate';

/** A file written within this window means the conversation may be open. */
const ACTIVE_MS = 5 * 60 * 1000;

export async function isRecentlyActive(
  root: string,
  projectId: unknown,
  conversationId: unknown
): Promise<boolean> {
  const { file } = await locate(root, projectId, conversationId);
  return Date.now() - (await stat(file)).mtimeMs < ACTIVE_MS;
}

/**
 * Moves a conversation to the Trash: the `.jsonl` file and its folder of the same name, if any.
 * If `trash` fails the error is reported; it never falls back to permanent deletion.
 */
export async function removeConversation(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  trash: (target: string) => Promise<void>
): Promise<void> {
  const { file } = await locate(root, projectId, conversationId);
  const sidecar = file.slice(0, -'.jsonl'.length);
  const info = await lstat(sidecar).catch(() => null);
  // the folder goes first: if something fails midway, the conversation stays listed and can be
  // deleted again
  if (info?.isDirectory()) await trash(await resolveAllowed([root], sidecar));
  await trash(file);
}
