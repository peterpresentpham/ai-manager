import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { TConversation } from '../../../shared/types';

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));

export const keyOf = (c: TConversation) => `${c.profileId}/${c.projectId}/${c.id}`;

export const projectName = (project: string) =>
  project.split(/[/\\]/).filter(Boolean).pop() ?? project;

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Kiểu chung cho một dòng trong menu thả xuống và menu chuột phải. */
export const menuItem =
  'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 outline-none data-[highlighted]:bg-accent [&>svg]:size-4';
