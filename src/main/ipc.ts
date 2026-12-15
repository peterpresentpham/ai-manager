import { setLanguage, t } from '../shared/i18n';
import {
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
  type IpcMainInvokeEvent,
} from 'electron';
import { readConfig } from './adapters/claude/config';
import { readExtensions } from './adapters/claude/extensions';
import { extendConversation } from './adapters/claude/extend';
import { allMessages, readMessages } from './adapters/claude/messages';
import { renameConversation } from './adapters/claude/rename';
import { listConversations } from './adapters/claude/scan';
import * as codex from './adapters/codex';
import { saveCache } from './adapters/summaryCache';
import { deleteConversations } from './deleteConversation';
import { exportConversations, toMarkdown } from './exportConversations';
import type { ProfileStore } from './profiles/store';
import { shortList, toRefs } from './refs';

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
    const config = await readConfig(dir, await profiles.stateFile(dir));
    return { ...config, ...(await readExtensions(dir, profiles.linkedFiles(dir))) };
  });

  // the UI only names the profile: main finds the links itself and shows them for confirmation
  handle('config:allow-links', async (win, profileId) => {
    const root = rootOf(profileId);
    const { agents, skills } = await readExtensions(root, profiles.linkedFiles(root));
    const files = [...agents, ...skills].filter((e) => e.body === null).map((e) => e.path);
    if (!files.length) return;
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: [t('Huỷ', 'Cancel'), t('Cho phép đọc', 'Allow reading')],
      defaultId: 0,
      cancelId: 0,
      message: t(
        `Cho phép đọc ${files.length} file nằm ngoài thư mục này?`,
        `Allow reading ${files.length} file(s) outside this folder?`
      ),
      detail: files.join('\n'),
    });
    if (response === 1) await profiles.allowLinks(root, files);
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
  handle('conversations:read', (_win, profileId, projectId, conversationId, before) => {
    const { kind, dir } = profileOf(profileId);
    const read = kind === 'codex' ? codex.readMessages : readMessages;
    return read(dir, projectId, conversationId, before);
  });

  handle('conversations:rename', (_win, profileId, projectId, conversationId, title) =>
    renameConversation(rootOf(profileId), projectId, conversationId, title)
  );

  // confirmation lives in main so the UI cannot skip it
  handle('conversations:delete', (win, profileId, refs) =>
    deleteConversations(rootOf(profileId), toRefs(refs), {
      showMessageBox: (options) => dialog.showMessageBox(win, options),
      trash: (target) => shell.trashItem(target),
    })
  );

  // only reads the profile, so Codex works too
  handle('conversations:export', async (win, profileId, value) => {
    const { kind, dir } = profileOf(profileId);
    const refs = toRefs(value);
    const picked = await dialog.showOpenDialog(win, {
      title: t('Chọn thư mục để lưu file Markdown', 'Choose where to save the Markdown files'),
      buttonLabel: t('Xuất vào đây', 'Export here'),
      properties: ['openDirectory', 'createDirectory'],
    });
    const target = picked.filePaths[0];
    if (picked.canceled || !target) return false;
    const read = kind === 'codex' ? codex.allMessages : allMessages;
    const report = await exportConversations(target, refs, (ref) =>
      read(dir, ref.projectId, ref.id)
    );
    const { response } = await dialog.showMessageBox(win, {
      ...report,
      buttons: ['OK', t('Mở thư mục', 'Open folder')],
      defaultId: 0,
      cancelId: 0,
    });
    if (response === 1) await shell.openPath(target);
    return true;
  });

  // main writes the clipboard, so the whole conversation never has to be sent to the UI
  handle('conversations:copy', async (_win, profileId, value) => {
    const { kind, dir } = profileOf(profileId);
    const [ref] = toRefs([value]);
    const read = kind === 'codex' ? codex.allMessages : allMessages;
    await clipboard.writeText(await toMarkdown(ref.title, read(dir, ref.projectId, ref.id)));
  });

  handle('conversations:extend', async (win, profileId, value) => {
    const root = rootOf(profileId);
    const refs = toRefs(value);
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      buttons: [t('Huỷ', 'Cancel'), t('Gia hạn', 'Extend')],
      defaultId: 0,
      cancelId: 0,
      message: t(`Gia hạn ${refs.length} conversation?`, `Extend ${refs.length} conversation(s)?`),
      detail: `${shortList(refs.map((ref) => ref.title))}\n\n${t(
        'Ngày sửa cuối được đặt thành bây giờ, nên Claude Code đếm lại hạn xoá từ đầu. Nội dung không đổi. Ngày sửa cũ không lấy lại được.',
        'The last modified date becomes now, so Claude Code restarts the countdown. Content is unchanged. The old date cannot be brought back.'
      )}`,
    });
    if (response !== 1) return false;
    for (const ref of refs) await extendConversation(root, ref.projectId, ref.id);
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
