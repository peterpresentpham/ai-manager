import { t } from '../../shared/i18n';
import { FolderPlus, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { TApi, TConversation, TProfile } from '../../shared/types';
import { AppSettings } from './components/AppSettings';
import { ColumnResizer } from './components/ColumnResizer';
import { Config } from './components/Config';
import { LanguageSwitch } from './components/LanguageSwitch';
import { ConversationList } from './components/ConversationList';
import { RemoveProfileDialog } from './components/RemoveProfileDialog';
import { RenameDialog } from './components/RenameDialog';
import { SECTIONS_OF, Sidebar, type TPage } from './components/Sidebar';
import { Button } from './components/ui/button';
import { Viewer } from './components/Viewer';
import { useColumnWidth } from './lib/useColumnWidth';
import { useConfig } from './lib/useConfig';
import { useStoredState } from './lib/useStoredState';
import { errorText, keyOf, projectName } from './lib/utils';

declare global {
  interface Window {
    api: TApi;
  }
}

export function App() {
  const [profiles, setProfiles] = useState<TProfile[] | null>(null);
  const [conversations, setConversations] = useState<TConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // the current view is kept for the next launch
  const [section, setSection] = useStoredState<TPage>('section', 'conversations');
  const [chosenProfile, setChosenProfile] = useStoredState<string>('profile', '');
  const [chosenProject, setChosenProject] = useStoredState<string>('project', '');
  const [selectedKey, setSelectedKey] = useStoredState<string>('conversation', '');
  const [renaming, setRenaming] = useState<TConversation | null>(null);
  const [removing, setRemoving] = useState<TProfile | null>(null);
  const sidebar = useColumnWidth('sidebarWidth', 220, 180, 360);
  const list = useColumnWidth('listWidth', 300, 240, 520);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setConversations(await window.api.listConversations());
    } catch (e) {
      setError(errorText(e));
    }
    setLoading(false);
  }, []);

  async function changeProfiles(action: () => Promise<TProfile[]>) {
    try {
      setError('');
      setProfiles(await action());
      await reload();
    } catch (e) {
      setError(errorText(e));
    }
  }

  useEffect(() => {
    window.api.listProfiles().then(
      (list) => {
        setProfiles(list);
        void reload();
      },
      (e) => setError(errorText(e))
    );
  }, [reload]);

  // a newly added folder gets selected
  function addProfile() {
    void changeProfiles(async () => {
      const next = await window.api.addProfile();
      const added = next.find((p) => !profiles?.some((old) => old.id === p.id));
      if (added) setChosenProfile(added.id);
      return next;
    });
  }

  const profile = profiles?.find((p) => p.id === chosenProfile) ?? profiles?.[0];
  // Codex is read-only in this app: no rename, no delete
  const readOnly = profile?.kind === 'codex';
  const { config, error: configError, reload: reloadConfig } = useConfig(profile?.id ?? '');

  /** Runs an action on conversations of the selected account, then reloads if files changed. */
  async function act(
    action: 'deleteConversations' | 'exportConversations' | 'extendConversations',
    list: TConversation[]
  ): Promise<boolean> {
    try {
      setError('');
      const refs = list.map(({ projectId, id, title }) => ({ projectId, id, title }));
      const done = await window.api[action](list[0].profileId, refs);
      if (done && action !== 'exportConversations') await reload();
      return done;
    } catch (e) {
      setError(errorText(e));
      // some files may have changed before the error
      await reload();
      return false;
    }
  }

  if (!profiles)
    return (
      <div className="drag h-screen">
        {error && <p className="p-12 text-destructive">{error}</p>}
      </div>
    );

  // profile is undefined when no folder has been allowed yet
  if (!profile) {
    return (
      <div className="drag flex h-screen flex-col items-center justify-center gap-3 text-center">
        <FolderPlus className="size-10 text-muted-foreground" />
        <h1 className="text-base font-semibold">
          {t('Chưa cho phép thư mục nào', 'No folder allowed yet')}
        </h1>
        <p className="max-w-sm text-muted-foreground">
          {t(
            'App chỉ đọc những thư mục bạn tự chọn. Trong hộp thoại, nhấn Cmd+Shift+G để gõ đường dẫn, ví dụ ~/.claude (Claude Code) hoặc ~/.codex (Codex).',
            'The app only reads folders you choose. In the dialog, press Cmd+Shift+G to type a path, for example ~/.claude (Claude Code) or ~/.codex (Codex).'
          )}
        </p>
        <Button onClick={addProfile}>{t('Thêm thư mục', 'Add folder')}</Button>
        <div className="w-52">
          <LanguageSwitch />
        </div>
        {error && <p className="text-destructive">{error}</p>}
      </div>
    );
  }

  // only show data of the selected account
  const own = conversations.filter((c) => c.profileId === profile.id);
  const projects = [...new Set(own.map((c) => c.project))].sort((a, b) =>
    projectName(a).localeCompare(projectName(b))
  );
  // if the selected project has no conversations left, show all
  const project = projects.includes(chosenProject) ? chosenProject : '';
  const shown = own.filter((c) => !project || c.project === project);
  const selected = own.find((c) => keyOf(c) === selectedKey);
  // if the open section does not exist for this tool, go back to the conversation list
  const current: TPage =
    section === 'app' || SECTIONS_OF[profile.kind].includes(section) ? section : 'conversations';

  // in a narrow window the first two columns shrink to their minimum so the last one has room
  const column = ({ min, width }: { min: number; width: number }) => `minmax(${min}px, ${width}px)`;
  const columns =
    current === 'conversations'
      ? `${column(sidebar)} ${column(list)} minmax(400px, 1fr)`
      : `${column(sidebar)} minmax(400px, 1fr)`;

  return (
    <div className="relative grid h-screen grid-rows-1" style={{ gridTemplateColumns: columns }}>
      <Sidebar
        profiles={profiles}
        profile={profile}
        section={current}
        counts={{
          conversations: loading ? undefined : own.length,
          settings: config?.settings.length,
          agents: config?.agents.length,
          skills: config?.skills.length,
          hooks: config?.hooks.length,
          mcp: config?.needsHomeState ? undefined : config?.mcp.length,
          plugins: config?.plugins.length,
          permissions: config?.permissions.length,
        }}
        onProfile={(id) => {
          setChosenProfile(id);
          setChosenProject('');
        }}
        onSection={setSection}
        onAdd={addProfile}
        onRemove={setRemoving}
      />

      {current === 'app' ? (
        <AppSettings />
      ) : current !== 'conversations' ? (
        <Config
          section={current}
          profile={profile}
          config={config}
          error={configError}
          onReload={reloadConfig}
          onAllowHomeState={() =>
            void window.api.allowHomeState().then(reloadConfig, (e) => setError(errorText(e)))
          }
          onAllowLinks={() =>
            void window.api.allowLinks(profile.id).then(reloadConfig, (e) => setError(errorText(e)))
          }
        />
      ) : (
        <>
          <ConversationList
            conversations={shown}
            projects={projects}
            project={project}
            onProject={setChosenProject}
            loading={loading}
            selectedKey={selectedKey}
            filterKey={`${profile.id}/${project}`}
            readOnly={readOnly}
            onSelect={(c) => setSelectedKey(keyOf(c))}
            onRename={setRenaming}
            onDelete={(list) => act('deleteConversations', list)}
            onExport={(list) => act('exportConversations', list)}
            onExtend={(list) => act('extendConversations', list)}
            onReload={() => {
              setError('');
              void reload();
            }}
          />
          {selected ? (
            <Viewer
              key={selectedKey}
              conversation={selected}
              readOnly={readOnly}
              onRename={() => setRenaming(selected)}
              onDelete={() => void act('deleteConversations', [selected])}
              onExport={() => void act('exportConversations', [selected])}
            />
          ) : (
            <div className="drag flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <MessageSquare className="size-8" />
              {t('Chọn một conversation để xem', 'Select a conversation to view')}
            </div>
          )}
        </>
      )}

      <ColumnResizer index={0} label={t('Độ rộng thanh bên', 'Sidebar width')} column={sidebar} />
      {current === 'conversations' && (
        <ColumnResizer
          index={1}
          label={t('Độ rộng danh sách conversation', 'Conversation list width')}
          column={list}
        />
      )}

      {renaming && (
        <RenameDialog
          conversation={renaming}
          onClose={() => setRenaming(null)}
          onRenamed={() => void reload()}
        />
      )}
      {removing && (
        <RemoveProfileDialog
          profile={removing}
          onClose={() => setRemoving(null)}
          onConfirm={() => void changeProfiles(() => window.api.removeProfile(removing.id))}
        />
      )}
      {error && (
        <div
          role="alert"
          className="fixed right-4 bottom-4 max-w-sm rounded-lg border bg-background p-3 shadow-lg"
        >
          <p className="text-destructive">{error}</p>
          <Button variant="outline" className="mt-2" onClick={() => setError('')}>
            {t('Đóng', 'Close')}
          </Button>
        </div>
      )}
    </div>
  );
}
