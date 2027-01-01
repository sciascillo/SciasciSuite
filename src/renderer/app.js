'use strict';

/* SciasciSuite renderer: catalogo app, aggiornamenti, dettaglio, musica, impostazioni. */

const $ = (selector) => document.querySelector(selector);

function appIcon(id, suffix = '') {
  const icons = {
  omnibus: `<svg viewBox="0 0 120 120" fill="none">
    <defs><linearGradient id="g-bus${suffix}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>
    <path d="M14 44 24 40M106 44 96 40" stroke="url(#g-bus${suffix})" stroke-width="4" stroke-linecap="round"/>
    <rect x="24" y="16" width="72" height="78" rx="15" fill="rgba(245,158,11,.14)" stroke="url(#g-bus${suffix})" stroke-width="4"/>
    <path d="M24 58h72" stroke="url(#g-bus${suffix})" stroke-width="3.5"/>
    <path d="M60 24v34" stroke="url(#g-bus${suffix})" stroke-width="3" opacity=".7"/>
    <rect x="45" y="19" width="30" height="7" rx="3.5" fill="url(#g-bus${suffix})" opacity=".85"/>
    <g><circle cx="42" cy="42" r="5.5" fill="#a78bfa"/><circle cx="60" cy="42" r="5.5" fill="#4ade80"/><circle cx="78" cy="42" r="5.5" fill="#38bdf8"/></g>
    <circle cx="38" cy="78" r="6" fill="#fde68a"/><circle cx="82" cy="78" r="6" fill="#fde68a"/>
    <rect x="50" y="72" width="20" height="9" rx="4" stroke="url(#g-bus${suffix})" stroke-width="3"/>
    <path d="M36 94v8M84 94v8" stroke="url(#g-bus${suffix})" stroke-width="6" stroke-linecap="round"/></svg>`,
  omniai: `<svg viewBox="0 0 120 120" fill="none">
    <defs><linearGradient id="g-ai${suffix}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#00f0ff"/></linearGradient></defs>
    <g stroke="url(#g-ai${suffix})" stroke-width="3">
      <path d="M60 14 100 38v44L60 106 20 82V38Z" opacity=".55"/>
      <path d="M60 14v46M20 38l40 22 40-22M20 82l40-22 40 22M60 106V60"/>
    </g>
    <g fill="url(#g-ai${suffix})">
      <circle cx="60" cy="14" r="7"/><circle cx="100" cy="38" r="7"/><circle cx="100" cy="82" r="7"/>
      <circle cx="60" cy="106" r="7"/><circle cx="20" cy="82" r="7"/><circle cx="20" cy="38" r="7"/>
      <circle cx="60" cy="60" r="8"/>
    </g></svg>`,
  omnichat: `<svg viewBox="0 0 120 120" fill="none">
    <defs><linearGradient id="g-chat${suffix}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c55e"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>
    <path d="M18 22h58a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10H44L24 92V32a10 10 0 0 1-6-10Z" fill="rgba(34,197,94,.18)" stroke="url(#g-chat${suffix})" stroke-width="4" stroke-linejoin="round"/>
    <path d="M102 48v36a10 10 0 0 1-10 10H66l-14 14V72" fill="rgba(59,130,246,.16)" stroke="url(#g-chat${suffix})" stroke-width="4" stroke-linejoin="round"/>
    <g fill="#4ade80"><circle cx="36" cy="47" r="5"/><circle cx="52" cy="47" r="5"/><circle cx="68" cy="47" r="5"/></g></svg>`,
  omnibook: `<svg viewBox="0 0 120 120" fill="none">
    <defs><linearGradient id="g-book${suffix}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>
    <path d="M60 30C48 20 32 17 16 20v66c16-3 32 0 44 10 12-10 28-13 44-10V20c-16-3-32 0-44 10Z" fill="rgba(59,130,246,.15)" stroke="url(#g-book${suffix})" stroke-width="4" stroke-linejoin="round"/>
    <path d="M60 30v66" stroke="url(#g-book${suffix})" stroke-width="4"/>
    <path d="M28 36c8-1 16 0 22 4M28 50c8-1 16 0 22 4M28 64c8-1 16 0 22 4" stroke="#7dd3fc" stroke-width="3.5" stroke-linecap="round"/>
    <g stroke="#7dd3fc" stroke-width="3"><path d="M76 44l14 8-14 10M90 52H74"/></g>
    <g fill="#38bdf8"><circle cx="74" cy="42" r="5"/><circle cx="92" cy="52" r="5"/><circle cx="74" cy="64" r="5"/></g></svg>`,
  };
  return icons[id] || '';
}

