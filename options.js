import { loadConfig, saveFamily, saveSettings, PALETTE } from './lib/store.js';
import { isSignedIn, signIn, signOut, getMe, listMyCalendars, fetchCalendar } from './lib/google.js';

const $ = (id) => document.getElementById(id);
const OTHER = '__other__';
let family = [];
let settings = {};
let calendars = null; // null = not loaded (signed out)
let me = null;

const clientIdMissing = () => (chrome.runtime.getManifest().oauth2?.client_id || '').startsWith('PASTE_');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let savedTimer, saveTimer;
function flashSaved() {
  $('saved').hidden = false;
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => ($('saved').hidden = true), 1200);
}
function queueSaveFamily() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => { await saveFamily(family); flashSaved(); }, 400);
}
async function saveSettingsNow() { await saveSettings(settings); flashSaved(); }

function niceName(cal) {
  if (!cal) return '';
  if (cal.primary) return 'Me';
  const n = cal.name || cal.id;
  if (n.includes('@')) {
    const local = n.split('@')[0].replace(/[._-]+/g, ' ');
    return local.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return n;
}

function accessText(role) {
  switch (role) {
    case 'owner': return ['You manage this calendar', 'ok'];
    case 'writer': return ['You can edit this calendar', 'ok'];
    case 'reader': return ['Full event details shared', 'ok'];
    case 'freeBusyReader': return ['Free/busy only (event names hidden)', 'warn'];
    default: return ['', ''];
  }
}

// ---------- Auth ----------
async function renderAuth() {
  const signed = await isSignedIn();
  $('connect').hidden = signed;
  $('disconnect').hidden = !signed;
  $('addMe').hidden = true;
  if (!signed) {
    calendars = null; me = null;
    $('authStatus').textContent = 'Not connected';
    $('authSub').textContent = clientIdMissing()
      ? 'Add your Google OAuth client ID to manifest.json first (see README), then reload the extension.'
      : 'Connect so Do Disturb can read the calendars you pick (read-only).';
    $('connect').disabled = clientIdMissing();
    return;
  }
  try {
    [me, calendars] = await Promise.all([getMe(), listMyCalendars()]);
    $('authStatus').textContent = 'Connected';
    $('authSub').textContent = `Signed in as ${me.id} · ${calendars.length} calendars available`;
    $('addMe').hidden = family.some((m) => m.calendarId === me.id);
  } catch (e) {
    $('authStatus').textContent = 'Connected, but calendars could not load';
    $('authSub').textContent = e.message + ' – is the Google Calendar API enabled in your Google Cloud project?';
  }
}

$('connect').onclick = async () => {
  try { await signIn(); } catch (e) { $('authSub').textContent = e.message; return; }
  await renderAuth();
  renderMembers();
};
$('disconnect').onclick = async () => {
  await signOut();
  await renderAuth();
  renderMembers();
};

// ---------- Family ----------
function calendarSelect(m) {
  if (!calendars) {
    return `<input data-k="calendarId" placeholder="Calendar ID or Gmail address" value="${esc(m.calendarId)}" />`;
  }
  const known = calendars.find((c) => c.id === m.calendarId);
  const mine = calendars.filter((c) => c.role === 'owner' || c.role === 'writer');
  const shared = calendars.filter((c) => c.role === 'reader' || c.role === 'freeBusyReader');
  const opt = (c) => `<option value="${esc(c.id)}" ${c.id === m.calendarId ? 'selected' : ''}>${esc(c.primary ? `${c.name} (you)` : c.name)}</option>`;
  const isOther = m.calendarId && !known;
  return `
    <select data-k="calendarSel">
      <option value="" ${!m.calendarId ? 'selected' : ''} disabled>Choose a calendar…</option>
      ${mine.length ? `<optgroup label="Calendars you manage">${mine.map(opt).join('')}</optgroup>` : ''}
      ${shared.length ? `<optgroup label="Shared with you">${shared.map(opt).join('')}</optgroup>` : ''}
      <option value="${OTHER}" ${isOther ? 'selected' : ''}>Other (type an email or calendar ID)…</option>
    </select>
    ${isOther || m._other ? `<input data-k="calendarId" placeholder="name@gmail.com" value="${esc(m.calendarId)}" />` : ''}`;
}

function renderMembers() {
  const box = $('members');
  if (!family.length) {
    box.innerHTML = `<div class="emptyMembers">No one yet. Add yourself and each family member.</div>`;
    return;
  }
  box.innerHTML = '';
  family.forEach((m, i) => {
    const row = document.createElement('div');
    row.className = 'member';
    const known = calendars?.find((c) => c.id === m.calendarId);
    const [atext, aclass] = known ? accessText(known.role) : ['', ''];
    row.innerHTML = `
      <div style="position:relative">
        <button class="swatch" data-k="swatch" title="Change color" style="background:${esc(m.color)}"></button>
      </div>
      <input data-k="name" placeholder="Name" value="${esc(m.name)}" />
      <div class="cal">
        ${calendarSelect(m)}
        <div class="access ${aclass}" data-k="access">${esc(atext)}</div>
      </div>
      <div class="tools">
        <button data-k="up" title="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button data-k="down" title="Move down" ${i === family.length - 1 ? 'disabled' : ''}>↓</button>
        <button data-k="remove" title="Remove">✕</button>
      </div>`;
    box.appendChild(row);

    const q = (k) => row.querySelector(`[data-k="${k}"]`);
    q('name').oninput = (e) => { m.name = e.target.value; queueSaveFamily(); };

    const sel = q('calendarSel');
    if (sel) sel.onchange = () => {
      if (sel.value === OTHER) { m._other = true; m.calendarId = ''; renderMembers(); return; }
      m._other = false;
      m.calendarId = sel.value;
      if (!m.name.trim()) m.name = niceName(calendars.find((c) => c.id === sel.value));
      queueSaveFamily();
      renderMembers();
    };

    const idInput = q('calendarId');
    if (idInput) {
      idInput.oninput = (e) => { m.calendarId = e.target.value.trim(); queueSaveFamily(); };
      idInput.onchange = () => testAccess(m, q('access'));
      if (m.calendarId && calendars) testAccess(m, q('access'));
    }

    q('swatch').onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll('.palette').forEach((p) => p.remove());
      const pal = document.createElement('div');
      pal.className = 'palette';
      pal.innerHTML = PALETTE.map((c) => `<button style="background:${c}" data-c="${c}" title="${c}"></button>`).join('');
      pal.onclick = (ev) => {
        const c = ev.target.dataset.c;
        if (!c) return;
        m.color = c; queueSaveFamily(); renderMembers();
      };
      q('swatch').parentElement.appendChild(pal);
    };

    q('up').onclick = () => { [family[i - 1], family[i]] = [family[i], family[i - 1]]; queueSaveFamily(); renderMembers(); };
    q('down').onclick = () => { [family[i + 1], family[i]] = [family[i], family[i + 1]]; queueSaveFamily(); renderMembers(); };
    q('remove').onclick = () => { family.splice(i, 1); queueSaveFamily(); renderMembers(); renderAddMe(); };
  });
}

