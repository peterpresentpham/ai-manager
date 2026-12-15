/** A config folder the user has allowed the app to read. */
export type TProfile = {
  id: string;
  name: string;
  dir: string;
  /** The tool that created this folder. Codex is read-only: no rename or delete. */
  kind: 'claude' | 'codex';
};

export type TConversation = {
  id: string;
  profileId: string;
  /** Folder name inside `projects/`. */
  projectId: string;
  /** The real project path. */
  project: string;
  title: string;
  bytes: number;
  createdAt: number;
  /** Last time the file was written. */
  updatedAt: number;
  /** When the tool may delete it on its own. `null` when it never does or this is unknown. */
  expiresAt: number | null;
};

export type TMessage = {
  role: 'user' | 'assistant' | 'tool';
  /** Text content, or the tool name when `role` is `tool`. */
  text: string;
};

export type TMessagePage = {
  messages: TMessage[];
  /** Pass it to load the older page, `null` when this one reaches the start. */
  nextBefore: number | null;
};

/**
 * Value of one entry in a settings file, secrets masked. A `{ name, value }` array is a nested
 * object.
 */
export type TSettingValue =
  string | number | boolean | string[] | { name: string; value: string }[];

/** An agent or a skill. */
export type TExtension = {
  name: string;
  description: string;
  /** Where it comes from: installed by the user, claude.ai or a plugin. */
  source: string;
  /** Real location of the file. */
  path: string;
  /** Markdown content. `null` when it links outside the profile and has not been allowed. */
  body: string | null;
};

export type TConfig = {
  agents: TExtension[];
  skills: TExtension[];
  /** Full content of each settings file as JSON, secrets masked. */
  settingsFiles: { file: string; json: string }[];
  /**
   * Entries of the settings files, except hooks, plugins and permission rules, which have their own
   * lists.
   */
  settings: { file: string; key: string; value: TSettingValue }[];
  hooks: { file: string; event: string; matcher: string; command: string }[];
  /**
   * `trusted` and `untrusted` are trust levels Codex assigns to a project; `rule` is the project
   * path.
   */
  permissions: {
    file: string;
    kind: 'allow' | 'ask' | 'deny' | 'trusted' | 'untrusted';
    rule: string;
  }[];
  plugins: { file: string; name: string; enabled: boolean }[];
  mcp: { scope: string; name: string; target: string; secretKeys: string[] }[];
  problems: string[];
  /**
   * The default profile keeps MCP in `~/.claude.json`, outside the profile folder, and it is not
   * allowed yet.
   */
  needsHomeState: boolean;
};

/** Points at one conversation of a profile. The title is only shown in dialogs and file names. */
export type TRef = { projectId: string; id: string; title: string };

/** What the UI can call. The UI only sends ids, never paths. */
export type TApi = {
  /** Language for dialogs and error messages from main. */
  setLanguage(language: 'vi' | 'en'): Promise<void>;
  listProfiles(): Promise<TProfile[]>;
  /** Opens the folder picker. Returns the new list. */
  addProfile(): Promise<TProfile[]>;
  removeProfile(id: string): Promise<TProfile[]>;
  listConversations(): Promise<TConversation[]>;
  readConfig(profileId: string): Promise<TConfig>;
  /** Asks the user whether `~/.claude.json` may be read. */
  allowHomeState(): Promise<void>;
  /** Asks the user whether the files linked from agents and skills may be read. */
  allowLinks(profileId: string): Promise<void>;
  readMessages(
    profileId: string,
    projectId: string,
    conversationId: string,
    before: number | null
  ): Promise<TMessagePage>;
  renameConversation(
    profileId: string,
    projectId: string,
    conversationId: string,
    title: string
  ): Promise<void>;
  /** Asks for confirmation then moves to the Trash. Returns `false` if nothing was deleted. */
  deleteConversations(profileId: string, refs: TRef[]): Promise<boolean>;
  /** Asks for a folder, then writes one Markdown file per conversation into it. */
  exportConversations(profileId: string, refs: TRef[]): Promise<boolean>;
  /** Puts the whole conversation on the clipboard as Markdown. */
  copyConversation(profileId: string, ref: TRef): Promise<void>;
  /** Asks, then restarts the auto-delete countdown. Returns `false` if nothing changed. */
  extendConversations(profileId: string, refs: TRef[]): Promise<boolean>;
};
