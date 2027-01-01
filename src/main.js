'use strict';

const { app, BrowserWindow, dialog, ipcMain, net, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { appStatus } = require('./version');

const OWNER = 'sciascillo';
const MUSIC_REPO = 'my-music';
const CATALOG = [
  {
    id: 'omnibus',
    name: 'Omnibus',
    repo: 'Omnibus',
    description: "Le tre Omni in un'unica app modulare",
    accent: 'amber',
  },
  {
    id: 'omniai',
    name: 'OmniAi',
    repo: 'OmniAi',
    description: "Più account AI in un'unica finestra",
    accent: 'violet',
  },
  {
    id: 'omnichat',
    name: 'OmniChat',
    repo: 'OmniChat',
    description: 'Telegram e WhatsApp multi-account',
    accent: 'green',
  },
  {
    id: 'omnibook',
    name: 'Omnibook',
    repo: 'Omnibook',
    description: 'Facebook e Messenger multi-account',
    accent: 'blue',
  },
];

let mainWindow = null;
let busyAppId = null;
let downloadAbort = null;

// ---------- persistenza locale (cache + impostazioni) ----------
function userFile(name) {
  return path.join(app.getPath('userData'), name);
}
function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(userFile(name), 'utf8'));
  } catch {
    return fallback;
  }
}
function writeJson(name, value) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(userFile(name), JSON.stringify(value, null, 2));
  } catch (error) {
    console.error('Scrittura', name, 'fallita:', error.message);
  }
}
function getSettings() {
  return { autoCheckUpdates: true, downloadDir: '', ...readJson('settings.json', {}) };
}

// ---------- GitHub API ----------
// fetch di Node in prima battuta; net.fetch (stack Chromium, proxy di
// sistema) come ripiego se la prima via non raggiunge GitHub.
async function httpFetch(url, options) {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (net && net.fetch && !(options && options.signal && options.signal.aborted)) {
      return net.fetch(url, options);
    }
    throw error;
  }
}

async function githubJson(apiPath) {
  let response;
  try {
    response = await httpFetch(`https://api.github.com${apiPath}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `SciasciSuite/${app.getVersion()}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch {
    throw new Error('connessione a GitHub non riuscita (rete non raggiungibile).');
  }
  if (response.status === 403 || response.status === 429) {
    throw new Error('Limite di richieste GitHub raggiunto: riprova tra qualche minuto.');
  }
  if (!response.ok) {
    throw new Error(`GitHub ha risposto ${response.status} per ${apiPath}.`);
  }
  return response.json();
}

async function fetchLatestRelease(repo) {
  const rel = await githubJson(`/repos/${OWNER}/${repo}/releases/latest`);
  const asset = (rel.assets || []).find(
    (a) => /\.exe$/i.test(a.name) && !/\.blockmap$/i.test(a.name)
  );
  return {
    version: String(rel.tag_name || '').replace(/^v/i, ''),
    tag: rel.tag_name || '',
    name: rel.name || rel.tag_name || '',
    notes: rel.body || '',
    publishedAt: rel.published_at || null,
    htmlUrl: rel.html_url || `https://github.com/${OWNER}/${repo}/releases`,
    asset: asset
      ? { name: asset.name, size: asset.size, url: asset.browser_download_url }
      : null,
  };
}

// ---------- rilevamento installazioni Windows ----------
function execFileText(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      resolve(error ? '' : stdout || '');
    });
  });
}

// Analizza l'output di "reg query <chiave> /s" in blocchi chiave/valori.
function parseRegOutput(text) {
  const entries = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^HKEY_/i.test(line.trim())) {
      current = { key: line.trim(), values: {} };
      entries.push(current);
      continue;
    }
    const match = line.match(/^\s{2,}(\S.*?)\s{2,}REG_\w+\s{2,}(.*)$/);
    if (current && match) current.values[match[1].trim()] = match[2].trim();
  }
  return entries;
}

async function readUninstallRegistry() {
  if (process.platform !== 'win32') return [];
  const roots = [
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  ];
  const all = [];
  for (const root of roots) {
    const out = await execFileText('reg', ['query', root, '/s']);
    if (out) all.push(...parseRegOutput(out));
  }
  return all;
}

