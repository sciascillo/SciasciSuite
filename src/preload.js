'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('suite', {
  getCatalog: (options) => ipcRenderer.invoke('catalog:get', options),
  getMusic: () => ipcRenderer.invoke('music:get'),
  installApp: (appId) => ipcRenderer.invoke('app:install', appId),
  uninstallApp: (appId) => ipcRenderer.invoke('app:uninstall', appId),
  cancelDownload: () => ipcRenderer.invoke('app:cancel-download'),
  openApp: (appId) => ipcRenderer.invoke('app:open', appId),
  openAppFolder: (appId) => ipcRenderer.invoke('app:open-folder', appId),
  openExternal: (url) => ipcRenderer.invoke('external:open', url),
  checkSuiteUpdates: () => ipcRenderer.invoke('suite:check-updates'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  chooseDownloadDir: () => ipcRenderer.invoke('settings:choose-download-dir'),
  screenshotReady: () => ipcRenderer.send('screenshot:ready'),
  onInstallProgress: (callback) => {
    ipcRenderer.on('install:progress', (_event, payload) => callback(payload));
  },
  onSuiteUpdateStatus: (callback) => {
    ipcRenderer.on('suite:update-status', (_event, payload) => callback(payload));
  },
});