const state = {
  catalog: null,
  view: 'apps',
  detailAppId: null,
  progress: {}, // appId -> payload progresso
  busyAppId: null,
  albums: [],
  albumId: null,
  trackIndex: -1,
  shuffle: false,
  repeat: 'off', // off | all | one
  settings: { autoCheckUpdates: true, downloadDir: '' },
};

const audio = $('#audio');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1).replace('.', ',')} MB` : `${Math.round(bytes / 1024)} KB`;
}
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return ''; }
}

/* ---------- toast + modale ---------- */
function toast({ kind = 'ok', title, text = '', actionLabel = null, onAction = null }) {
  const box = document.createElement('div');
  box.className = `toast ${kind}`;
  box.innerHTML = `
    <div class="toast-icon">${kind === 'ok' ? '✓' : '!'}</div>
    <div class="toast-body">
      <div class="toast-title">${escapeHtml(title)}</div>
      ${text ? `<div class="toast-text">${escapeHtml(text)}</div>` : ''}
    </div>
    <div class="toast-actions">
      ${actionLabel ? `<button class="toast-link" type="button">${escapeHtml(actionLabel)}</button>` : ''}
      <button class="toast-close" type="button" aria-label="Chiudi">✕</button>
    </div>`;
  const close = () => box.remove();
  box.querySelector('.toast-close').addEventListener('click', close);
  if (actionLabel && onAction) {
    box.querySelector('.toast-link').addEventListener('click', () => { onAction(); close(); });
  }
  $('#toasts').appendChild(box);
  setTimeout(close, 9000);
}

function confirmModal({ title, text, confirmLabel }) {
  return new Promise((resolve) => {
    const modal = $('#modal');
    $('#modal-title').textContent = title;
    $('#modal-text').textContent = text;
    const confirmBtn = $('#modal-confirm');
    confirmBtn.textContent = confirmLabel;
    modal.classList.remove('hidden');
    const done = (value) => {
      modal.classList.add('hidden');
      confirmBtn.onclick = null;
      $('#modal-cancel').onclick = null;
      resolve(value);
    };
    confirmBtn.onclick = () => done(true);
    $('#modal-cancel').onclick = () => done(false);
  });
}

/* ---------- viste ---------- */
function showView(view) {
  state.view = view;
  for (const name of ['apps', 'updates', 'music', 'settings', 'detail']) {
    $(`#view-${name}`).classList.toggle('hidden', name !== view);
  }
  document.querySelectorAll('.nav-item').forEach((item) => {
    const active = item.dataset.view === view || (view === 'detail' && item.dataset.view === 'apps');
    item.classList.toggle('active', active);
  });
}
document.querySelectorAll('.nav-item').forEach((item) => {
  item.addEventListener('click', () => showView(item.dataset.view));
});
$('#sidebar-github').addEventListener('click', () => {
  window.suite.openExternal('https://github.com/sciascillo/SciasciSuite');
});