function exeCandidates(appDef, regEntry) {
  const candidates = [];
  const values = regEntry ? regEntry.values : {};
  if (values.InstallLocation) {
    candidates.push(path.join(values.InstallLocation, `${appDef.name}.exe`));
  }
  if (values.DisplayIcon) {
    const iconPath = values.DisplayIcon.replace(/,\d+$/, '').replace(/^"|"$/g, '');
    if (/\.exe$/i.test(iconPath)) candidates.push(iconPath);
  }
  if (values.UninstallString) {
    const parsed = parseCommandLine(values.UninstallString);
    if (parsed && parsed.file) {
      candidates.push(path.join(path.dirname(parsed.file), `${appDef.name}.exe`));
    }
  }
  if (process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(process.env.LOCALAPPDATA, 'Programs', appDef.name, `${appDef.name}.exe`)
    );
  }
  if (process.env.ProgramFiles) {
    candidates.push(path.join(process.env.ProgramFiles, appDef.name, `${appDef.name}.exe`));
  }
  return candidates;
}

async function detectInstalled() {
  const registry = await readUninstallRegistry();
  const result = {};
  for (const appDef of CATALOG) {
    const entry = registry.find((e) => e.values.DisplayName === appDef.name) || null;
    const exePath =
      process.platform === 'win32'
        ? exeCandidates(appDef, entry).find((p) => {
            try {
              return fs.existsSync(p);
            } catch {
              return false;
            }
          }) || null
        : null;
    const installed = Boolean(entry || exePath);
    result[appDef.id] = {
      installed,
      version: entry ? entry.values.DisplayVersion || null : null,
      exePath,
      installLocation:
        (entry && entry.values.InstallLocation) ||
        (exePath ? path.dirname(exePath) : null),
      uninstallString: entry ? entry.values.UninstallString || null : null,
    };
  }
  return result;
}

async function isAppRunning(appDef) {
  if (process.platform !== 'win32') return false;
  const out = await execFileText('tasklist', [
    '/FI',
    `IMAGENAME eq ${appDef.name}.exe`,
    '/NH',
  ]);
  return out.toLowerCase().includes(`${appDef.name.toLowerCase()}.exe`);
}

// Divide una riga di comando Windows in eseguibile + argomenti (quote-aware).
function parseCommandLine(commandLine) {
  if (!commandLine) return null;
  const tokens = [];
  const regex = /"([^"]*)"|(\S+)/g;
  let match;
  while ((match = regex.exec(commandLine)) !== null) {
    tokens.push(match[1] !== undefined ? match[1] : match[2]);
  }
  if (!tokens.length) return null;
  return { file: tokens[0], args: tokens.slice(1) };
}

// ---------- stato catalogo ----------
async function getCatalogState({ forceRefresh = false } = {}) {
  const cache = readJson('cache.json', {});
  const installedMap = await detectInstalled();
  const apps = [];
  let error = null;
  let fromCache = false;
  let cacheFetchedAt = null;

  for (const appDef of CATALOG) {
    let latest = null;
    try {
      latest = await fetchLatestRelease(appDef.repo);
      cache[appDef.id] = { latest, fetchedAt: Date.now() };
    } catch (fetchError) {
      error = fetchError.message;
      if (cache[appDef.id] && cache[appDef.id].latest) {
        latest = cache[appDef.id].latest;
        fromCache = true;
        const fetchedAt = cache[appDef.id].fetchedAt || null;
        if (fetchedAt && (cacheFetchedAt === null || fetchedAt < cacheFetchedAt)) {
          cacheFetchedAt = fetchedAt;
        }
      }
    }
    const installed = installedMap[appDef.id];
    apps.push({
      id: appDef.id,
      name: appDef.name,
      repo: appDef.repo,
      description: appDef.description,
      accent: appDef.accent,
      githubUrl: `https://github.com/${OWNER}/${appDef.repo}`,
      installed: installed.installed,
      installedVersion: installed.version,
      exePath: installed.exePath,
      installLocation: installed.installLocation,
      latest,
      status: appStatus({
        installed: installed.installed,
        installedVersion: installed.version,
        latestVersion: latest ? latest.version : null,
      }),
    });
  }
  writeJson('cache.json', cache);
  return {
    apps,
    error,
    fromCache,
    cacheFetchedAt,
    checkedAt: Date.now(),
    platform: process.platform,
    suiteVersion: app.getVersion(),
    settings: getSettings(),
  };
}

