import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { readConfig } from './adapters/claude/config';
import { readMessages } from './adapters/claude/messages';
import { isRecentlyActive, removeConversation } from './adapters/claude/remove';
import { renameConversation } from './adapters/claude/rename';
import { listConversations } from './adapters/claude/scan';
import * as codex from './adapters/codex';
import type { ProfileStore } from './profiles/store';

/** Chỉ trả lời trang chính của cửa sổ app, không trả lời frame con. */
function handle(channel: string, fn: (win: BrowserWindow, ...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || event.senderFrame !== event.sender.mainFrame)
      throw new Error('Nguồn gọi không hợp lệ');
    return fn(win, ...args);
  });
}

export function registerIpc(profiles: ProfileStore): void {
  const profileOf = (profileId: unknown) => {
    const profile = profiles.list().find((p) => p.id === profileId);
    if (!profile) throw new Error('Thư mục này không còn được cho phép');
    return profile;
  };

  /** Thư mục của một profile Claude Code. Đọc cấu hình, đổi tên và xoá chỉ làm với loại này. */
  const rootOf = (profileId: unknown): string => {
    const profile = profileOf(profileId);
    if (profile.kind !== 'claude') throw new Error('Tài khoản Codex hiện chỉ xem được');
    return profile.dir;
  };

  handle('profiles:list', () => profiles.list());

  handle('config:read', async (_win, profileId) => {
    const root = rootOf(profileId);
    return readConfig(root, await profiles.stateFile(root));
  });

  handle('config:allow-home-state', async (win) => {
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Huỷ', 'Cho phép đọc'],
      defaultId: 0,
      cancelId: 0,
      message: 'Cho phép đọc file ~/.claude.json?',
      detail:
        'File này nằm ngoài thư mục ~/.claude. App chỉ lấy phần cấu hình MCP và che các giá trị bí mật.',
    });
    if (response === 1) await profiles.allowHomeState();
  });
  handle('conversations:list', async () => {
    const all = profiles.list();
    const found = await listConversations(all.filter((p) => p.kind === 'claude'));
    for (const profile of all.filter((p) => p.kind === 'codex'))
      found.push(...(await codex.listConversations(profile)));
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

  // xác nhận nằm ở main, giao diện không bỏ qua được
  handle('conversations:delete', async (win, profileId, projectId, conversationId, title) => {
    const root = rootOf(profileId);
    const active = await isRecentlyActive(root, projectId, conversationId);
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: ['Huỷ', 'Chuyển vào Thùng rác'],
      defaultId: 0,
      cancelId: 0,
      message: `Xoá “${String(title).slice(0, 160)}”?`,
      detail: active
        ? 'Conversation này vừa được ghi trong 5 phút qua, có thể đang mở trong Claude Code. Hãy đóng nó trước.'
        : 'Bạn có thể khôi phục từ Thùng rác.',
    });
    if (response !== 1) return false;
    await removeConversation(root, projectId, conversationId, (target) => shell.trashItem(target));
    return true;
  });

  handle('profiles:add', async (win) => {
    const picked = await dialog.showOpenDialog(win, {
      title: 'Chọn thư mục config được phép đọc',
      buttonLabel: 'Cho phép',
      properties: ['openDirectory', 'showHiddenFiles'],
    });
    const dir = picked.filePaths[0];
    return picked.canceled || !dir ? profiles.list() : profiles.add(dir);
  });

  handle('profiles:remove', (_win, id) => {
    if (typeof id !== 'string') throw new Error('Id không hợp lệ');
    return profiles.remove(id);
  });
}
