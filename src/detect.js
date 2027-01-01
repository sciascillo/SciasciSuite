'use strict';

// Rilevamento installazioni Windows (logica pura, testabile fuori da Windows).
// electron-builder/NSIS per-utente registra la disinstallazione in HKCU con
// DisplayName a volte seguito dalla versione ("Omnibus 0.2.1") e DisplayVersion
// non sempre presente; l'eseguibile sta di solito in
// %LOCALAPPDATA%\Programs\<App>\<App>.exe, ma la cartella è cambiabile in
// fase di installazione, quindi registro e percorsi standard vanno incrociati.
const path = require('path');
const winPath = path.win32;

// Analizza l'output di "reg query <chiave> /s" in blocchi chiave/valori.
function parseRegOutput(text) {
  const entries = [];
  let current = null;
  for (const line of String(text || '').split(/\r?\n/)) {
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

const VERSION_SUFFIX = /\s+v?(\d+(?:\.\d+){1,3})(?:\s*\(.*\))?\s*$/i;

// "Omnibus 0.2.1" -> { base: 'Omnibus', version: '0.2.1' }
function splitDisplayName(displayName) {
  const name = String(displayName || '').trim();
  const match = name.match(VERSION_SUFFIX);
  if (!match) return { base: name, version: null };
  return { base: name.slice(0, match.index).trim(), version: match[1] };
}

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

// Un record di disinstallazione appartiene all'app se il DisplayName (con o
// senza versione in coda) coincide, oppure se chiave/percorsi registrati
// puntano inequivocabilmente a quell'app (cartella o exe omonimi).
function matchesApp(appDef, entry) {
  if (!entry) return false;
  const values = entry.values || {};
  const target = normalize(appDef.name);
  const { base } = splitDisplayName(values.DisplayName);
  if (normalize(base) === target) return true;

  const keyBase = normalize(winPath.basename(String(entry.key || '').replace(/\//g, '\\')));
  if (keyBase === target || keyBase === normalize(appDef.id)) return true;

  const paths = [values.InstallLocation, values.DisplayIcon, values.UninstallString]
    .filter(Boolean)
    .map((value) => normalize(String(value).replace(/,\d+$/, '').replace(/^"|"$/g, '')));
  return paths.some((candidate) => {
    const segments = candidate.split('\\').filter(Boolean);
    return (
      segments.includes(target) &&
      (candidate.endsWith(`${target}.exe`) ||
        segments[segments.length - 1] === target ||
        /uninstall/.test(candidate))
    );
  });
}

function findRegistryEntry(appDef, registry) {
  const entries = Array.isArray(registry) ? registry : [];
  // Prima il match esatto sul DisplayName, poi quello per chiave/percorsi.
  return (
    entries.find(
      (entry) => normalize(splitDisplayName(entry.values.DisplayName).base) === normalize(appDef.name)
    ) ||
    entries.find((entry) => matchesApp(appDef, entry)) ||
    null
  );
}

// Percorsi exe candidati: prima quelli dichiarati nel registro, poi i
// percorsi standard electron-builder per-utente e per-macchina.
function exeCandidates(appDef, regEntry, env = process.env) {
  const candidates = [];
  const values = regEntry ? regEntry.values : {};
  if (values.InstallLocation) {
    candidates.push(winPath.join(values.InstallLocation.replace(/^"|"$/g, ''), `${appDef.name}.exe`));
  }
  if (values.DisplayIcon) {
    const iconPath = values.DisplayIcon.replace(/,\d+$/, '').replace(/^"|"$/g, '');
    if (/\.exe$/i.test(iconPath)) candidates.push(iconPath);
  }
  if (values.UninstallString) {
    const parsed = parseCommandLine(values.UninstallString);
    if (parsed && parsed.file) {
      candidates.push(winPath.join(winPath.dirname(parsed.file), `${appDef.name}.exe`));
    }
  }
  if (env.LOCALAPPDATA) {
    candidates.push(winPath.join(env.LOCALAPPDATA, 'Programs', appDef.name, `${appDef.name}.exe`));
    candidates.push(winPath.join(env.LOCALAPPDATA, appDef.name, `${appDef.name}.exe`));
  }
  if (env.ProgramFiles) {
    candidates.push(winPath.join(env.ProgramFiles, appDef.name, `${appDef.name}.exe`));
  }
  if (env['ProgramFiles(x86)']) {
    candidates.push(winPath.join(env['ProgramFiles(x86)'], appDef.name, `${appDef.name}.exe`));
  }
  return [...new Set(candidates)];
}

// Risolve lo stato di installazione dai dati reali: record registro (se c'è)
// ed esistenza dell'exe. La versione viene da DisplayVersion o dal
// DisplayName con versione; mai inventata.
function resolveInstalled(appDef, registry, existsSync, env = process.env) {
  const entry = findRegistryEntry(appDef, registry);
  const exePath =
    exeCandidates(appDef, entry, env).find((candidate) => {
      try {
        return Boolean(existsSync(candidate));
      } catch {
        return false;
      }
    }) || null;
  const { version: nameVersion } = splitDisplayName(entry && entry.values.DisplayName);
  return {
    installed: Boolean(entry || exePath),
    version: (entry && (entry.values.DisplayVersion || nameVersion)) || null,
    exePath,
    installLocation:
      (entry && entry.values.InstallLocation) || (exePath ? winPath.dirname(exePath) : null),
    uninstallString: (entry && entry.values.UninstallString) || null,
  };
}

module.exports = {
  parseRegOutput,
  parseCommandLine,
  splitDisplayName,
  matchesApp,
  findRegistryEntry,
  exeCandidates,
  resolveInstalled,
};