// ---------- musica (repo my-music) ----------
function cleanTrackTitle(fileName) {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/^\s*\d+\s*[.\-_)]*\s*/, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function albumDisplayName(dirName) {
  const known = {
    Charleston: 'Charleston',
    'Il-mio-primo-album': 'Il mio primo album',
    'Akiba-Brawlers': 'Akiba Brawlers',
    'Akiba-Brawlers-Classic': 'Akiba Brawlers Classic',
  };
  if (known[dirName]) return known[dirName];
  return dirName.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

async function fetchMusicLibrary() {
  const root = await githubJson(`/repos/${OWNER}/${MUSIC_REPO}/contents`);
  const dirs = root.filter((item) => item.type === 'dir');
  const albums = [];
  for (const dir of dirs) {
    const items = await githubJson(
      `/repos/${OWNER}/${MUSIC_REPO}/contents/${encodeURIComponent(dir.name)}`
    );
    const tracks = items
      .filter((item) => item.type === 'file' && /\.mp3$/i.test(item.name))
      .sort((a, b) => a.name.localeCompare(b.name, 'it', { numeric: true }))
      .map((item) => ({
        title: cleanTrackTitle(item.name) || item.name,
        fileName: item.name,
        url: item.download_url,
        size: item.size,
      }));
    const cover = items.find(
      (item) => item.type === 'file' && /^cover\.(jpe?g|png|webp)$/i.test(item.name)
    );
    albums.push({
      id: dir.name,
      name: albumDisplayName(dir.name),
      coverUrl: cover ? cover.download_url : null,
      tracks,
    });
  }
  const preferred = ['Charleston', 'Il-mio-primo-album', 'Akiba-Brawlers', 'Akiba-Brawlers-Classic'];
  albums.sort((a, b) => {
    const ia = preferred.indexOf(a.id);
    const ib = preferred.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.name.localeCompare(b.name, 'it');
  });
  return albums;
}

async function getMusicLibrary() {
  const cache = readJson('music-cache.json', null);
  try {
    const albums = await fetchMusicLibrary();
    writeJson('music-cache.json', { albums, fetchedAt: Date.now() });
    return { albums, error: null, fromCache: false };
  } catch (error) {
    if (cache && Array.isArray(cache.albums)) {
      return { albums: cache.albums, error: error.message, fromCache: true };
    }
    return { albums: [], error: error.message, fromCache: false };
  }
}

// ---------- download + installazione ----------
function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

async function downloadFile(url, destination, appId) {
  downloadAbort = new AbortController();
  const response = await httpFetch(url, {
    redirect: 'follow',
    signal: downloadAbort.signal,
    headers: { 'User-Agent': `SciasciSuite/${app.getVersion()}` },
  });
  if (!response.ok || !response.body) {
    throw new Error(`Download non riuscito (HTTP ${response.status}).`);
  }
  const total = Number(response.headers.get('content-length')) || 0;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const fileStream = fs.createWriteStream(destination);
  const reader = response.body.getReader();
  let downloaded = 0;
  let lastSent = 0;
  let lastTime = Date.now();
  let lastBytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      downloaded += value.length;
      if (!fileStream.write(Buffer.from(value))) {
        await new Promise((resolve) => fileStream.once('drain', resolve));
      }
      const now = Date.now();
      if (now - lastSent >= 200) {
        const speed = ((downloaded - lastBytes) / Math.max(1, now - lastTime)) * 1000;
        lastSent = now;
        lastTime = now;
        lastBytes = downloaded;
        sendToRenderer('install:progress', {
          appId,
          phase: 'download',
          percent: total ? Math.round((downloaded / total) * 100) : null,
          downloaded,
          total,
          speed,
        });
      }
    }
  } finally {
    fileStream.end();
    downloadAbort = null;
  }
  await new Promise((resolve, reject) => {
    fileStream.on('finish', resolve);
    fileStream.on('error', reject);
  });
  sendToRenderer('install:progress', {
    appId,
    phase: 'download',
    percent: 100,
    downloaded,
    total: total || downloaded,
    speed: 0,
  });
}

function runAndWait(file, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { windowsHide: false });
    child.on('error', reject);
    child.on('close', (code) => resolve(code));
  });
}

