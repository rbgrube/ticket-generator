const { app, BrowserWindow, shell, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');

// ── Window ────────────────────────────────────────────────────────────────────
function createWindow() {
  const win = new BrowserWindow({
    width: 1300,
    height: 880,
    minWidth: 860,
    minHeight: 600,
    title: 'Ticket Barcode Generator',
    backgroundColor: '#0e0e10',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,        // stops Node globals (module/require/exports) leaking
      webSecurity: true,    // into renderer — UMD libs then correctly set window.*
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    show: false,
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ── App menu ──────────────────────────────────────────────────────────────────
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Generate Sheets',
          accelerator: 'CmdOrCtrl+G',
          click: (_, win) => win && win.webContents.send('menu-generate'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' }, { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' }, { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Toggle Developer Tools',
          accelerator: isMac ? 'Cmd+Option+I' : 'Ctrl+Shift+I',
          click: (_, win) => win && win.webContents.toggleDevTools(),
        },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        ...(isMac ? [{ role: 'zoom' }, { type: 'separator' }, { role: 'front' }]
                  : [{ role: 'close' }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ── IPC: save PNG ─────────────────────────────────────────────────────────────
ipcMain.handle('save-png', async (event, { dataUrl, defaultName }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    title: 'Save Ticket Sheet',
    defaultPath: defaultName || 'tickets.png',
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  });
  if (canceled || !filePath) return { saved: false };
  try {
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
    return { saved: true, filePath };
  } catch (err) {
    return { saved: false, error: err.message };
  }
});

// ── IPC: save PDF ──────────────────────────────────────────────────────────────────────────────────
// Builds the PDF entirely in the main process from JPEG data URLs.
// No jsPDF dependency — pure Node Buffer + raw PDF 1.4 spec.
ipcMain.handle('save-pdf', async (event, { payload, defaultName }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    title: 'Save PDF',
    defaultPath: defaultName || 'tickets.pdf',
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { saved: false };

  try {
    const { jpegs, pageWidthIn, pageHeightIn, canvasW, canvasH } = payload;
    const ptW = Math.round(pageWidthIn  * 72);
    const ptH = Math.round(pageHeightIn * 72);
    const n   = jpegs.length;

    // Decode all JPEG data URLs to Buffers
    const jpegBufs = jpegs.map(dataUrl => {
      const b64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
      return Buffer.from(b64, 'base64');
    });

    // --- Build raw PDF ---
    const parts   = [];
    const offsets = {}; // objNum -> byte offset
    let pos = 0;

    const push = str => {
      const b = Buffer.from(str, 'binary');
      parts.push(b);
      pos += b.length;
    };
    const pushBuf = buf => {
      parts.push(buf);
      pos += buf.length;
    };

    // Object numbers:
    //   1         = catalog
    //   2         = pages
    //   3..n+2    = page objects
    //   n+3..2n+2 = content stream objects
    //   2n+3..3n+2= image XObjects
    const catN   = 1;
    const pagesN = 2;
    const pageN  = i => 3 + i;
    const contN  = i => 3 + n + i;
    const imgN   = i => 3 + 2*n + i;
    const totalN = 3 + 3*n;

    push('%PDF-1.4\n');
    push('%\xE2\xE3\xCF\xD3\n');

    // Image XObjects
    for (let i = 0; i < n; i++) {
      offsets[imgN(i)] = pos;
      const jpg = jpegBufs[i];
      push(`${imgN(i)} 0 obj\n`);
      push(`<< /Type /XObject /Subtype /Image /Width ${canvasW} /Height ${canvasH}`);
      push(` /ColorSpace /DeviceRGB /BitsPerComponent 8`);
      push(` /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
      pushBuf(jpg);
      push('\nendstream\nendobj\n');
    }

    // Content streams — one per page, draws the image to fill the page
    for (let i = 0; i < n; i++) {
      offsets[contN(i)] = pos;
      const stream = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`;
      const sb = Buffer.from(stream);
      push(`${contN(i)} 0 obj\n<< /Length ${sb.length} >>\nstream\n`);
      pushBuf(sb);
      push('\nendstream\nendobj\n');
    }

    // Page objects
    for (let i = 0; i < n; i++) {
      offsets[pageN(i)] = pos;
      push(`${pageN(i)} 0 obj\n`);
      push(`<< /Type /Page /Parent ${pagesN} 0 R`);
      push(` /MediaBox [0 0 ${ptW} ${ptH}]`);
      push(` /Contents ${contN(i)} 0 R`);
      push(` /Resources << /XObject << /Im0 ${imgN(i)} 0 R >> >> >>\n`);
      push('endobj\n');
    }

    // Pages dictionary
    offsets[pagesN] = pos;
    const kids = Array.from({length:n}, (_,i) => `${pageN(i)} 0 R`).join(' ');
    push(`${pagesN} 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);

    // Catalog
    offsets[catN] = pos;
    push(`${catN} 0 obj\n<< /Type /Catalog /Pages ${pagesN} 0 R >>\nendobj\n`);

    // Cross-reference table
    const xrefPos = pos;
    push(`xref\n0 ${totalN}\n`);
    push('0000000000 65535 f \n');
    for (let i = 1; i < totalN; i++) {
      push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    push(`trailer\n<< /Size ${totalN} /Root ${catN} 0 R >>\n`);
    push(`startxref\n${xrefPos}\n%%EOF\n`);

    const pdfBuf = Buffer.concat(parts);
    fs.writeFileSync(filePath, pdfBuf);
    return { saved: true, filePath };
  } catch (err) {
    console.error('save-pdf error:', err);
    return { saved: false, error: err.message };
  }
});


// ── IPC: save/open text file (.ticketproj) ─────────────────────────────────────────
ipcMain.handle('save-text-file', async (event, { text, defaultName }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    title: 'Save Project',
    defaultPath: defaultName || 'project.ticketproj',
    filters: [
      { name: 'Ticket Project', extensions: ['ticketproj'] },
      { name: 'JSON', extensions: ['json'] },
    ],
  });
  if (canceled || !filePath) return { saved: false };
  try {
    fs.writeFileSync(filePath, text, 'utf8');
    return { saved: true, filePath };
  } catch (err) { return { saved: false, error: err.message }; }
});

ipcMain.handle('open-text-file', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { filePaths, canceled } = await dialog.showOpenDialog(win, {
    title: 'Open Project',
    filters: [
      { name: 'Ticket Project', extensions: ['ticketproj'] },
      { name: 'JSON', extensions: ['json'] },
    ],
    properties: ['openFile'],
  });
  if (canceled || !filePaths.length) return { content: null };
  try {
    return { content: fs.readFileSync(filePaths[0], 'utf8'), filePath: filePaths[0] };
  } catch (err) { return { content: null, error: err.message }; }
});

// ── IPC: misc ─────────────────────────────────────────────────────────────────
ipcMain.handle('get-version', () => app.getVersion());

ipcMain.handle('show-item-in-folder', (_, filePath) => {
  shell.showItemInFolder(filePath);
});

// ── Lifecycle ─────────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
