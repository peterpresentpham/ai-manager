import { t } from '../../../shared/i18n';
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  Folder,
  ListChecks,
  Pencil,
  RotateCw,
  Search,
  Square,
  SquareCheck,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { ContextMenu, DropdownMenu } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import type { TConversation } from '../../../shared/types';
import { dateLabel } from '../lib/group';
import { useSelection } from '../lib/useSelection';
import { useStoredState } from '../lib/useStoredState';
import { useVisible } from '../lib/useVisible';
import { cn, expiryWarning, keyOf, menuItem, projectName, shortDate } from '../lib/utils';
import { SelectionBar } from './SelectionBar';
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
  onExport,
  onExtend,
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
  /** Hides everything that changes files: rename, delete, extend. */
  readOnly: boolean;
  onSelect: (c: TConversation) => void;
  onRename: (c: TConversation) => void;
  /** The three below resolve to `true` when something was done. */
  onDelete: (list: TConversation[]) => Promise<boolean>;
  onExport: (list: TConversation[]) => Promise<boolean>;
  onExtend: (list: TConversation[]) => Promise<boolean>;
  onReload: () => void;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(BATCH);
  const [sort, setSort] = useStoredState<TSort>('sort', 'updatedAt');
  const [expiringOnly, setExpiringOnly] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const expiring = conversations.filter((c) => expiryWarning(c));
  // the filter turns itself off when nothing is left to warn about
  const onlyExpiring = expiringOnly && expiring.length > 0;

  // go back to the first page when a filter, the sort order or the query changes
  const resetKey = `${filterKey}\n${sort}\n${query}\n${onlyExpiring}`;
  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setLimit(BATCH);
  }
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  const needle = query.trim().toLocaleLowerCase('vi');
  const pool = onlyExpiring ? expiring : conversations;
  const matched = needle
    ? pool.filter((c) => c.title.toLocaleLowerCase('vi').includes(needle))
    : pool;
  // newest first
  const sorted = [...matched].sort((a, b) => b[sort] - a[sort]);
  const visible = sorted.slice(0, limit);
  const keys = sorted.map(keyOf);
  const selection = useSelection(filterKey);
  // actions never touch a conversation hidden by the search or the filter
  const chosen = sorted.filter((c) => selection.picked.has(keyOf(c)));
  const run = async (action: (list: TConversation[]) => Promise<boolean>) => {
    if (await action(chosen)) selection.clear();
  };
  const more = useVisible(() => setLimit((n) => n + BATCH), matched.length > limit);

  return (
    <div
      className="flex min-h-0 flex-col border-r"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && selection.selecting) selection.clear();
      }}
    >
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
          title={t('Chọn nhiều (hoặc giữ ⌘, ⇧ khi bấm)', 'Select several (or ⌘ / ⇧ click)')}
          aria-label={t('Chọn nhiều', 'Select several')}
          aria-pressed={selection.selecting}
          className={cn(selection.selecting && 'bg-accent')}
          onClick={selection.selecting ? selection.clear : selection.start}
        >
          <ListChecks className="size-4" />
        </Button>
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

      {expiring.length > 0 && (
        <button
          type="button"
          aria-pressed={onlyExpiring}
          title={t(
            'Claude Code tự xoá conversation không được ghi thêm quá số ngày trong cleanupPeriodDays.',
            'Claude Code deletes conversations not written to for longer than cleanupPeriodDays.'
          )}
          onClick={() => setExpiringOnly(!onlyExpiring)}
          className={cn(
            'flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-left text-xs text-amber-700 dark:text-amber-400',
            onlyExpiring ? 'bg-amber-500/20' : 'bg-amber-500/10 hover:bg-amber-500/20'
          )}
        >
          <TriangleAlert className="size-3.5 shrink-0" />
          <span className="flex-1">
            {t(
              `${expiring.length} conversation sắp bị xoá`,
              `${expiring.length} conversation${expiring.length > 1 ? 's' : ''} expiring soon`
            )}
          </span>
          <span className="shrink-0 font-medium">
            {onlyExpiring ? t('Xem tất cả', 'Show all') : t('Lọc ra', 'Show')}
          </span>
        </button>
      )}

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
          const picked = selection.picked.has(keyOf(c));
          const active = !selection.selecting && keyOf(c) === selectedKey;
          const Box = picked ? SquareCheck : Square;
          const warning = expiryWarning(c);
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
                <ContextMenu.Trigger asChild disabled={readOnly || selection.selecting}>
                  <button
                    type="button"
                    aria-current={active || undefined}
                    aria-pressed={selection.selecting ? picked : undefined}
                    onClick={(e) => {
                      if (selection.selecting || e.metaKey || e.ctrlKey || e.shiftKey)
                        selection.pick(keyOf(c), keys, e.shiftKey);
                      else onSelect(c);
                    }}
                    className={cn(
                      'flex w-full gap-2 rounded-lg px-2.5 py-2 text-left',
                      active ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
                      picked && 'bg-primary/10 hover:bg-primary/15'
                    )}
                  >
                    {selection.selecting && (
                      <Box
                        className={cn(
                          'mt-0.5 size-4 shrink-0',
                          picked ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{c.title}</div>
                      <div className="mt-0.5 truncate text-xs opacity-65">
                        {projectName(c.project)}
                      </div>
                      <div className="mt-0.5 truncate text-xs tabular-nums opacity-65">
                        {t('Tạo', 'Created')} {shortDate(c.createdAt)} · {t('Sửa', 'Modified')}{' '}
                        {shortDate(c.updatedAt)}
                      </div>
                      {warning && (
                        <div
                          className={cn(
                            'mt-0.5 flex items-center gap-1 text-xs',
                            !active && 'text-amber-700 dark:text-amber-400'
                          )}
                        >
                          <TriangleAlert className="size-3 shrink-0" />
                          <span className="truncate">{warning}</span>
                        </div>
                      )}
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
                      onSelect={() => void onDelete([c])}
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

      {selection.selecting && (
        <SelectionBar
          chosen={chosen}
          total={sorted.length}
          readOnly={readOnly}
          onAll={() => selection.setAll(keys)}
          onNone={() => selection.setAll([])}
          onClose={selection.clear}
          onExport={() => void run(onExport)}
          onExtend={() => void run(onExtend)}
          onDelete={() => void run(onDelete)}
        />
      )}
    </div>
  );
}