async function installOrUpdate(appId) {
  const appDef = CATALOG.find((a) => a.id === appId);
  if (!appDef) return { ok: false, error: 'App sconosciuta.' };
  if (busyAppId) return { ok: false, error: 'Un’altra operazione è già in corso.' };
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Installazione disponibile solo su Windows.' };
  }
  busyAppId = appId;
  let destination = null;
  try {
    const latest = await fetchLatestRelease(appDef.repo);
    if (!latest.asset) {
      return { ok: false, error: `Nessun installer .exe nella release ${latest.tag} di ${appDef.name}.` };
    }
    if (await isAppRunning(appDef)) {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: `${appDef.name} è in esecuzione`,
        message: `${appDef.name} è aperto: chiudilo prima di aggiornare, altrimenti l’installazione potrebbe fallire.`,
        buttons: ['Ho chiuso l’app, continua', 'Annulla'],
        defaultId: 0,
        cancelId: 1,
      });
      if (response !== 0) return { ok: false, error: 'Operazione annullata.' };
      if (await isAppRunning(appDef)) {
        return { ok: false, error: `${appDef.name} risulta ancora in esecuzione: chiudilo e riprova.` };
      }
    }
    const settings = getSettings();
    const downloadDir =
      settings.downloadDir || path.join(os.tmpdir(), 'SciasciSuite');
    destination = path.join(downloadDir, latest.asset.name);
    sendToRenderer('install:progress', {
      appId, phase: 'download', percent: 0, downloaded: 0, total: latest.asset.size || 0, speed: 0,
    });
    await downloadFile(latest.asset.url, destination, appId);
    sendToRenderer('install:progress', { appId, phase: 'installing', percent: 100 });
    const code = await runAndWait(destination, ['/S']);
    if (code !== 0) {
      return { ok: false, error: `L’installer di ${appDef.name} è terminato con codice ${code}.` };
    }
    return { ok: true, version: latest.version };
  } catch (error) {
    if (destination) {
      try { fs.unlinkSync(destination); } catch { /* file parziale già assente */ }
    }
    if (error && error.name === 'AbortError') {
      return { ok: false, error: 'Download annullato.' };
    }
    return { ok: false, error: error.message || String(error) };
  } finally {
    busyAppId = null;
    sendToRenderer('install:progress', { appId, phase: 'done' });
  }
}

async function uninstallApp(appId) {
  const appDef = CATALOG.find((a) => a.id === appId);
  if (!appDef) return { ok: false, error: 'App sconosciuta.' };
  if (busyAppId) return { ok: false, error: 'Un’altra operazione è già in corso.' };
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disinstallazione disponibile solo su Windows.' };
  }
  const installedMap = await detectInstalled();
  const installed = installedMap[appId];
  if (!installed || !installed.uninstallString) {
    return { ok: false, error: `Disinstallatore di ${appDef.name} non trovato nel registro di Windows.` };
  }
  if (await isAppRunning(appDef)) {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: `${appDef.name} è in esecuzione`,
      message: `${appDef.name} è aperto: chiudilo prima di disinstallarlo.`,
      buttons: ['Ho chiuso l’app, continua', 'Annulla'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response !== 0) return { ok: false, error: 'Operazione annullata.' };
    if (await isAppRunning(appDef)) {
      return { ok: false, error: `${appDef.name} risulta ancora in esecuzione: chiudilo e riprova.` };
    }
  }
  const parsed = parseCommandLine(installed.uninstallString);
  if (!parsed || !parsed.file) {
    return { ok: false, error: 'Stringa di disinstallazione non valida.' };
  }
  // NSIS: /S per la modalità silenziosa; _?=cartella va per ultimo e dice
  // al disinstallatore di non copiarsi in temp, così attendiamo la fine vera.
  const args = parsed.args.filter((a) => !a.startsWith('_?=') && a !== '/S');
  args.push('/S');
  if (installed.installLocation) args.push(`_?=${installed.installLocation}`);
  busyAppId = appId;
  try {
    sendToRenderer('install:progress', { appId, phase: 'uninstalling', percent: null });
    const code = await runAndWait(parsed.file, args);
    if (code !== 0) {
      return { ok: false, error: `Il disinstallatore di ${appDef.name} è terminato con codice ${code}.` };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message || String(error) };
  } finally {
    busyAppId = null;
    sendToRenderer('install:progress', { appId, phase: 'done' });
  }
}

// ---------- auto-aggiornamento SciasciSuite ----------
function sendSuiteStatus(text, kind = 'info') {
  sendToRenderer('suite:update-status', { text, kind });
}

