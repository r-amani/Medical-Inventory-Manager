const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  searchMedicines: (query) => ipcRenderer.invoke('search-medicines', query),
});