async function testAccess(m, el) {
  if (!m.calendarId) { el.textContent = ''; return; }
  el.className = 'access';
  el.textContent = 'Checking access…';
  try {
    const r = await fetchCalendar(m.calendarId);
    if (r.access === 'details') { el.textContent = 'Full event details shared'; el.className = 'access ok'; }
    else if (r.access === 'freebusy') { el.textContent = 'Free/busy only (event names hidden)'; el.className = 'access warn'; }
    else { el.textContent = 'Can’t see this calendar. Ask them to share it with you.'; el.className = 'access bad'; }
  } catch (e) {
    el.textContent = e.message; el.className = 'access bad';
  }
}

function nextColor() {
  const used = new Set(family.map((m) => m.color));
  return PALETTE.find((c) => !used.has(c)) || PALETTE[family.length % PALETTE.length];
}

function renderAddMe() {
  $('addMe').hidden = !me || family.some((m) => m.calendarId === me.id);
}

$('add').onclick = () => {
  family.push({ id: crypto.randomUUID(), name: '', calendarId: '', color: nextColor() });
  renderMembers();
  const inputs = document.querySelectorAll('.member input[data-k="name"]');
  inputs[inputs.length - 1]?.focus();
};

$('addMe').onclick = () => {
  family.unshift({ id: crypto.randomUUID(), name: 'Me', calendarId: me.id, color: nextColor() });
  queueSaveFamily();
  renderMembers();
  renderAddMe();
};

document.addEventListener('click', () => document.querySelectorAll('.palette').forEach((p) => p.remove()));

// ---------- Preferences ----------
function renderSettings() {
  $('refreshMinutes').value = String(settings.refreshMinutes);
  $('quietEnabled').checked = !!settings.quietEnabled;
  $('quietStart').value = settings.quietStart;
  $('quietEnd').value = settings.quietEnd;
  $('demo').checked = !!settings.demo;
  $('quietTimes').style.display = settings.quietEnabled ? '' : 'none';
}
$('refreshMinutes').onchange = (e) => { settings.refreshMinutes = Number(e.target.value); saveSettingsNow(); };
$('quietEnabled').onchange = (e) => { settings.quietEnabled = e.target.checked; renderSettings(); saveSettingsNow(); };
$('quietStart').onchange = (e) => { settings.quietStart = e.target.value; saveSettingsNow(); };
$('quietEnd').onchange = (e) => { settings.quietEnd = e.target.value; saveSettingsNow(); };
$('demo').onchange = (e) => { settings.demo = e.target.checked; saveSettingsNow(); };

// ---------- Init ----------
(async () => {
  ({ family, settings } = await loadConfig());
  renderSettings();
  renderMembers();
  await renderAuth();
  renderMembers();
})();