function statusBadge(app) {
  switch (app.status) {
    case 'up-to-date': return '<span class="badge badge-ok">Installata e aggiornata</span>';
    case 'update-available': return '<span class="badge badge-update">Aggiornamento disponibile</span>';
    case 'installed': return '<span class="badge badge-ok">Installata</span>';
    default: return '<span class="badge badge-none">Non installata</span>';
  }
}
function versionsLine(app) {
  const installed = app.installed
    ? `Versione installata: ${app.installedVersion ? 'v' + escapeHtml(app.installedVersion) : 'sconosciuta'}`
    : 'Non installata';
  const latest = app.latest
    ? `GitHub: v${escapeHtml(app.latest.version)}${app.status === 'up-to-date' ? ' (ultima)' : ' disponibile'}`
    : 'GitHub: versione non disponibile';
  return `${installed} · ${latest}`;
}
function progressHtml(app) {
  const p = state.progress[app.id];
  if (!p || p.phase === 'done') return '';
  if (p.phase === 'download') {
    const percent = p.percent === null || p.percent === undefined ? 0 : p.percent;
    const detail = p.total
      ? `${percent}% (${formatBytes(p.downloaded)} / ${formatBytes(p.total)})${p.speed ? ` — ${formatBytes(p.speed)}/s` : ''}`
      : formatBytes(p.downloaded);
    return `<div class="progress-wrap">
      <div class="progress-label"><span>Download in corso…</span><span>${escapeHtml(detail)}</span></div>
      <div class="progress-bar"><div class="progress-fill" style="width:${percent}%"></div></div>
    </div>`;
  }
  const label = p.phase === 'installing' ? 'Installazione in corso…' : 'Disinstallazione in corso…';
  return `<div class="progress-wrap">
    <div class="progress-label"><span>${label}</span></div>
    <div class="progress-bar"><div class="progress-fill indeterminate"></div></div>
  </div>`;
}
function actionButtons(app, { detail = false } = {}) {
  const busy = state.busyAppId === app.id;
  const anyBusy = Boolean(state.busyAppId);
  const dis = anyBusy ? 'disabled' : '';
  const buttons = [];
  if (busy && state.progress[app.id] && state.progress[app.id].phase === 'download') {
    buttons.push(`<button class="btn btn-danger btn-wide" data-action="cancel" data-app="${app.id}">✕ Annulla download</button>`);
    return buttons.join('');
  }
  if (!app.installed) {
    buttons.push(`<button class="btn btn-blue btn-wide" data-action="install" data-app="${app.id}" ${dis}>⬇ Installa con un click</button>`);
  } else if (app.status === 'update-available') {
    buttons.push(`<button class="btn btn-green btn-wide" data-action="install" data-app="${app.id}" ${dis}>⬇ Aggiorna con un click</button>`);
    buttons.push(`<button class="btn" data-action="open" data-app="${app.id}" ${dis}>Apri</button>`);
    buttons.push(`<button class="btn" data-action="uninstall" data-app="${app.id}" ${dis}>Disinstalla</button>`);
  } else {
    buttons.push(`<button class="btn ${app.accent === 'violet' ? 'btn-primary' : 'btn-blue'} btn-wide" data-action="open" data-app="${app.id}" ${dis}>${detail ? '▶ Apri applicazione' : 'Apri'}</button>`);
    if (app.status === 'installed' && app.latest) {
      buttons.push(`<button class="btn" data-action="install" data-app="${app.id}" ${dis}>Reinstalla v${escapeHtml(app.latest.version)}</button>`);
    }
    buttons.push(`<button class="btn" data-action="uninstall" data-app="${app.id}" ${dis}>Disinstalla</button>`);
  }
  if (detail) {
    if (app.installed) {
      buttons.push(`<button class="btn" data-action="folder" data-app="${app.id}" ${dis}>Apri cartella</button>`);
    }
    buttons.push(`<button class="btn" data-action="github" data-app="${app.id}">Pagina GitHub</button>`);
  }
  return buttons.join('');
}

function renderCards() {
  const container = $('#cards');
  if (!state.catalog) {
    container.innerHTML = '<p class="empty-note">Caricamento del catalogo da GitHub…</p>';
    return;
  }
  container.innerHTML = state.catalog.apps.map((app) => `
    <article class="card accent-${app.accent}" data-card="${app.id}" tabindex="0" role="button" aria-label="Dettaglio ${escapeHtml(app.name)}">
      <div class="card-art">${appIcon(app.id, '-card')}</div>
      <div class="card-body">
        <h2>${escapeHtml(app.name)}</h2>
        <p class="card-desc">${escapeHtml(app.description)}</p>
        <p class="card-versions">${versionsLine(app)}</p>
        ${statusBadge(app)}
        ${progressHtml(app)}
        <div class="card-actions">${actionButtons(app)}</div>
      </div>
    </article>`).join('');
  container.querySelectorAll('[data-card]').forEach((card) => {
    card.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      openDetail(card.dataset.card);
    });
  });
  bindActionButtons(container);
}

