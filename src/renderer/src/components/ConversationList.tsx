import { t } from '../../../shared/i18n';
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  Folder,
  Pencil,
  RotateCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ContextMenu, DropdownMenu } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import type { TConversation } from '../../../shared/types';
import { dateLabel } from '../lib/group';
import { useStoredState } from '../lib/useStoredState';
import { useVisible } from '../lib/useVisible';
import { cn, keyOf, menuItem, projectName, shortDate } from '../lib/utils';
import { Button } from './ui/button';

const BATCH = 50;

const SORTS = {
  updatedAt: t('Ngày sửa cuối', 'Last modified'),
  createdAt: t('Ngày tạo', 'Created'),
};
type TSort = keyof typeof SORTS;

export function ConversationList({
  conversations,
  projects,
  project,
  onProject,
  loading,
  selectedKey,
  filterKey,
  readOnly,
  onSelect,
  onRename,
  onDelete,
  onReload,
}: {
  conversations: TConversation[];
  /** Project paths of the selected account. */
  projects: string[];
  /** An empty string means all projects. */
  project: string;
  onProject: (project: string) => void;
  loading: boolean;
  selectedKey: string;
  /** Changes when the user picks another account or project. */
  filterKey: string;
  /** Hides the rename and delete menu. */
  readOnly: boolean;
  onSelect: (c: TConversation) => void;
  onRename: (c: TConversation) => void;
  onDelete: (c: TConversation) => void;
  onReload: () => void;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(BATCH);
  const [sort, setSort] = useStoredState<TSort>('sort', 'updatedAt');
  const scroller = useRef<HTMLDivElement>(null);

  // go back to the first page when the filter, sort order or query changes
  const resetKey = `${filterKey}\n${sort}\n${query}`;
  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setLimit(BATCH);
  }
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  const needle = query.trim().toLocaleLowerCase('vi');
  const matched = needle
    ? conversations.filter((c) => c.title.toLocaleLowerCase('vi').includes(needle))
    : conversations;
  // newest first
  const visible = [...matched].sort((a, b) => b[sort] - a[sort]).slice(0, limit);
  const more = useVisible(() => setLimit((n) => n + BATCH), matched.length > limit);

  return (
    <div className="flex min-h-0 flex-col border-r">
      <div className="drag flex h-12 shrink-0 items-center gap-1 border-b px-2">
        <label className="relative flex-1">
          <Search className="absolute top-2 left-2 size-4 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Tìm theo tiêu đề', 'Search titles')}
            aria-label={t('Tìm theo tiêu đề', 'Search titles')}
            className="h-8 w-full rounded-md bg-muted pr-2 pl-8 outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <Button
          variant="ghost"
          size="icon"
          title={t('Tải lại', 'Reload')}
          aria-label={t('Tải lại', 'Reload')}
          onClick={onReload}
        >
          <RotateCw className={cn('size-4', loading && 'animate-spin')} />
        </Button>
      </div>

      <div className="flex shrink-0 gap-1 border-b px-2 py-1.5">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button
              variant="ghost"
              className="min-w-0 flex-1 justify-start"
              title={project || undefined}
            >
              <Folder className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate text-left">
                {project ? projectName(project) : t('Mọi dự án', 'All projects')}
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={4}
              className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-72 overflow-y-auto rounded-lg border bg-background p-1 shadow-lg"
            >
              <DropdownMenu.RadioGroup value={project} onValueChange={onProject}>
                {['', ...projects].map((path) => (
                  <DropdownMenu.RadioItem
                    key={path}
                    value={path}
                    title={path || undefined}
                    className={menuItem}
                  >
                    <span className="flex-1 truncate">
                      {path ? projectName(path) : t('Mọi dự án', 'All projects')}
                    </span>
                    <DropdownMenu.ItemIndicator>
                      <Check className="size-4" />
                    </DropdownMenu.ItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" className="shrink-0" title={t('Sắp xếp theo', 'Sort by')}>
              <ArrowDownWideNarrow className="size-4 text-muted-foreground" />
              {SORTS[sort]}
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="min-w-44 rounded-lg border bg-background p-1 shadow-lg"
            >
              <DropdownMenu.RadioGroup value={sort} onValueChange={(v) => setSort(v as TSort)}>
                {(Object.keys(SORTS) as TSort[]).map((key) => (
                  <DropdownMenu.RadioItem key={key} value={key} className={menuItem}>
                    <span className="flex-1">{SORTS[key]}</span>
                    <DropdownMenu.ItemIndicator>
                      <Check className="size-4" />
                    </DropdownMenu.ItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto p-2">
        {visible.length === 0 && (
          <p className="p-4 text-center text-muted-foreground">
            {loading
              ? t('Đang đọc…', 'Loading…')
              : needle
                ? t('Không tìm thấy.', 'No matches.')
                : t('Không có conversation nào.', 'No conversations.')}
          </p>
        )}
        {visible.map((c, i) => {
          const label = dateLabel(c[sort]);
          const active = keyOf(c) === selectedKey;
          return (
            <div key={keyOf(c)}>
              {(i === 0 || dateLabel(visible[i - 1][sort]) !== label) && (
                <h3
                  className={cn(
                    'px-2 pb-1 text-[11px] font-semibold text-muted-foreground',
                    i > 0 && 'pt-3'
                  )}
                >
                  {label}
                </h3>
              )}
              <ContextMenu.Root>
                <ContextMenu.Trigger asChild disabled={readOnly}>
                  <button
                    type="button"
                    aria-current={active || undefined}
                    onClick={() => onSelect(c)}
                    className={cn(
                      'block w-full rounded-lg px-2.5 py-2 text-left',
                      active ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
                    )}
                  >
                    <div className="truncate font-medium">{c.title}</div>
                    <div className="mt-0.5 truncate text-xs opacity-65">
                      {projectName(c.project)}
                    </div>
                    <div className="mt-0.5 truncate text-xs tabular-nums opacity-65">
                      {t('Tạo', 'Created')} {shortDate(c.createdAt)} · {t('Sửa', 'Modified')}{' '}
                      {shortDate(c.updatedAt)}
                    </div>
                  </button>
                </ContextMenu.Trigger>
                <ContextMenu.Portal>
                  <ContextMenu.Content className="min-w-40 rounded-lg border bg-background p-1 shadow-lg">
                    <ContextMenu.Item className={menuItem} onSelect={() => onRename(c)}>
                      <Pencil /> {t('Đổi tên', 'Rename')}
                    </ContextMenu.Item>
                    <ContextMenu.Item
                      className={cn(menuItem, 'text-destructive')}
                      onSelect={() => onDelete(c)}
                    >
                      <Trash2 /> {t('Xoá…', 'Delete…')}
                    </ContextMenu.Item>
                  </ContextMenu.Content>
                </ContextMenu.Portal>
              </ContextMenu.Root>
            </div>
          );
        })}
        <div ref={more} />
      </div>
    </div>
  );
}
