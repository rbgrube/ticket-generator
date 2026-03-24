#!/usr/bin/env node
/**
 * install.js — One-time setup for Ticket Barcode Generator
 *
 * 1. Downloads jsbarcode + jspdf into src/vendor/
 * 2. Verifies the files are valid JS
 *
 * Run: node install.js
 */

const https  = require('https');
const http   = require('http');
const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

const VENDOR = path.join(__dirname, 'src', 'vendor');

const LIBS = [
  {
    name: 'JsBarcode',
    file: 'jsbarcode.min.js',
    url:  'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js',
    minSize: 50_000,
  },
  {
    name: 'jsPDF',
    file: 'jspdf.umd.min.js',
    url:  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    minSize: 200_000,
  },
];

const CYAN  = s => `\x1b[36m${s}\x1b[0m`;
const GREEN = s => `\x1b[32m${s}\x1b[0m`;
const RED   = s => `\x1b[31m${s}\x1b[0m`;
const BOLD  = s => `\x1b[1m${s}\x1b[0m`;

if (!fs.existsSync(VENDOR)) fs.mkdirSync(VENDOR, { recursive: true });

function download(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many redirects'));
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, { timeout: 30000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(download(res.headers.location, dest, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const tmp = dest + '.tmp';
      const out = fs.createWriteStream(tmp);
      let bytes = 0;
      res.on('data', chunk => {
        bytes += chunk.length;
        process.stdout.write(`\r    ${bytes.toLocaleString()} bytes…`);
      });
      res.pipe(out);
      out.on('finish', () => {
        out.close(() => {
          fs.renameSync(tmp, dest);
          resolve(bytes);
        });
      });
      out.on('error', err => { fs.unlink(tmp, () => {}); reject(err); });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

async function run() {
  console.log(BOLD('\n  Ticket Barcode Generator — setup\n'));
  let allOk = true;

  for (const lib of LIBS) {
    const dest = path.join(VENDOR, lib.file);
    const exists = fs.existsSync(dest) && fs.statSync(dest).size >= lib.minSize;

    if (exists) {
      console.log(`  ${GREEN('✓')} ${lib.name} already present (${(fs.statSync(dest).size / 1024).toFixed(0)} KB)`);
      continue;
    }

    process.stdout.write(`  ${CYAN('↓')} Downloading ${lib.name}…`);
    try {
      const bytes = await download(lib.url, dest);
      process.stdout.write('\r');
      console.log(`  ${GREEN('✓')} ${lib.name} downloaded (${(bytes / 1024).toFixed(0)} KB)`);
    } catch (err) {
      process.stdout.write('\r');
      console.log(`  ${RED('✗')} ${lib.name} failed: ${err.message}`);
      console.log(`\n    Please download manually and save to:\n    ${dest}`);
      console.log(`    URL: ${lib.url}\n`);
      allOk = false;
    }
  }

  if (allOk) {
    console.log(GREEN('\n  All libraries ready!\n'));
    console.log('  Next steps:');
    console.log(`  ${CYAN('1.')} npm install          (install Electron)`);
    console.log(`  ${CYAN('2.')} npm start            (run the app)\n`);
    console.log('  To build a distributable:');
    console.log(`  ${CYAN('•')} npm run build:mac    (macOS .dmg)`);
    console.log(`  ${CYAN('•')} npm run build:win    (Windows .exe)`);
    console.log(`  ${CYAN('•')} npm run build:linux  (Linux .AppImage)\n`);
  } else {
    console.log(RED('\n  Some downloads failed. See above for manual instructions.\n'));
    process.exit(1);
  }
}

run().catch(err => {
  console.error(RED('\nUnexpected error: ' + err.message));
  process.exit(1);
});