function renderUpdates() {
  const container = $('#updates-list');
  if (!state.catalog) {
    container.innerHTML = '<p class="empty-note">Caricamento…</p>';
    return;
  }
  container.innerHTML = state.catalog.apps.map((app) => {
    const note = app.status === 'update-available'
      ? `Aggiornamento alla v${escapeHtml(app.latest.version)} disponibile${app.latest.publishedAt ? ` · pubblicato il ${formatDate(app.latest.publishedAt)}` : ''}.`
      : app.installed
        ? (app.latest ? `Sei già all’ultima versione (v${escapeHtml(app.latest.version)}).` : 'Versione GitHub non disponibile al momento.')
        : (app.latest ? `Non installata · ultima versione v${escapeHtml(app.latest.version)} pronta da installare.` : 'Non installata.');
    return `<div class="row">
      <div class="row-main">
        <div class="row-icon accent-${app.accent}">${appIcon(app.id, '-row')}</div>
        <div class="row-text">
          <h3>${escapeHtml(app.name)}</h3>
          <p>${note}</p>
          <p>${versionsLine(app)}</p>
        </div>
        <div class="row-actions">${actionButtons(app)}</div>
      </div>
      ${progressHtml(app)}
    </div>`;
  }).join('');
  bindActionButtons(container);
}

/* ---------- note di rilascio: markdown basilare e sicuro ---------- */
function renderMarkdownSafe(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const html = [];
  let inList = false;
  const inline = (text) => escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" data-external="$2">$1</a>');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const listMatch = line.match(/^[-*]\s+(.*)$/);
    if (listMatch) {
      if (!inList) { html.push('<ul>'); inList = true; }
      html.push(`<li>${inline(listMatch[1])}</li>`);
      continue;
    }
    if (inList) { html.push('</ul>'); inList = false; }
    if (!line) continue;
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      html.push(`<h${heading[1].length + 2}>${inline(heading[2])}</h${heading[1].length + 2}>`);
    } else {
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  if (inList) html.push('</ul>');
  return html.join('') || '<p>Nessuna nota di rilascio pubblicata per questa versione.</p>';
}

function openDetail(appId) {
  state.detailAppId = appId;
  renderDetail();
  showView('detail');
}
function renderDetail() {
  const container = $('#view-detail');
  const app = state.catalog && state.catalog.apps.find((a) => a.id === state.detailAppId);
  if (!app) { container.innerHTML = ''; return; }
  const latest = app.latest;
  container.innerHTML = `
    <button class="btn btn-ghost btn-small back-btn" id="detail-back" type="button">← Torna alle app</button>
    <div class="detail-head">
      <div class="detail-icon accent-${app.accent}">${appIcon(app.id, '-detail')}</div>
      <div style="flex:1; min-width:0">
        <h1>${escapeHtml(app.name)}</h1>
        <div>${statusBadge(app)}</div>
        <p class="detail-meta">${escapeHtml(app.description)} · ${versionsLine(app)}</p>
        <p class="detail-meta">Repository GitHub: sciascillo/${escapeHtml(app.repo)}${latest && latest.publishedAt ? ` · ultima release ${formatDate(latest.publishedAt)}` : ''}${latest && latest.asset ? ` · installer ${escapeHtml(latest.asset.name)}${latest.asset.size ? ` (${formatBytes(latest.asset.size)})` : ''}` : ''}</p>
        ${progressHtml(app)}
        <div class="detail-actions">${actionButtons(app, { detail: true })}</div>
      </div>
    </div>
    <div class="notes">
      <h2>Note di rilascio${latest ? ` — v${escapeHtml(latest.version)} (ultimo rilascio)` : ''}</h2>
      <div class="notes-body">${latest ? renderMarkdownSafe(latest.notes) : '<p>Note non disponibili: impossibile raggiungere GitHub e nessuna copia in cache.</p>'}</div>
    </div>`;
  $('#detail-back').addEventListener('click', () => showView('apps'));
  container.querySelectorAll('[data-external]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      window.suite.openExternal(link.dataset.external);
    });
  });
  bindActionButtons(container);
}

