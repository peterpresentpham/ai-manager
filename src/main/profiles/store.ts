import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { TProfile } from '../../shared/types';
import { isInside } from '../security/paths';

const idOf = (dir: string): string => createHash('sha256').update(dir).digest('hex').slice(0, 16);

/** Nhận ra thư mục của Codex qua tên file bên trong, không mở file nào. */
function kindOf(dir: string): TProfile['kind'] {
  const has = (name: string) => existsSync(path.join(dir, name));
  return has('config.toml') || (!has('projects') && has('sessions')) ? 'codex' : 'claude';
}

const toProfile = (dir: string): TProfile => ({
  id: idOf(dir),
  name: path.basename(dir),
  dir,
  kind: kindOf(dir),
});

/**
 * Danh sách thư mục được phép đọc. Ban đầu trống, chỉ thêm khi người dùng tự chọn.
 * App không tự quét tìm profile.
 */
export class ProfileStore {
  private dirs: string[] = [];
  private homeStateAllowed = false;

  constructor(
    private readonly file: string,
    private readonly homeDir: string
  ) {}

  async load(): Promise<void> {
    try {
      const raw: unknown = JSON.parse(await readFile(this.file, 'utf8'));
      const { dirs, homeState } = raw as { dirs?: unknown; homeState?: unknown };
      this.homeStateAllowed = homeState === true;
      this.dirs = Array.isArray(dirs)
        ? dirs.filter((d): d is string => typeof d === 'string' && path.isAbsolute(d))
        : [];
    } catch {
      // chưa có file hoặc file hỏng: không cho phép gì cả
      this.dirs = [];
      this.homeStateAllowed = false;
    }
  }

  /**
   * File chứa cấu hình MCP của một profile. Claude Code để nó trong thư mục profile, riêng `~/.claude`
   * thì để ở `~/.claude.json`. Trả về `null` nếu file đó chưa được cho phép.
   */
  async stateFile(dir: string): Promise<string | null> {
    const home = await realpath(this.homeDir);
    if (dir !== path.join(home, '.claude')) return path.join(dir, '.claude.json');
    return this.homeStateAllowed ? path.join(home, '.claude.json') : null;
  }

  async allowHomeState(): Promise<void> {
    await this.save(this.dirs, true);
  }

  list(): TProfile[] {
    return this.dirs.map(toProfile);
  }

  roots(): string[] {
    return [...this.dirs];
  }

  async add(dir: string): Promise<TProfile[]> {
    const real = await realpath(dir);
    if (!(await stat(real)).isDirectory()) throw new Error('Hãy chọn một thư mục');
    // thư mục home, hoặc thư mục chứa nó, thì quá rộng
    if (isInside(real, await realpath(this.homeDir))) {
      throw new Error('Hãy chọn thư mục config, không chọn cả thư mục home');
    }
    if (!this.dirs.includes(real)) await this.save([...this.dirs, real]);
    return this.list();
  }

  async remove(id: string): Promise<TProfile[]> {
    const removed = this.dirs.find((d) => idOf(d) === id);
    // gỡ ~/.claude thì quyền đọc ~/.claude.json cũng mất theo
    const wasDefault = removed === path.join(await realpath(this.homeDir), '.claude');
    await this.save(
      this.dirs.filter((d) => d !== removed),
      this.homeStateAllowed && !wasDefault
    );
    return this.list();
  }

  private async save(dirs: string[], homeState = this.homeStateAllowed): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify({ dirs, homeState }, null, 2));
    await rename(tmp, this.file);
    this.dirs = dirs;
    this.homeStateAllowed = homeState;
  }
}
