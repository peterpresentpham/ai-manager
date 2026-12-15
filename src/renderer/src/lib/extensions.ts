import type { TExtension } from '../../../shared/types';
import { matches } from './search';

export const PAGE_SIZE = 20;

/** Items whose name, description or source contains the query, ignoring case. */
export function searchExtensions(items: TExtension[], query: string) {
  return items.filter((e) => matches(query, e.name, e.description, e.source));
}

/** One page of a list. A page number outside the list is moved back inside it. */
export function pageOf<T>(items: T[], wanted: number) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, wanted), pages);
  return { page, pages, shown: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}