function renderAll() {
  renderCards();
  renderUpdates();
  if (state.view === 'detail') renderDetail();
  const updates = state.catalog
    ? state.catalog.apps.filter((a) => a.status === 'update-available').length
    : 0;
  const badge = $('#updates-badge');
  badge.textContent = updates ? String(updates) : '';
  badge.classList.toggle('hidden', !updates);
  const banner = $('#banner');
  const cacheFresh = state.catalog && state.catalog.fromCache && state.catalog.cacheFetchedAt
    && (Date.now() - state.catalog.cacheFetchedAt < 6 * 60 * 60 * 1000)
    && state.catalog.apps.every((a) => a.latest);
  if (state.catalog && state.catalog.error && !cacheFresh) {
    banner.textContent = state.catalog.fromCache
      ? `GitHub non raggiungibile (${state.catalog.error}) Mostro gli ultimi dati salvati in cache.`
      : `GitHub non raggiungibile: ${state.catalog.error}`;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  if (state.catalog) {
    const when = new Date(state.catalog.checkedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    $('#catalog-note').textContent =
      `${state.catalog.error ? 'Ultimo controllo' : 'Catalogo aggiornato'} alle ${when} sulle release GitHub di sciascillo.` +
      (state.catalog.platform !== 'win32' ? ' Su questo sistema le app risultano non installate: installazione e disinstallazione sono disponibili su Windows.' : '');
  }
}

/* ---------- azioni app ---------- */
function bindActionButtons(root) {
  root.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      handleAction(button.dataset.action, button.dataset.app);
    });
  });
}

async function handleAction(action, appId) {
  const app = state.catalog.apps.find((a) => a.id === appId);
  if (!app) return;
  if (action === 'cancel') {
    await window.suite.cancelDownload();
    return;
  }
  if (action === 'github') {
    window.suite.openExternal(app.githubUrl);
    return;
  }
  if (action === 'open' || action === 'folder') {
    const result = action === 'open'
      ? await window.suite.openApp(appId)
      : await window.suite.openAppFolder(appId);
    if (!result.ok) toast({ kind: 'error', title: 'Operazione non riuscita', text: result.error });
    return;
  }
  if (action === 'install') {
    const wasInstalled = app.installed;
    state.busyAppId = appId;
    renderAll();
    const result = await window.suite.installApp(appId);
    state.busyAppId = null;
    delete state.progress[appId];
    await loadCatalog();
    if (result.ok) {
      toast({
        kind: 'ok',
        title: wasInstalled ? 'Aggiornamento completato' : 'Installazione completata',
        text: `${app.name} è stato ${wasInstalled ? 'aggiornato' : 'installato'} con successo alla versione v${result.version}.`,
        actionLabel: 'Apri',
        onAction: () => handleAction('open', appId),
      });
    } else {
      toast({ kind: 'error', title: wasInstalled ? 'Aggiornamento non riuscito' : 'Installazione non riuscita', text: result.error });
    }
    return;
  }
  if (action === 'uninstall') {
    const confirmed = await confirmModal({
      title: `Disinstallare ${app.name}?`,
      text: `${app.name} verrà rimosso dal computer con un click. I tuoi dati e le tue sessioni non vengono cancellati: se lo reinstalli, li ritrovi.`,
      confirmLabel: 'Disinstalla',
    });
    if (!confirmed) return;
    state.busyAppId = appId;
    renderAll();
    const result = await window.suite.uninstallApp(appId);
    state.busyAppId = null;
    delete state.progress[appId];
    await loadCatalog();
    if (result.ok) {
      toast({ kind: 'ok', title: 'Disinstallazione completata', text: `${app.name} è stato rimosso dal computer.` });
    } else {
      toast({ kind: 'error', title: 'Disinstallazione non riuscita', text: result.error });
    }
  }
}

async function loadCatalog() {
  try {
    state.catalog = await window.suite.getCatalog();
    state.settings = state.catalog.settings || state.settings;
    if ($('#suite-status-text').textContent === 'SciasciSuite') {
      $('#suite-status-text').textContent = `SciasciSuite v${state.catalog.suiteVersion}`;
    }
  } catch (error) {
    $('#banner').textContent = `Errore nel caricamento del catalogo: ${error.message}`;
    $('#banner').classList.remove('hidden');
  }
  renderAll();
  renderSettings();
}
$('#btn-refresh').addEventListener('click', loadCatalog);
$('#btn-refresh-updates').addEventListener('click', loadCatalog);

