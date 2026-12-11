import type { MessageBoxOptions, MessageBoxReturnValue } from 'electron';
import { t } from '../shared/i18n';
import {
  isExtra,
  isRecentlyActive,
  planRemoval,
  removeTargets,
  type TTarget,
} from './adapters/claude/remove';
import type { TRef } from '../shared/types';
import { reasonOf, shortList } from './refs';

type TDeps = {
  showMessageBox: (options: MessageBoxOptions) => Promise<MessageBoxReturnValue>;
  trash: (target: string) => Promise<void>;
};

function describe({ kind }: TTarget): string {
  switch (kind) {
    case 'chat':
      return t('Nội dung chat và ảnh đã dán', 'Chat messages and pasted images');
    case 'sidecar':
      return t('Chat của subagent và kết quả tool', 'Subagent chats and tool results');
    case 'fileHistory':
      return t('Bản sao các file Claude đã sửa', 'Backups of files Claude edited');
    case 'sessionEnv':
      return t('Dữ liệu môi trường của phiên', 'Session environment data');
  }
}

const bullets = (lines: string[]) => lines.map((line) => `• ${line}`).join('\n');

const withPaths = (targets: TTarget[]) =>
  bullets(targets.map((target) => `${describe(target)}:\n  ${target.path}`));

function confirmDetail(targets: TTarget[], active: number, titles: string[]): string {
  // many conversations have the same kinds of data, list each kind once
  const kinds = (list: TTarget[]) => bullets([...new Set(list.map(describe))]);
  const always = targets.filter((target) => !isExtra(target));
  const extras = targets.filter(isExtra);
  const many = titles.length > 1;
  const parts = [
    active > 0 &&
      (many
        ? t(
            `⚠️ ${active} conversation vừa được ghi trong 5 phút qua, có thể đang mở trong Claude Code. Hãy đóng chúng trước.`,
            `⚠️ ${active} of them were written in the last 5 minutes and may be open in Claude Code. Close them first.`
          )
        : t(
            '⚠️ Conversation này vừa được ghi trong 5 phút qua, có thể đang mở trong Claude Code. Hãy đóng nó trước.',
            '⚠️ This conversation was written in the last 5 minutes and may be open in Claude Code. Close it first.'
          )),
    many && shortList(titles),
    `${t('Sẽ chuyển vào Thùng rác:', 'Will be moved to the Trash:')}\n${kinds(always)}`,
    extras.length > 0 &&
      `${t('Xoá thêm nếu bạn để dấu tick bên dưới:', 'Also removed if the box below stays ticked:')}\n${kinds(extras)}`,
    t(
      'Giữ nguyên: code trong dự án của bạn, và những câu bạn đã gõ hoặc dán (history.jsonl, paste-cache).',
      'Kept: the code in your projects, and what you typed or pasted (history.jsonl, paste-cache).'
    ),
    t(
      'Hoàn tác được: kéo từ Thùng rác về chỗ cũ, cho tới khi bạn dọn Thùng rác.',
      'Can be undone: drag the items back from the Trash, until you empty it.'
    ),
  ];
  return parts.filter(Boolean).join('\n\n');
}

function resultBox(moved: TTarget[], left: TTarget[], error: unknown): MessageBoxOptions {
  const restore = t(
    'Để khôi phục, kéo từng mục từ Thùng rác về đúng đường dẫn ở trên. Mục trùng tên bị macOS đổi tên thì đổi lại như cũ.',
    'To restore, drag each item from the Trash back to the path above. If macOS renamed an item because of a duplicate name, rename it back.'
  );
  const done = moved.length
    ? `${t('Đã chuyển vào Thùng rác:', 'Moved to the Trash:')}\n${withPaths(moved)}\n\n${restore}`
    : t('Chưa có gì bị xoá.', 'Nothing was deleted.');
  if (!left.length) {
    return {
      type: 'info',
      buttons: ['OK'],
      message: t('Đã xoá conversation', 'Conversation deleted'),
      detail: done,
    };
  }
  const reason = reasonOf(error);
  return {
    type: 'error',
    buttons: ['OK'],
    message: t('Chưa xoá hết được', 'Could not delete everything'),
    detail: `${t('Còn lại:', 'Still there:')}\n${withPaths(left)}\n\n${t('Lỗi', 'Error')}: ${reason}\n\n${done}`,
  };
}

type TOutcome = { ref: TRef; moved: TTarget[]; left: TTarget[]; error: unknown };

/** Report for several conversations: full paths of every item would not fit in a dialog. */
function summaryBox(outcomes: TOutcome[]): MessageBoxOptions {
  const deleted = outcomes.filter((o) => !o.error);
  const failed = outcomes.filter((o) => o.error);
  const chats = deleted.flatMap((o) =>
    o.moved.filter((x) => x.kind === 'chat').map((x) => `${o.ref.title}:\n  ${x.path}`)
  );
  const parts = [
    failed.length > 0 &&
      `${t('Chưa xoá được:', 'Not deleted:')}\n${shortList(failed.map((o) => `${o.ref.title} (${reasonOf(o.error)})`))}`,
    chats.length > 0 &&
      `${t('Đã chuyển vào Thùng rác. Để khôi phục, kéo file về đúng đường dẫn:', 'Moved to the Trash. To restore, drag a file back to its path:')}\n${shortList(chats)}`,
  ];
  return {
    type: failed.length ? 'error' : 'info',
    buttons: ['OK'],
    message: t(
      `Đã xoá ${deleted.length}/${outcomes.length} conversation`,
      `Deleted ${deleted.length} of ${outcomes.length} conversations`
    ),
    detail: parts.filter(Boolean).join('\n\n'),
  };
}

/**
 * Tells the user what will be deleted, asks, deletes, then reports the result. Returns `false` when
 * nothing was moved.
 */
export async function deleteConversations(
  root: string,
  refs: TRef[],
  { showMessageBox, trash }: TDeps
): Promise<boolean> {
  const plans: { ref: TRef; targets: TTarget[] }[] = [];
  let active = 0;
  for (const ref of refs) {
    plans.push({ ref, targets: await planRemoval(root, ref.projectId, ref.id) });
    if (await isRecentlyActive(root, ref.projectId, ref.id)) active++;
  }
  const all = plans.flatMap((plan) => plan.targets);
  const { response, checkboxChecked } = await showMessageBox({
    type: 'warning',
    buttons: [t('Huỷ', 'Cancel'), t('Chuyển vào Thùng rác', 'Move to Trash')],
    defaultId: 0,
    cancelId: 0,
    message:
      refs.length > 1
        ? t(`Xoá ${refs.length} conversation?`, `Delete ${refs.length} conversations?`)
        : `${t('Xoá', 'Delete')} “${refs[0].title}”?`,
    detail: confirmDetail(
      all,
      active,
      refs.map((ref) => ref.title)
    ),
    ...(all.some(isExtra) && {
      checkboxLabel: t(
        'Xoá cả dữ liệu phụ (không rewind code được nữa)',
        'Also delete extra data (you can no longer rewind code)'
      ),
      checkboxChecked: true,
    }),
  });
  if (response !== 1) return false;

  const outcomes: TOutcome[] = [];
  for (const { ref, targets } of plans) {
    const chosen = targets.filter((target) => checkboxChecked || !isExtra(target));
    outcomes.push({ ref, ...(await removeTargets(root, chosen, trash)) });
  }
  const [first] = outcomes;
  await showMessageBox(
    outcomes.length > 1 ? summaryBox(outcomes) : resultBox(first.moved, first.left, first.error)
  );
  return outcomes.some((o) => o.moved.length > 0);
}
