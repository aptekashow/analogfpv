const { app, BrowserWindow, dialog, session } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const SUPPORTED = new Set([
  '2357:0115', // TP-Link Archer T4U v3
  '2357:012d', // TP-Link Archer T3U
  '2357:0138', // TP-Link Archer T3U Plus
  '0bda:b812'  // RTL8812BU reference ID
]);

let server;
let window;

function isSupported(device) {
  if (!device) return false;
  const id = (Number(device.vendorId) >>> 0).toString(16).padStart(4, '0') + ':' +
    (Number(device.productId) >>> 0).toString(16).padStart(4, '0');
  return SUPPORTED.has(id.toLowerCase());
}

function siteRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'web-site')
    : path.resolve(__dirname, '..', 'build', 'web', 'site');
}

function startLocalServer(root) {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      let pathname;
      try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
      catch { res.writeHead(400).end('Bad request'); return; }

      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const file = path.resolve(root, relative);
      if (!file.startsWith(path.resolve(root) + path.sep) && file !== path.resolve(root, 'index.html')) {
        res.writeHead(403).end('Forbidden');
        return;
      }

      fs.readFile(file, (error, data) => {
        if (error) { res.writeHead(404).end('Not found'); return; }
        const ext = path.extname(file).toLowerCase();
        const types = {
          '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
          '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm',
          '.css': 'text/css; charset=utf-8', '.json': 'application/json',
          '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
          '.ttf': 'font/ttf', '.bmp': 'image/bmp', '.ico': 'image/x-icon'
        };
        res.writeHead(200, {
          'Content-Type': types[ext] || 'application/octet-stream',
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
          'Cache-Control': 'no-store'
        });
        res.end(data);
      });
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${address.port}/`);
    });
  });
}

function configureUsb(ses) {
  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    return permission === 'usb' && requestingOrigin.startsWith('http://127.0.0.1:');
  });
  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    callback(permission === 'usb' && String(details.requestingUrl || '').startsWith('http://127.0.0.1:'));
  });
  ses.setDevicePermissionHandler(({ device }) => isSupported(device));

  ses.on('select-usb-device', (event, details, callback) => {
    event.preventDefault();
    const devices = (details.deviceList || []).filter(isSupported);
    if (!devices.length) { callback(''); return; }
    if (devices.length === 1) { callback(devices[0].deviceId); return; }

    dialog.showMessageBox(window, {
      type: 'question',
      title: 'Выбор FPV-приёмника',
      message: 'Выберите USB-адаптер RTL8812BU',
      buttons: [...devices.map(d => d.name || `USB ${d.vendorId.toString(16)}:${d.productId.toString(16)}`), 'Отмена'],
      cancelId: devices.length,
      noLink: true
    }).then(({ response }) => {
      callback(response < devices.length ? devices[response].deviceId : '');
    }).catch(() => callback(''));
  });
}

async function createWindow() {
  const root = siteRoot();
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    dialog.showErrorBox('AnalogFPV', 'Не найдена встроенная версия приёмника. Переустановите приложение.');
    app.quit();
    return;
  }

  const url = await startLocalServer(root);
  const ses = session.fromPartition('persist:analogfpv');
  configureUsb(ses);

  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#080a0d',
    title: 'AnalogFPV',
    autoHideMenuBar: true,
    webPreferences: {
      session: ses,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  window.on('page-title-updated', event => { event.preventDefault(); window.setTitle('AnalogFPV'); });
  window.on('closed', () => { window = null; });
  await window.loadURL(url);

  if (process.argv.includes('--smoke-test')) {
    const report = await window.webContents.executeJavaScript(`(async () => {
      const buildText = await (await fetch('./build.js')).text();
      const buildId = buildText.match(/BUILD = '([^']+)'/)?.[1];
      const wasmResponse = buildId ? await fetch('./r/' + buildId + '/kepyur.wasm') : null;
      const wasmBytes = wasmResponse?.ok ? await wasmResponse.arrayBuffer() : null;
      return {
        webusb: !!navigator.usb,
        secureContext: isSecureContext,
        crossOriginIsolated,
        sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
        wasmSimd: WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123])),
        jspi: typeof WebAssembly.Suspending === 'function',
        receiverWasmPresent: !!wasmBytes,
        receiverWasmValid: wasmBytes ? WebAssembly.validate(wasmBytes) : false
      };
    })()`);
    console.log('ANALOGFPV_SMOKE ' + JSON.stringify(report));
    const ok = report.webusb && report.secureContext && report.crossOriginIsolated &&
      report.sharedArrayBuffer && report.wasmSimd && report.jspi &&
      report.receiverWasmPresent && report.receiverWasmValid;
    app.exit(ok ? 0 : 2);
  }
}

app.whenReady().then(createWindow).catch(error => {
  dialog.showErrorBox('AnalogFPV', error.stack || String(error));
  app.quit();
});

app.on('window-all-closed', () => {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on('before-quit', () => { if (server) server.close(); });
