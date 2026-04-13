const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('get-version'),

  // Save a PNG via native save dialog
  savePng: (dataUrl, defaultName) =>
    ipcRenderer.invoke('save-png', { dataUrl, defaultName }),

  // Save a PDF built in the main process from JPEG data
  savePdf: (payload, defaultName) =>
    ipcRenderer.invoke('save-pdf', { payload, defaultName }),

  // Save a .ticketproj project file
  saveTextFile: (text, defaultName) =>
    ipcRenderer.invoke('save-text-file', { text, defaultName }),

  // Open a .ticketproj project file — returns { content, filePath }
  openTextFile: () =>
    ipcRenderer.invoke('open-text-file'),

  // Reveal a saved file in Finder / Explorer
  showInFolder: (filePath) =>
    ipcRenderer.invoke('show-item-in-folder', filePath),

  // Listen for menu events (e.g. File > Generate Sheets)
  onMenuGenerate: (cb) => ipcRenderer.on('menu-generate', cb),
});
