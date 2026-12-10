import { Dialog } from 'radix-ui';
import type { TProfile } from '../../../shared/types';
import { Button } from './ui/button';

export function RemoveProfileDialog({
  profile,
  onClose,
  onConfirm,
}: {
  profile: TProfile;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="no-drag fixed inset-0 bg-black/40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-background p-5 shadow-xl">
          <Dialog.Title className="text-sm font-semibold">
            Gỡ quyền đọc “{profile.name}”?
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-muted-foreground">
            App sẽ không đọc thư mục này nữa. File trong thư mục không bị xoá, bạn có thể thêm lại
            bất cứ lúc nào.
          </Dialog.Description>
          <p className="mt-2 font-mono text-xs break-all">{profile.dir}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="outline">Huỷ</Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button variant="destructive" onClick={onConfirm}>
                Gỡ quyền
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