window.suite.onInstallProgress((payload) => {
  if (payload.phase === 'done') {
    delete state.progress[payload.appId];
  } else {
    state.progress[payload.appId] = payload;
    state.busyAppId = payload.appId;
  }
  renderAll();
});
window.suite.onSuiteUpdateStatus(({ text, kind }) => {
  $('#suite-status-text').textContent = text;
  $('#suite-status').className = `suite-status ${kind || ''}`;
});

/* ---------- impostazioni ---------- */
function renderSettings() {
  const version = state.catalog ? state.catalog.suiteVersion : '—';
  const downloadDir = state.settings.downloadDir || 'Cartella temporanea di sistema (predefinita)';
  $('#settings-body').innerHTML = `
    <div class="setting-row">
      <div class="setting-text">
        <h3>SciasciSuite v${escapeHtml(version)}</h3>
        <p>La suite si aggiorna da sola dalle release GitHub di sciascillo/SciasciSuite.</p>
      </div>
      <button class="btn" id="set-check-suite" type="button">Controlla aggiornamenti</button>
    </div>
    <div class="setting-row">
      <div class="setting-text">
        <h3>Controllo automatico aggiornamenti</h3>
        <p>All’avvio e ogni 4 ore, SciasciSuite controlla se esiste una sua nuova versione e la scarica in background.</p>
      </div>
      <label class="switch">
        <input type="checkbox" id="set-auto" ${state.settings.autoCheckUpdates ? 'checked' : ''} />
        <span class="slider"></span>
      </label>
    </div>
    <div class="setting-row">
      <div class="setting-text">
        <h3>Cartella di download degli installer</h3>
        <p>${escapeHtml(downloadDir)}</p>
      </div>
      <button class="btn" id="set-download-dir" type="button">Scegli cartella…</button>
      ${state.settings.downloadDir ? '<button class="btn btn-ghost" id="set-download-reset" type="button">Predefinita</button>' : ''}
    </div>
    <div class="setting-row">
      <div class="setting-text">
        <h3>Catalogo app e musica</h3>
        <p>App: release GitHub di Omnibus, OmniAi, OmniChat e Omnibook. Musica: album della repository sciascillo/my-music, in streaming.</p>
      </div>
      <button class="btn" id="set-refresh" type="button">Aggiorna catalogo</button>
    </div>
    <div class="setting-row">
      <div class="setting-text">
        <h3>Pagina GitHub</h3>
        <p>github.com/sciascillo/SciasciSuite</p>
      </div>
      <button class="btn" id="set-github" type="button">Apri su GitHub</button>
    </div>`;
  $('#set-check-suite').addEventListener('click', async () => {
    await window.suite.checkSuiteUpdates();
    toast({ kind: 'ok', title: 'Controllo aggiornamenti avviato', text: 'Lo stato è visibile in basso nella barra laterale.' });
  });
  $('#set-auto').addEventListener('change', async (event) => {
    state.settings = await window.suite.setSettings({ autoCheckUpdates: event.target.checked });
  });
  $('#set-download-dir').addEventListener('click', async () => {
    state.settings = await window.suite.chooseDownloadDir();
    renderSettings();
  });
  const reset = $('#set-download-reset');
  if (reset) reset.addEventListener('click', async () => {
    state.settings = await window.suite.setSettings({ downloadDir: '' });
    renderSettings();
  });
  $('#set-refresh').addEventListener('click', loadCatalog);
  $('#set-github').addEventListener('click', () => {
    window.suite.openExternal('https://github.com/sciascillo/SciasciSuite');
  });
}

/* ---------- player musicale ---------- */
function currentAlbum() {
  return state.albums.find((a) => a.id === state.albumId) || null;
}
function currentTrack() {
  const album = currentAlbum();
  if (!album || state.trackIndex < 0) return null;
  return album.tracks[state.trackIndex] || null;
}

function renderAlbumSelect() {
  const select = $('#album-select');
  select.innerHTML = state.albums.map((album) =>
    `<option value="${escapeHtml(album.id)}" ${album.id === state.albumId ? 'selected' : ''}>${escapeHtml(album.name)}</option>`
  ).join('') || '<option value="">Nessun album</option>';
}

