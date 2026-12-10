import { Check, ChevronDown, Folder, Pencil, RotateCw, Search, Trash2 } from 'lucide-react';
import { ContextMenu, DropdownMenu } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import type { TConversation } from '../../../shared/types';
import { dateLabel } from '../lib/group';
import { useVisible } from '../lib/useVisible';
import { cn, keyOf, menuItem, projectName } from '../lib/utils';
import { Button } from './ui/button';

const BATCH = 50;

const timeText = (time: number) => {
  const date = new Date(time);
  return dateLabel(time) === 'Hôm nay' || dateLabel(time) === 'Hôm qua'
    ? date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('vi-VN');
};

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
  /** Đường dẫn các dự án của tài khoản đang chọn. */
  projects: string[];
  /** Chuỗi rỗng nghĩa là mọi dự án. */
  project: string;
  onProject: (project: string) => void;
  loading: boolean;
  selectedKey: string;
  /** Đổi khi người dùng chọn tài khoản hoặc dự án khác. */
  filterKey: string;
  /** Ẩn menu đổi tên, xoá. */
  readOnly: boolean;
  onSelect: (c: TConversation) => void;
  onRename: (c: TConversation) => void;
  onDelete: (c: TConversation) => void;
  onReload: () => void;
}) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(BATCH);
  const scroller = useRef<HTMLDivElement>(null);

  // đổi bộ lọc hoặc từ khoá thì quay lại trang đầu
  const resetKey = `${filterKey}\n${query}`;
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
  const visible = matched.slice(0, limit);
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
            placeholder="Tìm theo tiêu đề"
            aria-label="Tìm theo tiêu đề"
            className="h-8 w-full rounded-md bg-muted pr-2 pl-8 outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <Button variant="ghost" size="icon" title="Tải lại" aria-label="Tải lại" onClick={onReload}>
          <RotateCw className={cn('size-4', loading && 'animate-spin')} />
        </Button>
      </div>

      <div className="shrink-0 border-b px-2 py-1.5">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" className="w-full justify-start" title={project || undefined}>
              <Folder className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate text-left">
                {project ? projectName(project) : 'Mọi dự án'}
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
                      {path ? projectName(path) : 'Mọi dự án'}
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
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto p-2">
        {visible.length === 0 && (
          <p className="p-4 text-center text-muted-foreground">
            {loading ? 'Đang đọc…' : needle ? 'Không tìm thấy.' : 'Không có conversation nào.'}
          </p>
        )}
        {visible.map((c, i) => {
          const label = dateLabel(c.updatedAt);
          const active = keyOf(c) === selectedKey;
          return (
            <div key={keyOf(c)}>
              {(i === 0 || dateLabel(visible[i - 1].updatedAt) !== label) && (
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
                    <div className="mt-0.5 flex justify-between gap-2 text-xs opacity-65">
                      <span className="truncate">{projectName(c.project)}</span>
                      <span className="shrink-0 tabular-nums">{timeText(c.updatedAt)}</span>
                    </div>
                  </button>
                </ContextMenu.Trigger>
                <ContextMenu.Portal>
                  <ContextMenu.Content className="min-w-40 rounded-lg border bg-background p-1 shadow-lg">
                    <ContextMenu.Item className={menuItem} onSelect={() => onRename(c)}>
                      <Pencil /> Đổi tên
                    </ContextMenu.Item>
                    <ContextMenu.Item
                      className={cn(menuItem, 'text-destructive')}
                      onSelect={() => onDelete(c)}
                    >
                      <Trash2 /> Xoá…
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