function setupAutoUpdate() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendSuiteStatus('Controllo aggiornamenti…'));
  autoUpdater.on('update-available', (info) =>
    sendSuiteStatus(`Aggiornamento ${info.version} disponibile, download in corso…`, 'available')
  );
  autoUpdater.on('update-not-available', () =>
    sendSuiteStatus(`SciasciSuite è aggiornata · v${app.getVersion()}`, 'ok')
  );
  autoUpdater.on('download-progress', (progress) =>
    sendSuiteStatus(`Download aggiornamento suite: ${Math.round(progress.percent)}%`, 'available')
  );
  autoUpdater.on('error', (error) => {
    console.error('Auto-update error:', error);
    sendSuiteStatus('Controllo aggiornamenti non riuscito', 'error');
  });
  autoUpdater.on('update-downloaded', async (info) => {
    sendSuiteStatus(`Aggiornamento ${info.version} pronto`, 'available');
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Aggiornamento SciasciSuite',
      message: `La versione ${info.version} di SciasciSuite è stata scaricata. Riavviare ora per installarla?`,
      buttons: ['Riavvia e aggiorna', 'Più tardi'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
}

async function checkSuiteUpdates() {
  if (!app.isPackaged) {
    sendSuiteStatus(`SciasciSuite v${app.getVersion()} · aggiornamenti attivi nella versione installata`, 'info');
    return false;
  }
  try {
    await autoUpdater.checkForUpdates();
    return true;
  } catch (error) {
    console.error('Auto-update check failed:', error);
    sendSuiteStatus('Controllo aggiornamenti non riuscito', 'error');
    return false;
  }
}

// ---------- finestra ----------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    backgroundColor: '#12141C',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    title: 'SciasciSuite',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Modalità screenshot per il README: cattura la finestra reale e chiude.
  const shotPath = process.env.SCIASCISUITE_SCREENSHOT;
  if (shotPath) {
    let captured = false;
    const capture = async () => {
      if (captured || !mainWindow || mainWindow.isDestroyed()) return;
      captured = true;
      try {
        const view = process.env.SCIASCISUITE_VIEW;
        if (view) {
          await mainWindow.webContents.executeJavaScript(
            view.startsWith('detail:')
              ? `document.querySelector('[data-card="${view.slice(7)}"]')?.click()`
              : `document.querySelector('[data-view="${view}"]')?.click()`
          );
          await new Promise((resolve) => setTimeout(resolve, 700));
        }
        const image = await mainWindow.webContents.capturePage();
        fs.writeFileSync(shotPath, image.toPNG());
        console.log('Screenshot salvato in', shotPath);
      } catch (error) {
        console.error('Screenshot fallito:', error.message);
      }
      app.quit();
    };
    ipcMain.once('screenshot:ready', () => setTimeout(capture, 600));
    setTimeout(capture, 20000);
  }
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('catalog:get', (_event, options) => getCatalogState(options || {}));
  ipcMain.handle('music:get', () => getMusicLibrary());
  ipcMain.handle('app:install', (_event, appId) => installOrUpdate(appId));
  ipcMain.handle('app:uninstall', (_event, appId) => uninstallApp(appId));
  ipcMain.handle('app:cancel-download', () => {
    if (downloadAbort) downloadAbort.abort();
    return true;
  });
  ipcMain.handle('app:open', async (_event, appId) => {
    const installedMap = await detectInstalled();
    const installed = installedMap[appId];
    if (!installed || !installed.exePath) {
      return { ok: false, error: 'Eseguibile dell’app non trovato.' };
    }
    const error = await shell.openPath(installed.exePath);
    return error ? { ok: false, error } : { ok: true };
  });
  ipcMain.handle('app:open-folder', async (_event, appId) => {
    const installedMap = await detectInstalled();
    const installed = installedMap[appId];
    if (!installed || !installed.installLocation) {
      return { ok: false, error: 'Cartella di installazione non trovata.' };
    }
    const error = await shell.openPath(installed.installLocation);
    return error ? { ok: false, error } : { ok: true };
  });
  ipcMain.handle('external:open', (_event, url) => {
    if (typeof url === 'string' && /^https:\/\/github\.com\/sciascillo\//.test(url)) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });
  ipcMain.handle('suite:check-updates', () => checkSuiteUpdates());
  ipcMain.handle('settings:get', () => getSettings());
  ipcMain.handle('settings:set', (_event, patch) => {
    const settings = { ...getSettings(), ...(patch || {}) };
    writeJson('settings.json', settings);
    return settings;
  });
  ipcMain.handle('settings:choose-download-dir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Cartella di download degli installer',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return getSettings();
    const settings = { ...getSettings(), downloadDir: result.filePaths[0] };
    writeJson('settings.json', settings);
    return settings;
  });
}

app.whenReady().then(() => {
  registerIpc();
  setupAutoUpdate();
  createWindow();
  if (getSettings().autoCheckUpdates) {
    setTimeout(checkSuiteUpdates, 4000);
    setInterval(checkSuiteUpdates, 4 * 60 * 60 * 1000);
  } else {
    sendSuiteStatus(`SciasciSuite v${app.getVersion()}`, 'info');
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
