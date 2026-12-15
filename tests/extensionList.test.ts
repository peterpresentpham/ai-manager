import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, pageOf, searchExtensions } from '../src/renderer/src/lib/extensions';

const item = (name: string, description = '', source = 'user') => ({
  name,
  description,
  source,
  path: `/fake/${name}`,
  body: '',
});

describe('searchExtensions', () => {
  const items = [item('reviewer', 'Đọc lại code'), item('planner', '', 'plugin:demo')];

  it('matches name, description or source, ignoring case', () => {
    expect(searchExtensions(items, 'REVIEW')).toEqual([items[0]]);
    expect(searchExtensions(items, 'đọc')).toEqual([items[0]]);
    expect(searchExtensions(items, 'demo')).toEqual([items[1]]);
    expect(searchExtensions(items, 'nothing')).toEqual([]);
  });

  it('keeps everything for a blank query', () => {
    expect(searchExtensions(items, '  ')).toEqual(items);
  });
});

describe('pageOf', () => {
  const list = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => i);

  it('splits the list into pages', () => {
    expect(pageOf(list, 1)).toMatchObject({ page: 1, pages: 2 });
    expect(pageOf(list, 2).shown).toEqual(list.slice(PAGE_SIZE));
  });

  it('keeps the page number inside the list', () => {
    expect(pageOf(list, 9).page).toBe(2);
    expect(pageOf([], 3)).toEqual({ page: 1, pages: 1, shown: [] });
  });
});
