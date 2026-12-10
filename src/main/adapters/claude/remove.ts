import { lstat, stat } from 'node:fs/promises';
import { resolveAllowed } from '../../security/paths';
import { locate } from './locate';

/** File được ghi trong khoảng này thì coi như conversation có thể đang mở. */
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
 * Đưa conversation vào Thùng rác: file `.jsonl` và thư mục phụ cùng tên (nếu có).
 * `trash` lỗi thì báo lỗi, không bao giờ chuyển sang xoá hẳn.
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
  // thư mục phụ đi trước: nếu lỗi giữa chừng, conversation vẫn còn trong danh sách để xoá lại
  if (info?.isDirectory()) await trash(await resolveAllowed([root], sidecar));
  await trash(file);
}
