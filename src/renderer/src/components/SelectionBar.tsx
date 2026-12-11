import { CalendarPlus, FileDown, Trash2, X } from 'lucide-react';
import { t } from '../../../shared/i18n';
import type { TConversation } from '../../../shared/types';
import { formatSize } from '../lib/utils';
import { Button } from './ui/button';

export function SelectionBar({
  chosen,
  total,
  readOnly,
  onAll,
  onNone,
  onClose,
  onExport,
  onExtend,
  onDelete,
}: {
  chosen: TConversation[];
  /** How many rows match the current filters. */
  total: number;
  readOnly: boolean;
  onAll: () => void;
  onNone: () => void;
  onClose: () => void;
  onExport: () => void;
  onExtend: () => void;
  onDelete: () => void;
}) {
  const none = chosen.length === 0;
  const all = total > 0 && chosen.length === total;
  return (
    <div className="shrink-0 border-t bg-muted/50 p-2">
      <div className="flex items-center gap-2 px-1 text-xs">
        <span className="flex-1 truncate font-medium tabular-nums">
          {t(`Đã chọn ${chosen.length}`, `${chosen.length} selected`)}
          {!none && ` · ${formatSize(chosen.reduce((sum, c) => sum + c.bytes, 0))}`}
        </span>
        <button type="button" className="font-medium text-primary" onClick={all ? onNone : onAll}>
          {all ? t('Bỏ chọn hết', 'Select none') : t(`Chọn tất cả ${total}`, `Select all ${total}`)}
        </button>
        <Button
          variant="ghost"
          size="icon"
          title={t('Thoát chế độ chọn (Esc)', 'Stop selecting (Esc)')}
          aria-label={t('Thoát chế độ chọn', 'Stop selecting')}
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        <Button
          variant="outline"
          className="flex-1 px-2 whitespace-nowrap"
          disabled={none}
          onClick={onExport}
        >
          <FileDown className="size-4" />
          {t('Xuất', 'Export')}
        </Button>
        {/* only Claude Code deletes old conversations by itself */}
        {!readOnly && (
          <>
            <Button
              variant="outline"
              className="flex-1 px-2 whitespace-nowrap"
              disabled={none}
              title={t('Đếm lại hạn tự xoá từ hôm nay', 'Restart the auto-delete countdown')}
              onClick={onExtend}
            >
              <CalendarPlus className="size-4" />
              {t('Gia hạn', 'Extend')}
            </Button>
            <Button
              variant="outline"
              className="flex-1 px-2 whitespace-nowrap text-destructive"
              disabled={none}
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
              {t('Xoá…', 'Delete…')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
