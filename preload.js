const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('get-version'),

  // Save a PNG via native save dialog
  // dataUrl: full data:image/png;base64,... string
  // defaultName: suggested filename
  savePng: (dataUrl, defaultName) =>
    ipcRenderer.invoke('save-png', { dataUrl, defaultName }),

  // Save a PDF built in the main process from JPEG data URLs.
  // payload: { jpegs, pageWidthIn, pageHeightIn, canvasW, canvasH }
  savePdf: (payload, defaultName) =>
    ipcRenderer.invoke('save-pdf', { payload, defaultName }),

  // Reveal a saved file in Finder / Explorer
  showInFolder: (filePath) =>
    ipcRenderer.invoke('show-item-in-folder', filePath),

  // Listen for menu events (e.g. File > Generate Sheets)
  onMenuGenerate: (cb) => ipcRenderer.on('menu-generate', cb),
});
