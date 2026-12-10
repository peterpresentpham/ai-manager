import { t } from '../../../shared/i18n';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import type { TConversation } from '../../../shared/types';
import { errorText } from '../lib/utils';
import { Button } from './ui/button';

export function RenameDialog({
  conversation,
  onClose,
  onRenamed,
}: {
  conversation: TConversation;
  onClose: () => void;
  onRenamed: () => void;
}) {
  const [title, setTitle] = useState(conversation.title);
  const [error, setError] = useState('');

  async function save() {
    try {
      await window.api.renameConversation(
        conversation.profileId,
        conversation.projectId,
        conversation.id,
        title
      );
      onRenamed();
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="no-drag fixed inset-0 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-background p-5 shadow-xl"
        >
          <Dialog.Title className="text-sm font-semibold">
            {t('Đổi tên conversation', 'Rename conversation')}
          </Dialog.Title>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <input
              autoFocus
              onFocus={(e) => e.target.select()}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-3 h-9 w-full rounded-md border bg-background px-3 outline-none focus:ring-2 focus:ring-primary"
            />
            {error && <p className="mt-2 text-destructive">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>
                {t('Huỷ', 'Cancel')}
              </Button>
              <Button type="submit" disabled={!title.trim()}>
                {t('Lưu', 'Save')}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
