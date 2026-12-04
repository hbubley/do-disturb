import { loadView, refreshAll, updateBadge } from './lib/store.js';
import { isSignedIn } from './lib/google.js';
import { summarize, statusLine, STATE_COLORS, fmtTime, fmtDayTime, eventTitle } from './lib/status.js';

const $ = (id) => document.getElementById(id);
const PILL = { free: 'Free', busy: 'Busy', wrapping: 'Soon', tentative: 'Maybe', quiet: 'Quiet', unknown: '—' };

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function initials(name) {
  return name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}

function agoText(ts) {
  if (!ts) return 'Not updated yet';
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? 'Updated just now' : `Updated ${m} min ago`;
}

function detailsHTML(s, now) {
  const parts = [];
  if (s.current) {
    const c = s.current;
    parts.push(`<div class="ev"><div class="k">Now</div>
      <div class="t">${esc(eventTitle(c, s.access))}</div>
      <div class="s">${fmtTime(c.start)} – ${fmtDayTime(c.end, now)}${c.location ? ' · ' + esc(c.location) : ''}</div></div>`);
  }
  if (s.next) {
    const n = s.next;
    parts.push(`<div class="ev"><div class="k">Next</div>
      <div class="t">${esc(eventTitle(n, s.access))}</div>
      <div class="s">${fmtDayTime(n.start, now)} – ${fmtTime(n.end)}${n.location ? ' · ' + esc(n.location) : ''}</div></div>`);
  }
  if (s.state === 'free' && !s.next) parts.push(`<div class="ev"><div class="s">Nothing else on the calendar through tomorrow.</div></div>`);
  if (s.state === 'quiet' && !s.next) parts.push(`<div class="ev"><div class="s">Inside quiet hours, nothing scheduled.</div></div>`);
  if (s.state === 'unknown') parts.push(`<div class="ev"><div class="s">Ask them to share their calendar with you, or pick a different calendar in Settings.</div></div>`);
  if (s.access === 'freebusy') parts.push(`<div class="note">Only free/busy is shared, so event names are hidden.</div>`);
  return parts.join('');
}

function render({ family, settings, cache, updatedAt, demo }) {
  const now = new Date();
  const list = $('list');
  list.innerHTML = '';
  let free = 0;

  for (const m of family) {
    const s = summarize(cache[m.id], now, settings);
    if (s.state === 'free') free++;
    const color = STATE_COLORS[s.state];
    const li = document.createElement('li');
    li.className = 'row';
    li.tabIndex = 0;
    li.innerHTML = `
      <div class="main">
        <div class="avatar" style="background:${esc(m.color)}">${esc(initials(m.name))}
          <span class="dot" style="background:${color}"></span></div>
        <div class="who">
          <div class="name">${esc(m.name)}</div>
          <div class="line">${esc(statusLine(s, now))}</div>
        </div>
        <span class="pill" style="color:${color};background:${color}1f">${PILL[s.state]}</span>
      </div>
      <div class="details"><div><div class="card">${detailsHTML(s, now)}</div></div></div>`;

    // Hover (after a short pause) or click to show what they're doing.
    let t;
    li.addEventListener('mouseenter', () => { t = setTimeout(() => li.classList.add('open'), 120); });
    li.addEventListener('mouseleave', () => { clearTimeout(t); if (!li.dataset.pinned) li.classList.remove('open'); });
    li.addEventListener('click', () => {
      li.dataset.pinned = li.dataset.pinned ? '' : '1';
      li.classList.toggle('open', !!li.dataset.pinned);
    });
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); } });
    list.appendChild(li);
  }

  $('summary').textContent = family.length ? `${free} of ${family.length} free right now` : 'No family yet';
  $('footer').innerHTML = family.length ? `<span>${demo ? 'Demo data' : agoText(updatedAt)}</span><span>Hover a name for details</span>` : '';
}

function showEmpty() {
  $('list').innerHTML = '';
  $('footer').innerHTML = '';
  $('summary').textContent = 'No family yet';
  const el = $('empty');
  el.hidden = false;
  el.innerHTML = `
    <h2>Add your family</h2>
    <p>Connect Google Calendar and pick a calendar for each person, including ones you manage for the kids.</p>
    <button class="btn" id="setup">Set up family</button>
    <button class="btn ghost" id="demo">Try a demo</button>`;
  $('setup').onclick = () => chrome.runtime.openOptionsPage();
  $('demo').onclick = async () => {
    const { settings = {} } = await chrome.storage.sync.get('settings');
    await chrome.storage.sync.set({ settings: { ...settings, demo: true } });
    el.hidden = true;
    await main();
  };
}

function banner(html, actionText, action) {
  const b = $('banner');
  b.hidden = false;
  b.innerHTML = `<span>${html}</span><a id="bannerAct">${actionText}</a>`;
  $('bannerAct').onclick = action;
}

async function main() {
  $('banner').hidden = true;
  const view = await loadView();

  if (!view.family.length) return showEmpty();
  $('empty').hidden = true;
  render(view);

  if (view.demo) {
    banner('You’re looking at demo data.', 'Use my family', async () => {
      const { settings = {} } = await chrome.storage.sync.get('settings');
      await chrome.storage.sync.set({ settings: { ...settings, demo: false } });
      chrome.runtime.openOptionsPage();
    });
    return;
  }

  if (!(await isSignedIn())) {
    banner('Google Calendar isn’t connected.', 'Connect', () => chrome.runtime.openOptionsPage());
    return;
  }

  // Show cached data instantly, then refresh if it's more than a minute old.
  if (!view.updatedAt || Date.now() - view.updatedAt > 60000) await doRefresh();
}

async function doRefresh() {
  const btn = $('refresh');
  btn.classList.add('spin');
  try {
    await refreshAll();
    render(await loadView());
  } catch (e) {
    banner(esc(e.message), 'Settings', () => chrome.runtime.openOptionsPage());
  } finally {
    btn.classList.remove('spin');
  }
}

$('refresh').onclick = doRefresh;
$('settings').onclick = () => chrome.runtime.openOptionsPage();
main().then(() => updateBadge()).catch((e) => banner(esc(e.message), 'Settings', () => chrome.runtime.openOptionsPage()));
