import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cached, loadCache, saveCache } from '../src/main/adapters/summaryCache';

let dir: string;
let store: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'cache-'));
  store = path.join(dir, 'summaries.json');
  await loadCache(store);
});
afterEach(() => rm(dir, { recursive: true, force: true }));

test('mở lại app thì file chưa đổi không phải đọc lại', async () => {
  await cached('/a', '1', async () => 'A');
  await saveCache(store);
  await loadCache(store);

  const read = vi.fn(async () => 'mới');
  expect(await cached('/a', '1', read)).toBe('A');
  expect(read).not.toHaveBeenCalled();
  expect(await cached('/a', '2', read)).toBe('mới');
});

test('file không còn được liệt kê thì bị xoá khỏi bộ nhớ đệm', async () => {
  await cached('/giu', '1', async () => 'A');
  await cached('/bo', '1', async () => 'B');
  await saveCache(store);
  await cached('/giu', '1', async () => 'A');
  await saveCache(store);

  const saved = await readFile(store, 'utf8');
  expect(saved).toContain('/giu');
  expect(saved).not.toContain('/bo');
});

test('file bộ nhớ đệm hỏng thì bỏ qua', async () => {
  await writeFile(store, '{hỏng');
  await loadCache(store);
  expect(await cached('/a', '1', async () => 'A')).toBe('A');
});
