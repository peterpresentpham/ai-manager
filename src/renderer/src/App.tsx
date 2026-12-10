import { FolderPlus, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { TApi, TConversation, TProfile } from '../../shared/types';
import { Config } from './components/Config';
import { ConversationList } from './components/ConversationList';
import { RemoveProfileDialog } from './components/RemoveProfileDialog';
import { RenameDialog } from './components/RenameDialog';
import { Sidebar, type TSection } from './components/Sidebar';
import { Button } from './components/ui/button';
import { Viewer } from './components/Viewer';
import { useConfig } from './lib/useConfig';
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
  const [section, setSection] = useState<TSection>('conversations');
  const [chosenProfile, setChosenProfile] = useState('');
  const [chosenProject, setChosenProject] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [renaming, setRenaming] = useState<TConversation | null>(null);
  const [removing, setRemoving] = useState<TProfile | null>(null);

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

  // thư mục vừa thêm được chọn luôn
  function addProfile() {
    void changeProfiles(async () => {
      const next = await window.api.addProfile();
      const added = next.find((p) => !profiles?.some((old) => old.id === p.id));
      if (added) setChosenProfile(added.id);
      return next;
    });
  }

  const profile = profiles?.find((p) => p.id === chosenProfile) ?? profiles?.[0];
  // Codex chỉ xem conversation: không đọc cấu hình, không đổi tên, không xoá
  const readOnly = profile?.kind === 'codex';
  const {
    config,
    error: configError,
    reload: reloadConfig,
  } = useConfig(profile && !readOnly ? profile.id : '');

  async function remove(c: TConversation) {
    try {
      setError('');
      if (await window.api.deleteConversation(c.profileId, c.projectId, c.id, c.title))
        await reload();
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (!profiles)
    return (
      <div className="drag h-screen">
        {error && <p className="p-12 text-destructive">{error}</p>}
      </div>
    );

  // profile là undefined khi chưa cho phép thư mục nào
  if (!profile) {
    return (
      <div className="drag flex h-screen flex-col items-center justify-center gap-3 text-center">
        <FolderPlus className="size-10 text-muted-foreground" />
        <h1 className="text-base font-semibold">Chưa cho phép thư mục nào</h1>
        <p className="max-w-sm text-muted-foreground">
          App chỉ đọc những thư mục bạn tự chọn. Trong hộp thoại, nhấn Cmd+Shift+G để gõ đường dẫn,
          ví dụ ~/.claude (Claude Code) hoặc ~/.codex (Codex).
        </p>
        <Button onClick={addProfile}>Thêm thư mục</Button>
        {error && <p className="text-destructive">{error}</p>}
      </div>
    );
  }

  // chỉ hiện dữ liệu của tài khoản đang chọn
  const own = conversations.filter((c) => c.profileId === profile.id);
  const projects = [...new Set(own.map((c) => c.project))].sort((a, b) =>
    projectName(a).localeCompare(projectName(b))
  );
  // dự án đang chọn không còn conversation nào thì hiện tất cả
  const project = projects.includes(chosenProject) ? chosenProject : '';
  const shown = own.filter((c) => !project || c.project === project);
  const selected = own.find((c) => keyOf(c) === selectedKey);
  const current: TSection = readOnly ? 'conversations' : section;

  return (
    <div
      className={
        current === 'conversations'
          ? 'grid h-screen grid-cols-[220px_300px_minmax(0,1fr)] grid-rows-1'
          : 'grid h-screen grid-cols-[220px_minmax(0,1fr)] grid-rows-1'
      }
    >
      <Sidebar
        profiles={profiles}
        profile={profile}
        section={current}
        counts={{
          conversations: loading ? undefined : own.length,
          settings: config?.settings.length,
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

      {current !== 'conversations' ? (
        <Config
          section={current}
          profile={profile}
          config={config}
          error={configError}
          onReload={reloadConfig}
          onAllowHomeState={() =>
            void window.api.allowHomeState().then(reloadConfig, (e) => setError(errorText(e)))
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
            onDelete={(c) => void remove(c)}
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
              onDelete={() => void remove(selected)}
            />
          ) : (
            <div className="drag flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <MessageSquare className="size-8" />
              Chọn một conversation để xem
            </div>
          )}
        </>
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
            Đóng
          </Button>
        </div>
      )}
    </div>
  );
}
