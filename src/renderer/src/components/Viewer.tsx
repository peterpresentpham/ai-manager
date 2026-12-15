import { t } from '../../../shared/i18n';
import { Check, ChevronRight, Copy, Download, Pencil, Trash2, Wrench } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TConversation, TMessage } from '../../../shared/types';
import { groupTools } from '../lib/group';
import { useVisible } from '../lib/useVisible';
import { errorText, expiryWarning, formatSize, shortDate } from '../lib/utils';
import { Markdown } from './Markdown';
import { Button } from './ui/button';

export function Viewer({
  conversation,
  readOnly,
  onRename,
  onDelete,
  onExport,
}: {
  conversation: TConversation;
  readOnly: boolean;
  onRename: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const [messages, setMessages] = useState<TMessage[]>([]);
  // the newest page is loaded first, then older ones as the user scrolls up
  const [before, setBefore] = useState<number | null>(null);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { profileId, projectId, id } = conversation;
  const warning = expiryWarning(conversation);
  const scroller = useRef<HTMLDivElement>(null);
  /** Distance from the bottom to restore after a page is added above, 0 to start at the bottom. */
  const fromBottom = useRef(0);
  const blocks = groupTools(messages);
  const [copy, setCopy] = useState<'idle' | 'busy' | 'done'>('idle');
  const [copyError, setCopyError] = useState('');

  useEffect(() => {
    if (copy !== 'done') return;
    const timer = setTimeout(() => setCopy('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const copyAll = () => {
    setCopy('busy');
    setCopyError('');
    window.api.copyConversation(profileId, { projectId, id, title: conversation.title }).then(
      () => setCopy('done'),
      (e) => {
        setCopy('idle');
        setCopyError(errorText(e));
      }
    );
  };
  const copyLabel =
    copy === 'done' ? t('Đã copy', 'Copied') : t('Copy toàn bộ (Markdown)', 'Copy all (Markdown)');

  useEffect(() => {
    let stale = false;
    window.api.readMessages(profileId, projectId, id, before).then(
      (page) => {
        if (stale) return;
        const el = scroller.current;
        fromBottom.current = before === null || !el ? 0 : el.scrollHeight - el.scrollTop;
        // the newest page replaces, older pages are added above
        setMessages((old) => (before === null ? page.messages : [...page.messages, ...old]));
        setNextBefore(page.nextBefore);
        setLoading(false);
      },
      (e) => {
        if (stale) return;
        setError(errorText(e));
        setLoading(false);
      }
    );
    return () => {
      stale = true;
    };
  }, [profileId, projectId, id, before]);

  // keeps what the user is looking at in place
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight - fromBottom.current;
  }, [messages]);

  const more = useVisible(
    () => {
      setLoading(true);
      setBefore(nextBefore);
    },
    !loading && !error && nextBefore !== null
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <header className="drag flex h-12 shrink-0 items-center gap-2 border-b px-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold">{conversation.title}</h1>
          <p className="truncate text-xs text-muted-foreground" title={conversation.project}>
            {conversation.project} · {t('Tạo', 'Created')} {shortDate(conversation.createdAt)} ·{' '}
            {t('Sửa', 'Modified')} {shortDate(conversation.updatedAt)} ·{' '}
            {formatSize(conversation.bytes)}
          </p>
        </div>
        {warning && (
          <span className="shrink-0 rounded bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-400">
            {warning}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          title={copyLabel}
          aria-label={copyLabel}
          disabled={copy === 'busy'}
          onClick={copyAll}
        >
          {copy === 'done' ? (
            <Check className="size-4 text-green-600 dark:text-green-400" />
          ) : (
            <Copy className="size-4" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title={t('Xuất file Markdown…', 'Export Markdown file…')}
          aria-label={t('Xuất file Markdown', 'Export Markdown file')}
          onClick={onExport}
        >
          <Download className="size-4" />
        </Button>
        {readOnly ? (
          <span className="shrink-0 rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t('Chỉ xem', 'Read-only')}
          </span>
        ) : (
          <>
            <Button
              variant="ghost"
              size="icon"
              title={t('Đổi tên', 'Rename')}
              aria-label={t('Đổi tên', 'Rename')}
              onClick={onRename}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={t('Xoá', 'Delete')}
              aria-label={t('Xoá', 'Delete')}
              onClick={onDelete}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </>
        )}
      </header>

      {copyError && <p className="border-b px-4 py-1.5 text-destructive">{copyError}</p>}

      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto select-text [overflow-anchor:none]"
      >
        <div className="mx-auto max-w-3xl space-y-4 px-5 py-5">
          <div ref={more} />
          {error && <p className="text-destructive">{error}</p>}
          {loading && (
            <p className="text-center text-muted-foreground">{t('Đang đọc…', 'Loading…')}</p>
          )}
          {blocks.map((block, i) => {
            // counted from the end, so a block keeps its key when older ones are added
            const key = blocks.length - i;
            if (block.role === 'user') {
              return (
                <div key={key} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-muted px-3.5 py-2 leading-relaxed break-words whitespace-pre-wrap">
                    {block.text}
                  </div>
                </div>
              );
            }
            if (block.role === 'assistant') return <Markdown key={key} text={block.text} />;
            return (
              <details key={key} className="group text-muted-foreground">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 select-none">
                  <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" />
                  <Wrench className="size-3.5" />
                  {t('Đã dùng', 'Used')} {block.names.length} tool
                  {block.names.length > 1 && t('', 's')}
                </summary>
                <ul className="mt-1 ml-5 border-l pl-3 font-mono text-xs leading-6">
                  {block.names.map((name, j) => (
                    <li key={j}>{name}</li>
                  ))}
                </ul>
              </details>
            );
          })}
          {!loading && !error && messages.length === 0 && (
            <p className="text-center text-muted-foreground">
              {t('Conversation này không có tin nhắn.', 'This conversation has no messages.')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
