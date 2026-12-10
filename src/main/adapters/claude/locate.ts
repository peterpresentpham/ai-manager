import { lstat } from 'node:fs/promises';
import path from 'node:path';
import { resolveAllowed } from '../../security/paths';

/** Id từ giao diện phải là một tên đơn, không chứa dấu phân cách đường dẫn. */
function assertName(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !/^[A-Za-z0-9._-]+$/.test(id) || id === '.' || id === '..') {
    throw new Error('Id không hợp lệ');
  }
}

/** File của một conversation trong thư mục profile `root` đã được cho phép. */
export async function locate(root: string, projectId: unknown, conversationId: unknown) {
  assertName(projectId);
  assertName(conversationId);
  const named = path.join(root, 'projects', projectId, `${conversationId}.jsonl`);
  // symlink có thể trỏ sang file khác, sửa hoặc xoá theo nó là nhầm đối tượng
  if (!(await lstat(named)).isFile()) throw new Error('Đây không phải file conversation');
  const file = await resolveAllowed([root], named);
  return { file, conversationId };
}
