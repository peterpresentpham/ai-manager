import { realpath } from 'node:fs/promises';
import path from 'node:path';

/** True nếu `target` là `root` hoặc nằm bên trong `root`. Cả hai phải là đường dẫn đã chuẩn hoá. */
export function isInside(root: string, target: string): boolean {
  const rel = path.relative(root, target);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

/** File đăng nhập: không bao giờ được đọc, kể cả khi nằm trong thư mục được phép. */
function isSecret(file: string): boolean {
  const name = path.basename(file).toLowerCase();
  // auth.json là file đăng nhập của Codex
  return name === '.credentials.json' || name === 'auth.json' || name.endsWith('.key');
}

/**
 * Nơi duy nhất quyết định app được đụng tới một đường dẫn hay không.
 * Mọi thao tác đọc, ghi, xoá phải dùng đường dẫn mà hàm này trả về.
 *
 * `allowedRoots` là các đường dẫn thật (đã `realpath`) lưu lúc người dùng cho phép.
 */
export async function resolveAllowed(
  allowedRoots: readonly string[],
  target: string
): Promise<string> {
  // realpath đi theo symlink, nên link trỏ ra ngoài bị xét theo nơi nó thật sự trỏ tới
  const real = await realpath(target);
  if (!allowedRoots.some((root) => isInside(root, real))) {
    throw new Error('Đường dẫn này nằm ngoài các thư mục được cho phép');
  }
  if (isSecret(real)) throw new Error('App không đọc file đăng nhập');
  return real;
}
