// Shared storage + refresh logic used by the popup, options page and background worker.
import { fetchCalendar } from './google.js';
import { summarize } from './status.js';
import { demoFamily, demoCache } from './demo.js';

export const DEFAULT_SETTINGS = {
  refreshMinutes: 5,
  quietEnabled: false,
  quietStart: '22:00',
  quietEnd: '07:00',
  demo: false,
};

export const PALETTE = ['#6366f1', '#ec4899', '#14b8a6', '#f97316', '#8b5cf6', '#0ea5e9', '#84cc16', '#ef4444'];

export async function loadConfig() {
  const { family = [], settings = {} } = await chrome.storage.sync.get(['family', 'settings']);
  return { family, settings: { ...DEFAULT_SETTINGS, ...settings } };
}

export async function saveFamily(family) {
  await chrome.storage.sync.set({ family: family.map(({ _other, ...m }) => m) });
}

export async function saveSettings(settings) {
  await chrome.storage.sync.set({ settings });
}

export async function loadCache() {
  const { cache = {}, updatedAt = null } = await chrome.storage.local.get(['cache', 'updatedAt']);
  return { cache, updatedAt };
}

// Returns { family, settings, cache, updatedAt } – swapping in demo data when demo mode is on.
export async function loadView() {
  const cfg = await loadConfig();
  if (cfg.settings.demo) {
    return { family: demoFamily(), settings: cfg.settings, cache: demoCache(), updatedAt: Date.now(), demo: true };
  }
  return { ...cfg, ...(await loadCache()), demo: false };
}

export async function refreshAll() {
  const { family, settings } = await loadConfig();
  if (settings.demo) { await updateBadge(); return; }
  const now = new Date();
  const results = await Promise.allSettled(family.map((m) => m.calendarId ? fetchCalendar(m.calendarId, now) : Promise.resolve({ access: 'none', events: [] })));
  const cache = {};
  family.forEach((m, i) => {
    const r = results[i];
    cache[m.id] = r.status === 'fulfilled' ? r.value : { error: r.reason?.message || 'Could not load' };
  });
  await chrome.storage.local.set({ cache, updatedAt: Date.now() });
  await updateBadge();
}

export async function updateBadge() {
  const { family, settings, cache } = await loadView();
  if (!family.length) {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'Do Disturb – set up your family' });
    return;
  }
  const now = new Date();
  const free = family.filter((m) => summarize(cache[m.id], now, settings).state === 'free').length;
  await chrome.action.setBadgeText({ text: String(free) });
  await chrome.action.setBadgeBackgroundColor({ color: free ? '#22a06b' : '#6b7280' });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setTitle({ title: `Do Disturb – ${free} of ${family.length} free right now` });
}
