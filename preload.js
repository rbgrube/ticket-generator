const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getVersion: () => ipcRenderer.invoke('get-version'),

  // Save a PNG via native save dialog
  // dataUrl: full data:image/png;base64,... string
  // defaultName: suggested filename
  savePng: (dataUrl, defaultName) =>
    ipcRenderer.invoke('save-png', { dataUrl, defaultName }),

  // Save a PDF via native save dialog
  // dataUrl: full data:application/pdf;base64,... string (from jsPDF output('datauristring'))
  savePdf: (dataUrl, defaultName) =>
    ipcRenderer.invoke('save-pdf', { dataUrl, defaultName }),

  // Reveal a saved file in Finder / Explorer
  showInFolder: (filePath) =>
    ipcRenderer.invoke('show-item-in-folder', filePath),

  // Listen for menu events (e.g. File > Generate Sheets)
  onMenuGenerate: (cb) => ipcRenderer.on('menu-generate', cb),
});
