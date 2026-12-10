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
  readMessages: (profileId, projectId, conversationId, offset) =>
    ipcRenderer.invoke('conversations:read', profileId, projectId, conversationId, offset),
  renameConversation: (profileId, projectId, conversationId, title) =>
    ipcRenderer.invoke('conversations:rename', profileId, projectId, conversationId, title),
  deleteConversation: (profileId, projectId, conversationId, title) =>
    ipcRenderer.invoke('conversations:delete', profileId, projectId, conversationId, title),
};

contextBridge.exposeInMainWorld('api', api);
