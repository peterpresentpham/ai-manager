import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProfileStore } from '../src/main/profiles/store';
import { resolveAllowed } from '../src/main/security/paths';

let tmp: string;
let allowed: string;
let denied: string;

beforeEach(async () => {
  tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), 'ai-manager-')));
  allowed = path.join(tmp, 'home', '.claude-a');
  // a name that starts like the allowed folder, to catch prefix comparison bugs
  denied = path.join(tmp, 'home', '.claude-ab');
  await mkdir(allowed, { recursive: true });
  await mkdir(denied, { recursive: true });
  await writeFile(path.join(allowed, 'ok.jsonl'), '{}');
  await writeFile(path.join(allowed, '.credentials.json'), '{}');
  await writeFile(path.join(denied, 'private.jsonl'), '{}');
});

afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('resolveAllowed', () => {
  it('cho đọc file trong thư mục được phép', async () => {
    const file = path.join(allowed, 'ok.jsonl');
    await expect(resolveAllowed([allowed], file)).resolves.toBe(file);
  });

  it('chặn thư mục khác', async () => {
    await expect(resolveAllowed([allowed], path.join(denied, 'private.jsonl'))).rejects.toThrow(
      'ngoài'
    );
  });

  it('chặn đường dẫn dùng ..', async () => {
    const sneaky = `${allowed}${path.sep}..${path.sep}.claude-ab${path.sep}private.jsonl`;
    await expect(resolveAllowed([allowed], sneaky)).rejects.toThrow('ngoài');
  });

  it('chặn symlink trỏ ra ngoài', async () => {
    const link = path.join(allowed, 'link');
    await symlink(denied, link, 'junction');
    await expect(resolveAllowed([allowed], path.join(link, 'private.jsonl'))).rejects.toThrow(
      'ngoài'
    );
  });

  it('chặn file đăng nhập', async () => {
    await expect(
      resolveAllowed([allowed], path.join(allowed, '.credentials.json'))
    ).rejects.toThrow('đăng nhập');
  });

  it('không cho gì khi danh sách trống', async () => {
    await expect(resolveAllowed([], path.join(allowed, 'ok.jsonl'))).rejects.toThrow('ngoài');
  });
});

describe('ProfileStore', () => {
  const makeStore = async () => {
    const store = new ProfileStore(path.join(tmp, 'data', 'profiles.json'), path.join(tmp, 'home'));
    await store.load();
    return store;
  };

  it('ban đầu trống', async () => {
    expect((await makeStore()).list()).toEqual([]);
  });

  it('lưu lại thư mục đã thêm và gỡ được', async () => {
    const store = await makeStore();
    const [added] = await store.add(allowed);
    expect((await makeStore()).roots()).toEqual([allowed]);
    await store.remove(added.id);
    expect((await makeStore()).roots()).toEqual([]);
  });

  it('từ chối thư mục home và thư mục chứa nó', async () => {
    const store = await makeStore();
    await expect(store.add(path.join(tmp, 'home'))).rejects.toThrow('home');
    await expect(store.add(tmp)).rejects.toThrow('home');
    expect(store.list()).toEqual([]);
  });
});
