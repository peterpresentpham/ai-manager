import { contextBridge, ipcRenderer } from 'electron';
import type { TApi } from '../shared/types';

const api: TApi = {
  setLanguage: (language) => ipcRenderer.invoke('language:set', language),
  listProfiles: () => ipcRenderer.invoke('profiles:list'),
  addProfile: () => ipcRenderer.invoke('profiles:add'),
  removeProfile: (id) => ipcRenderer.invoke('profiles:remove', id),
  listConversations: () => ipcRenderer.invoke('conversations:list'),
  readConfig: (profileId) => ipcRenderer.invoke('config:read', profileId),
  allowHomeState: () => ipcRenderer.invoke('config:allow-home-state'),
  allowLinks: (profileId) => ipcRenderer.invoke('config:allow-links', profileId),
  readMessages: (profileId, projectId, conversationId, before) =>
    ipcRenderer.invoke('conversations:read', profileId, projectId, conversationId, before),
  renameConversation: (profileId, projectId, conversationId, title) =>
    ipcRenderer.invoke('conversations:rename', profileId, projectId, conversationId, title),
  deleteConversations: (profileId, refs) =>
    ipcRenderer.invoke('conversations:delete', profileId, refs),
  exportConversations: (profileId, refs) =>
    ipcRenderer.invoke('conversations:export', profileId, refs),
  copyConversation: (profileId, ref) => ipcRenderer.invoke('conversations:copy', profileId, ref),
  extendConversations: (profileId, refs) =>
    ipcRenderer.invoke('conversations:extend', profileId, refs),
};

contextBridge.exposeInMainWorld('api', api);
