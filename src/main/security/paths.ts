import { t } from '../../shared/i18n';
import { realpath } from 'node:fs/promises';
import path from 'node:path';

/** True if `target` is `root` or inside it. Both must be normalized paths. */
export function isInside(root: string, target: string): boolean {
  const rel = path.relative(root, target);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

/** Login files: never read, even inside an allowed folder. */
function isSecret(file: string): boolean {
  const name = path.basename(file).toLowerCase();
  // auth.json is Codex's login file
  return name === '.credentials.json' || name === 'auth.json' || name.endsWith('.key');
}

/**
 * The only place that decides whether the app may touch a path.
 * Every read, write and delete must use the path returned by this function.
 *
 * `allowedRoots` are real paths (after `realpath`) saved when the user granted access.
 */
export async function resolveAllowed(
  allowedRoots: readonly string[],
  target: string
): Promise<string> {
  // realpath follows symlinks, so a link pointing outside is judged by its real destination
  const real = await realpath(target);
  if (!allowedRoots.some((root) => isInside(root, real))) {
    throw new Error(
      t(
        'Đường dẫn này nằm ngoài các thư mục được cho phép',
        'This path is outside the allowed folders'
      )
    );
  }
  if (isSecret(real))
    throw new Error(t('App không đọc file đăng nhập', 'The app does not read login files'));
  return real;
}
