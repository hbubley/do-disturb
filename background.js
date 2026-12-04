import { refreshAll, updateBadge, loadConfig } from './lib/store.js';

const ALARM = 'refresh';

async function schedule() {
  const { settings } = await loadConfig();
  await chrome.alarms.clear(ALARM);
  chrome.alarms.create(ALARM, { periodInMinutes: Math.max(1, Number(settings.refreshMinutes) || 5) });
  // Badge text depends on the clock, so recompute it every minute between fetches.
  chrome.alarms.create('badge', { periodInMinutes: 1 });
}

async function safeRefresh() {
  try { await refreshAll(); } catch (e) { console.warn('Refresh failed:', e); }
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await schedule();
  await safeRefresh();
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.runtime.onStartup.addListener(async () => {
  await schedule();
  await safeRefresh();
});

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) safeRefresh();
  if (a.name === 'badge') updateBadge().catch(() => {});
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'sync') return;
  if (changes.settings) await schedule();
  await safeRefresh();
});
