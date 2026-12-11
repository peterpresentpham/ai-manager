import { t } from '../../../shared/i18n';
import { ChevronRight, Pencil, Trash2, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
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
}: {
  conversation: TConversation;
  readOnly: boolean;
  onRename: () => void;
  onDelete: () => void;
}) {
  const [messages, setMessages] = useState<TMessage[]>([]);
  const [offset, setOffset] = useState(0);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { profileId, projectId, id } = conversation;
  const warning = expiryWarning(conversation);

  useEffect(() => {
    let stale = false;
    window.api.readMessages(profileId, projectId, id, offset).then(
      (page) => {
        if (stale) return;
        // the first page replaces, later pages append
        setMessages((old) => (offset === 0 ? page.messages : [...old, ...page.messages]));
        setNextOffset(page.nextOffset);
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
  }, [profileId, projectId, id, offset]);

  const more = useVisible(
    () => {
      setLoading(true);
      setOffset(nextOffset!);
    },
    !loading && !error && nextOffset !== null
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

      <div className="min-h-0 flex-1 overflow-y-auto select-text">
        <div className="mx-auto max-w-3xl space-y-4 px-5 py-5">
          {groupTools(messages).map((block, i) => {
            if (block.role === 'user') {
              return (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-muted px-3.5 py-2 leading-relaxed break-words whitespace-pre-wrap">
                    {block.text}
                  </div>
                </div>
              );
            }
            if (block.role === 'assistant') return <Markdown key={i} text={block.text} />;
            return (
              <details key={i} className="group text-muted-foreground">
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
          {error && <p className="text-destructive">{error}</p>}
          {loading && (
            <p className="text-center text-muted-foreground">{t('Đang đọc…', 'Loading…')}</p>
          )}
          {!loading && !error && messages.length === 0 && (
            <p className="text-center text-muted-foreground">
              {t('Conversation này không có tin nhắn.', 'This conversation has no messages.')}
            </p>
          )}
          <div ref={more} />
        </div>
      </div>
    </div>
  );
}