function renderPlayer() {
  const album = currentAlbum();
  const track = currentTrack();
  const cover = $('#player-cover');
  const fallback = $('#player-cover-fallback');
  if (album && album.coverUrl) {
    cover.onerror = () => {
      cover.classList.add('hidden');
      fallback.classList.remove('hidden');
    };
    cover.src = album.coverUrl;
    cover.classList.remove('hidden');
    fallback.classList.add('hidden');
  } else {
    cover.classList.add('hidden');
    fallback.classList.remove('hidden');
  }
  $('#player-title').textContent = track ? track.title : 'Nessun brano selezionato';
  $('#player-album').textContent = album ? `Album: ${album.name}` : 'Album: —';
  const playing = !audio.paused && !audio.ended;
  $('#icon-play').classList.toggle('hidden', playing);
  $('#icon-pause').classList.toggle('hidden', !playing);
  $('#equalizer').classList.toggle('playing', playing);
  renderAlbumSelect();
  renderMusicView();
}

function renderMusicView() {
  const body = $('#music-body');
  const album = currentAlbum();
  if (!state.albums.length) {
    body.innerHTML = '<p class="empty-note">Nessun album caricato dalla repository my-music. Controlla la connessione e riapri SciasciSuite.</p>';
    return;
  }
  if (!album) { body.innerHTML = ''; return; }
  const playing = !audio.paused && !audio.ended;
  const tracksHtml = album.tracks.length
    ? album.tracks.map((track, index) => `
      <button class="track-row ${index === state.trackIndex ? 'current' : ''}" data-track="${index}" type="button">
        <span class="track-num">${index === state.trackIndex && playing ? '♪' : index + 1}</span>
        <span class="track-title">${escapeHtml(track.title)}</span>
        <span class="track-size">${formatBytes(track.size)}</span>
      </button>`).join('')
    : '<p class="empty-note">Questo album non contiene ancora brani .mp3 nella repository my-music. Appena ne aggiungi su GitHub, compariranno qui.</p>';
  body.innerHTML = `
    <div class="music-layout">
      <div class="music-player-card">
        ${album.coverUrl
          ? `<img class="music-cover" src="${escapeHtml(album.coverUrl)}" alt="Copertina ${escapeHtml(album.name)}" />`
          : '<div class="music-cover-fallback">♪</div>'}
        <div class="music-album-name">${escapeHtml(album.name)}</div>
        <div class="music-album-sub">${album.tracks.length} brani · sciascillo/my-music</div>
        <div class="music-controls">
          <button class="toggle-btn ${state.shuffle ? 'on' : ''}" id="music-shuffle" title="Riproduzione casuale" aria-label="Riproduzione casuale">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>
          </button>
          <button class="icon-btn" id="music-prev" title="Brano precedente" aria-label="Brano precedente">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9.5 12z"/></svg>
          </button>
          <button class="play-btn" id="music-play" title="Riproduci / Pausa" aria-label="Riproduci o pausa">
            ${playing
              ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>'
              : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'}
          </button>
          <button class="icon-btn" id="music-next" title="Brano successivo" aria-label="Brano successivo">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10.5-7z"/></svg>
          </button>
          <button class="toggle-btn ${state.repeat !== 'off' ? 'on' : ''}" id="music-repeat" title="Ripeti: ${state.repeat === 'off' ? 'disattivato' : state.repeat === 'all' ? 'album' : 'brano'}" aria-label="Ripeti">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
            ${state.repeat === 'one' ? '<span style="font-size:10px;font-weight:800">1</span>' : ''}
          </button>
        </div>
      </div>
      <div class="tracks-card">
        <h2>Brani dell’album</h2>
        ${tracksHtml}
      </div>
    </div>`;
  const coverImg = body.querySelector('.music-cover');
  if (coverImg) {
    coverImg.addEventListener('error', () => {
      const fallback = document.createElement('div');
      fallback.className = 'music-cover-fallback';
      fallback.textContent = '♪';
      coverImg.replaceWith(fallback);
    });
  }
  body.querySelectorAll('[data-track]').forEach((row) => {
    row.addEventListener('click', () => playTrack(Number(row.dataset.track)));
  });
  $('#music-play').addEventListener('click', togglePlay);
  $('#music-prev').addEventListener('click', () => stepTrack(-1));
  $('#music-next').addEventListener('click', () => stepTrack(1));
  $('#music-shuffle').addEventListener('click', () => {
    state.shuffle = !state.shuffle;
    renderMusicView();
  });
  $('#music-repeat').addEventListener('click', () => {
    state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
    renderMusicView();
  });
}

