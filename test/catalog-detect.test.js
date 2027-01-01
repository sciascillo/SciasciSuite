'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { CATALOG } = require('../src/catalog');
const {
  parseRegOutput,
  splitDisplayName,
  findRegistryEntry,
  exeCandidates,
  resolveInstalled,
} = require('../src/detect');

const root = path.join(__dirname, '..');
const omnibus = CATALOG.find((a) => a.id === 'omnibus');
const env = {
  LOCALAPPDATA: 'C:\\Users\\francesco\\AppData\\Local',
  ProgramFiles: 'C:\\Program Files',
  'ProgramFiles(x86)': 'C:\\Program Files (x86)',
};

test('catalogo: nomi esatti, descrizioni reali, icone presenti su disco', () => {
  assert.deepEqual(CATALOG.map((a) => a.name), ['Omnibus', 'OmniAi', 'OmniChat', 'Omnibook']);
  for (const app of CATALOG) {
    assert.ok(app.description.length > 30, app.id);
    assert.equal(app.icon, `assets/apps/${app.id}.png`);
    const iconPath = path.join(root, app.icon);
    assert.ok(fs.existsSync(iconPath), iconPath);
    const header = fs.readFileSync(iconPath).subarray(0, 8);
    assert.deepEqual([...header], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  assert.match(CATALOG[0].description, /OmniAi, OmniChat e Omnibook/);
  assert.match(CATALOG[2].description, /Telegram e WhatsApp/);
  assert.match(CATALOG[3].description, /Facebook e Messenger/);
});

test('package.json include le icone app nel pacchetto, mai i concept', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '0.2.1');
  assert.ok(pkg.build.files.includes('assets/apps/**'));
  assert.ok(!pkg.build.files.some((f) => f.includes('concepts')));
});

test('DisplayName con versione in coda viene riconosciuto', () => {
  assert.deepEqual(splitDisplayName('Omnibus 0.2.1'), { base: 'Omnibus', version: '0.2.1' });
  assert.deepEqual(splitDisplayName('OmniChat'), { base: 'OmniChat', version: null });
  const registry = parseRegOutput(
    [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\com.sciascillo.omnibus',
      '    DisplayName    REG_SZ    Omnibus 0.2.1',
      '    UninstallString    REG_SZ    "C:\\Users\\francesco\\AppData\\Local\\Programs\\Omnibus\\Uninstall Omnibus.exe" /currentuser',
      '    InstallLocation    REG_SZ    C:\\Users\\francesco\\AppData\\Local\\Programs\\Omnibus',
      '',
    ].join('\r\n')
  );
  const entry = findRegistryEntry(omnibus, registry);
  assert.ok(entry);
  const resolved = resolveInstalled(omnibus, registry, () => false, env);
  assert.equal(resolved.installed, true);
  assert.equal(resolved.version, '0.2.1'); // da DisplayName, DisplayVersion assente
  assert.ok(resolved.uninstallString.includes('Uninstall Omnibus.exe'));
});

test('versione da DisplayVersion quando presente; niente versione inventata', () => {
  const registry = [
    {
      key: 'HKCU\\...\\Uninstall\\OmniChat',
      values: { DisplayName: 'OmniChat', DisplayVersion: '0.1.2' },
    },
  ];
  const chat = CATALOG.find((a) => a.id === 'omnichat');
  assert.equal(resolveInstalled(chat, registry, () => false, env).version, '0.1.2');
  const noVersion = [{ key: 'HKCU\\...\\Uninstall\\OmniChat', values: { DisplayName: 'OmniChat' } }];
  const resolved = resolveInstalled(chat, noVersion, () => false, env);
  assert.equal(resolved.installed, true);
  assert.equal(resolved.version, null);
});

test('fallback exe in %LOCALAPPDATA%\\Programs senza record registro', () => {
  const expected = 'C:\\Users\\francesco\\AppData\\Local\\Programs\\Omnibus\\Omnibus.exe';
  const resolved = resolveInstalled(omnibus, [], (p) => p === expected, env);
  assert.equal(resolved.installed, true);
  assert.equal(resolved.exePath, expected);
  assert.equal(resolved.version, null);
  assert.equal(resolved.uninstallString, null);
});

test('candidati exe: registro prima, poi Programs e Program Files', () => {
  const entry = {
    key: 'HKCU\\...\\Uninstall\\x',
    values: {
      DisplayName: 'Omnibus',
      DisplayIcon: 'D:\\Apps\\Omnibus\\Omnibus.exe,0',
      UninstallString: '"D:\\Apps\\Omnibus\\Uninstall Omnibus.exe" /currentuser',
    },
  };
  const candidates = exeCandidates(omnibus, entry, env);
  assert.equal(candidates[0], 'D:\\Apps\\Omnibus\\Omnibus.exe');
  assert.ok(candidates.includes('C:\\Users\\francesco\\AppData\\Local\\Programs\\Omnibus\\Omnibus.exe'));
  assert.ok(candidates.includes('C:\\Program Files\\Omnibus\\Omnibus.exe'));
  assert.ok(candidates.includes('C:\\Program Files (x86)\\Omnibus\\Omnibus.exe'));
});

test('match per percorsi registro anche con DisplayName diverso, senza falsi positivi', () => {
  const registry = [
    {
      key: 'HKCU\\...\\Uninstall\\{guid}',
      values: {
        DisplayName: 'Omnibus (per utente)',
        InstallLocation: 'C:\\Users\\francesco\\AppData\\Local\\Programs\\Omnibus',
      },
    },
    {
      key: 'HKCU\\...\\Uninstall\\Altro',
      values: { DisplayName: 'Omnibus Helper', InstallLocation: 'C:\\Tools\\Helper' },
    },
  ];
  const entry = findRegistryEntry(omnibus, registry);
  assert.equal(entry.values.DisplayName, 'Omnibus (per utente)');
  assert.equal(findRegistryEntry(CATALOG[1], registry), null);
});

test('non installata se nessun record e nessun exe', () => {
  const resolved = resolveInstalled(omnibus, [], () => false, env);
  assert.equal(resolved.installed, false);
  assert.equal(resolved.exePath, null);
});
