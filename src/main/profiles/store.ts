import { t } from '../../shared/i18n';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, realpath, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { TProfile } from '../../shared/types';
import { isInside } from '../security/paths';

const idOf = (dir: string): string => createHash('sha256').update(dir).digest('hex').slice(0, 16);

/** Detects a Codex folder by the file names inside, without opening any file. */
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
 * Folders the app is allowed to read. Starts empty and grows only when the user picks one.
 * The app never scans for profiles.
 */
export class ProfileStore {
  private dirs: string[] = [];
  private homeStateAllowed = false;
  /** Files outside a profile that the user allowed, by profile folder. */
  private links: Record<string, string[]> = {};

  constructor(
    private readonly file: string,
    private readonly homeDir: string
  ) {}

  async load(): Promise<void> {
    try {
      const raw: unknown = JSON.parse(await readFile(this.file, 'utf8'));
      const { dirs, homeState, links } = raw as {
        dirs?: unknown;
        homeState?: unknown;
        links?: Record<string, unknown>;
      };
      this.homeStateAllowed = homeState === true;
      this.links = Object.fromEntries(
        Object.entries(links ?? {}).map(([dir, files]) => [
          dir,
          Array.isArray(files) ? files.filter((f): f is string => typeof f === 'string') : [],
        ])
      );
      this.dirs = Array.isArray(dirs)
        ? dirs.filter((d): d is string => typeof d === 'string' && path.isAbsolute(d))
        : [];
    } catch {
      // missing or broken file: allow nothing
      this.dirs = [];
      this.homeStateAllowed = false;
      this.links = {};
    }
  }

  /**
   * The file holding the MCP config of a profile. Claude Code keeps it inside the profile folder,
   * except for `~/.claude`, which uses `~/.claude.json`. Returns `null` if that file is not
   * allowed.
   */
  async stateFile(dir: string): Promise<string | null> {
    const home = await realpath(this.homeDir);
    if (dir !== path.join(home, '.claude')) return path.join(dir, '.claude.json');
    return this.homeStateAllowed ? path.join(home, '.claude.json') : null;
  }

  async allowHomeState(): Promise<void> {
    await this.save(this.dirs, true);
  }

  linkedFiles(dir: string): string[] {
    return this.links[dir] ?? [];
  }

  async allowLinks(dir: string, files: string[]): Promise<void> {
    const merged = [...new Set([...this.linkedFiles(dir), ...files])];
    await this.save(this.dirs, this.homeStateAllowed, { ...this.links, [dir]: merged });
  }

  list(): TProfile[] {
    return this.dirs.map(toProfile);
  }

  roots(): string[] {
    return [...this.dirs];
  }

  async add(dir: string): Promise<TProfile[]> {
    const real = await realpath(dir);
    if (!(await stat(real)).isDirectory())
      throw new Error(t('Hãy chọn một thư mục', 'Please choose a folder'));
    // the home folder, or one containing it, is too broad
    if (isInside(real, await realpath(this.homeDir))) {
      throw new Error(
        t(
          'Hãy chọn thư mục config, không chọn cả thư mục home',
          'Choose a config folder, not your whole home folder'
        )
      );
    }
    if (!this.dirs.includes(real)) await this.save([...this.dirs, real]);
    return this.list();
  }

  async remove(id: string): Promise<TProfile[]> {
    const removed = this.dirs.find((d) => idOf(d) === id);
    // removing ~/.claude also removes access to ~/.claude.json
    const wasDefault = removed === path.join(await realpath(this.homeDir), '.claude');
    const links = Object.fromEntries(Object.entries(this.links).filter(([d]) => d !== removed));
    await this.save(
      this.dirs.filter((d) => d !== removed),
      this.homeStateAllowed && !wasDefault,
      links
    );
    return this.list();
  }

  private async save(
    dirs: string[],
    homeState = this.homeStateAllowed,
    links = this.links
  ): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify({ dirs, homeState, links }, null, 2));
    await rename(tmp, this.file);
    this.dirs = dirs;
    this.homeStateAllowed = homeState;
    this.links = links;
  }
}
