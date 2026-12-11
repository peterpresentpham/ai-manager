import { language, t } from '../../../shared/i18n';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { TConversation } from '../../../shared/types';

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));

export const keyOf = (c: TConversation) => `${c.profileId}/${c.projectId}/${c.id}`;

export const projectName = (project: string) =>
  project.split(/[/\\]/).filter(Boolean).pop() ?? project;

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** `14:30` for today, otherwise `09/11` (`Nov 9`), with the year if it is not the current one. */
export function shortDate(time: number, now = new Date()): string {
  const date = new Date(time);
  const sameYear = date.getFullYear() === now.getFullYear();
  if (date.toDateString() === now.toDateString())
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (language() === 'en') {
    const year = sameYear ? undefined : 'numeric';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year });
  }
  // toLocaleDateString writes `09-11` when the year is omitted, so build it by hand
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${two(date.getDate())}/${two(date.getMonth() + 1)}`;
  return sameYear ? day : `${day}/${date.getFullYear()}`;
}

const WARN_DAYS = 3;
const DAY = 24 * 60 * 60 * 1000;

/** Warning text when the conversation is about to be deleted by Claude Code, otherwise `null`. */
export function expiryWarning(c: TConversation, now = Date.now()): string | null {
  if (c.expiresAt === null) return null;
  const days = Math.ceil((c.expiresAt - now) / DAY);
  if (days > WARN_DAYS) return null;
  // cleanup only runs when Claude Code starts, so an overdue file can still be there
  if (days <= 0)
    return t('Sẽ bị xoá khi Claude Code dọn dẹp', 'Will be deleted at the next cleanup');
  return t(`Còn ${days} ngày sẽ bị xoá`, `Deleted in ${days} day${days > 1 ? 's' : ''}`);
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Shared style for a row in dropdown and context menus. */
export const menuItem =
  'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 outline-none data-[highlighted]:bg-accent [&>svg]:size-4';
