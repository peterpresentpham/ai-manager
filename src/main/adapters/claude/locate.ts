import { t } from '../../../shared/i18n';
import { lstat } from 'node:fs/promises';
import path from 'node:path';
import { resolveAllowed } from '../../security/paths';

/** An id from the UI must be a plain name without path separators. */
function assertName(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !/^[A-Za-z0-9._-]+$/.test(id) || id === '.' || id === '..') {
    throw new Error(t('Id không hợp lệ', 'Invalid id'));
  }
}

/** The file of a conversation inside the allowed profile folder `root`. */
export async function locate(root: string, projectId: unknown, conversationId: unknown) {
  assertName(projectId);
  assertName(conversationId);
  const named = path.join(root, 'projects', projectId, `${conversationId}.jsonl`);
  // a symlink may point to another file; editing or deleting through it hits the wrong target
  if (!(await lstat(named)).isFile())
    throw new Error(t('Đây không phải file conversation', 'This is not a conversation file'));
  const file = await resolveAllowed([root], named);
  return { file, conversationId };
}
