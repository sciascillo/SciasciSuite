'use strict';

// Confronto versioni semplice in stile semver: "v1.2.3" vs "1.10.0".
// Restituisce -1, 0, 1 oppure null se una delle due non è interpretabile.
function parseVersion(value) {
  if (value === null || value === undefined) return null;
  const match = String(value).trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?/i);
  if (!match) return null;
  return [match[1], match[2] || '0', match[3] || '0', match[4] || '0'].map(Number);
}

function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 4; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

// Stato di un'app nel catalogo, dai dati reali rilevati.
// installedVersion: stringa o null; latestVersion: stringa o null.
function appStatus({ installed, installedVersion, latestVersion }) {
  if (!installed) return 'not-installed';
  if (!latestVersion) return 'installed';
  const cmp = compareVersions(installedVersion, latestVersion);
  if (cmp === null) return 'installed';
  return cmp < 0 ? 'update-available' : 'up-to-date';
}

module.exports = { parseVersion, compareVersions, appStatus };