function playTrack(index) {
  const album = currentAlbum();
  if (!album || !album.tracks[index]) return;
  state.trackIndex = index;
  audio.src = album.tracks[index].url;
  audio.play().catch((error) => {
    toast({ kind: 'error', title: 'Riproduzione non riuscita', text: error.message });
  });
  renderPlayer();
}
function togglePlay() {
  const album = currentAlbum();
  if (!album || !album.tracks.length) {
    toast({ kind: 'error', title: 'Nessun brano', text: 'Questo album non contiene brani da riprodurre.' });
    return;
  }
  if (state.trackIndex < 0) { playTrack(0); return; }
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}
function stepTrack(direction) {
  const album = currentAlbum();
  if (!album || !album.tracks.length) return;
  let next;
  if (state.shuffle && album.tracks.length > 1) {
    do { next = Math.floor(Math.random() * album.tracks.length); }
    while (next === state.trackIndex);
  } else {
    next = state.trackIndex + direction;
    if (next < 0) next = album.tracks.length - 1;
    if (next >= album.tracks.length) next = 0;
  }
  playTrack(next);
}

$('#btn-play').addEventListener('click', togglePlay);
$('#btn-prev').addEventListener('click', () => stepTrack(-1));
$('#btn-next').addEventListener('click', () => stepTrack(1));
$('#album-select').addEventListener('change', (event) => {
  state.albumId = event.target.value;
  state.trackIndex = -1;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  $('#seek').value = 0;
  $('#time-current').textContent = '0:00';
  $('#time-total').textContent = '0:00';
  renderPlayer();
});
$('#volume').addEventListener('input', (event) => {
  audio.volume = Number(event.target.value) / 100;
});
$('#seek').addEventListener('input', (event) => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (Number(event.target.value) / 1000) * audio.duration;
  }
});
audio.volume = 0.8;
audio.addEventListener('timeupdate', () => {
  $('#time-current').textContent = formatTime(audio.currentTime);
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    $('#seek').value = Math.round((audio.currentTime / audio.duration) * 1000);
  }
});
audio.addEventListener('loadedmetadata', () => {
  $('#time-total').textContent = formatTime(audio.duration);
});
audio.addEventListener('play', renderPlayer);
audio.addEventListener('pause', renderPlayer);
audio.addEventListener('ended', () => {
  const album = currentAlbum();
  if (state.repeat === 'one') {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } else if (album && (state.shuffle || state.trackIndex < album.tracks.length - 1 || state.repeat === 'all')) {
    stepTrack(1);
  } else {
    renderPlayer();
  }
});
audio.addEventListener('error', () => {
  if (currentTrack()) {
    toast({ kind: 'error', title: 'Streaming non riuscito', text: 'Impossibile riprodurre il brano dalla repository my-music.' });
  }
});

async function loadMusic() {
  try {
    const result = await window.suite.getMusic();
    state.albums = result.albums || [];
    const withTracks = state.albums.find((a) => a.id === 'Charleston' && a.tracks.length)
      || state.albums.find((a) => a.tracks.length)
      || state.albums[0];
    state.albumId = withTracks ? withTracks.id : null;
    if (result.error && !state.albums.length) {
      toast({ kind: 'error', title: 'Musica non caricata', text: result.error });
    }
  } catch (error) {
    toast({ kind: 'error', title: 'Musica non caricata', text: error.message });
  }
  renderPlayer();
}

/* ---------- avvio ---------- */
(async function init() {
  renderCards();
  renderUpdates();
  renderSettings();
  await Promise.all([loadCatalog(), loadMusic()]);
  renderPlayer();
  if (window.suite.screenshotReady) window.suite.screenshotReady();
})();
