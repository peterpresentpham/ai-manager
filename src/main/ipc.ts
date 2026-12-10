import { setLanguage, t } from '../shared/i18n';
import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { readConfig } from './adapters/claude/config';
import { readMessages } from './adapters/claude/messages';
import { isRecentlyActive, removeConversation } from './adapters/claude/remove';
import { renameConversation } from './adapters/claude/rename';
import { listConversations } from './adapters/claude/scan';
import * as codex from './adapters/codex';
import { saveCache } from './adapters/summaryCache';
import type { ProfileStore } from './profiles/store';

/** Only answer the main frame of the app window, never subframes. */
function handle(channel: string, fn: (win: BrowserWindow, ...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || event.senderFrame !== event.sender.mainFrame)
      throw new Error(t('Nguồn gọi không hợp lệ', 'Invalid caller'));
    return fn(win, ...args);
  });
}

export function registerIpc(profiles: ProfileStore, cacheFile: string): void {
  const profileOf = (profileId: unknown) => {
    const profile = profiles.list().find((p) => p.id === profileId);
    if (!profile)
      throw new Error(t('Thư mục này không còn được cho phép', 'This folder is no longer allowed'));
    return profile;
  };

  /** Folder of a Claude Code profile. Rename and delete only work on this kind. */
  const rootOf = (profileId: unknown): string => {
    const profile = profileOf(profileId);
    if (profile.kind !== 'claude')
      throw new Error(t('Tài khoản Codex hiện chỉ xem được', 'Codex accounts are read-only'));
    return profile.dir;
  };

  handle('language:set', (_win, value) => setLanguage(value));

  handle('profiles:list', () => profiles.list());

  handle('config:read', async (_win, profileId) => {
    const { kind, dir } = profileOf(profileId);
    if (kind === 'codex') return codex.readConfig(dir);
    return readConfig(dir, await profiles.stateFile(dir));
  });

  handle('config:allow-home-state', async (win) => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: [t('Huỷ', 'Cancel'), t('Cho phép đọc', 'Allow reading')],
      defaultId: 0,
      cancelId: 0,
      message: t('Cho phép đọc file ~/.claude.json?', 'Allow reading ~/.claude.json?'),
      detail: t(
        'File này nằm ngoài thư mục ~/.claude. App chỉ lấy phần cấu hình MCP và che các giá trị bí mật.',
        'This file is outside ~/.claude. The app only takes the MCP config and masks secret values.'
      ),
    });
    if (response === 1) await profiles.allowHomeState();
  });
  handle('conversations:list', async () => {
    const all = profiles.list();
    const found = await listConversations(all.filter((p) => p.kind === 'claude'));
    for (const profile of all.filter((p) => p.kind === 'codex'))
      found.push(...(await codex.listConversations(profile)));
    // if saving fails the files are read again next time; the list still works
    await saveCache(cacheFile).catch((e) => console.error('Không lưu được bộ nhớ đệm', e));
    return found.sort((a, b) => b.updatedAt - a.updatedAt);
  });
  handle('conversations:read', (_win, profileId, projectId, conversationId, offset) => {
    const { kind, dir } = profileOf(profileId);
    const read = kind === 'codex' ? codex.readMessages : readMessages;
    return read(dir, projectId, conversationId, offset);
  });

  handle('conversations:rename', (_win, profileId, projectId, conversationId, title) =>
    renameConversation(rootOf(profileId), projectId, conversationId, title)
  );

  // confirmation lives in main so the UI cannot skip it
  handle('conversations:delete', async (win, profileId, projectId, conversationId, title) => {
    const root = rootOf(profileId);
    const active = await isRecentlyActive(root, projectId, conversationId);
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: [t('Huỷ', 'Cancel'), t('Chuyển vào Thùng rác', 'Move to Trash')],
      defaultId: 0,
      cancelId: 0,
      message: `${t('Xoá', 'Delete')} “${String(title).slice(0, 160)}”?`,
      detail: active
        ? t(
            'Conversation này vừa được ghi trong 5 phút qua, có thể đang mở trong Claude Code. Hãy đóng nó trước.',
            'This conversation was written in the last 5 minutes and may be open in Claude Code. Close it first.'
          )
        : t('Bạn có thể khôi phục từ Thùng rác.', 'You can restore it from the Trash.'),
    });
    if (response !== 1) return false;
    await removeConversation(root, projectId, conversationId, (target) => shell.trashItem(target));
    return true;
  });

  handle('profiles:add', async (win) => {
    const picked = await dialog.showOpenDialog(win, {
      title: t('Chọn thư mục config được phép đọc', 'Choose a config folder to allow'),
      buttonLabel: t('Cho phép', 'Allow'),
      properties: ['openDirectory', 'showHiddenFiles'],
    });
    const dir = picked.filePaths[0];
    return picked.canceled || !dir ? profiles.list() : profiles.add(dir);
  });

  handle('profiles:remove', (_win, id) => {
    if (typeof id !== 'string') throw new Error(t('Id không hợp lệ', 'Invalid id'));
    return profiles.remove(id);
  });
}
