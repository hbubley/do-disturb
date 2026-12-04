// Thin wrapper around the Google Calendar API using chrome.identity.
const API = 'https://www.googleapis.com/calendar/v3';

export function getToken(interactive = false) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (result) => {
      const err = chrome.runtime.lastError;
      const token = typeof result === 'string' ? result : result?.token;
      if (err || !token) reject(new Error(err?.message || 'Not signed in'));
      else resolve(token);
    });
  });
}

function removeCachedToken(token) {
  return new Promise((r) => chrome.identity.removeCachedAuthToken({ token }, r));
}

async function gfetch(url, opts = {}, interactive = false) {
  let token = await getToken(interactive);
  const run = (t) => fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${t}` } });
  let res = await run(token);
  if (res.status === 401) {
    await removeCachedToken(token);
    token = await getToken(interactive);
    res = await run(token);
  }
  return res;
}

export async function isSignedIn() {
  try { await getToken(false); return true; } catch { return false; }
}

export async function signIn() {
  await getToken(true);
}

export async function signOut() {
  try {
    const token = await getToken(false);
    await removeCachedToken(token);
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {});
  } catch { /* already signed out */ }
  if (chrome.identity.clearAllCachedAuthTokens) await chrome.identity.clearAllCachedAuthTokens();
}

// Your own primary calendar (its id is your email address).
export async function getMe() {
  const res = await gfetch(`${API}/calendars/primary`);
  if (!res.ok) throw new Error(`Google returned ${res.status}`);
  const c = await res.json();
  return { id: c.id, summary: c.summary };
}

// Every calendar in your Google Calendar sidebar: ones you own (e.g. a
// calendar you keep for a child) and ones other people have shared with you.
export async function listMyCalendars() {
  const out = [];
  let pageToken;
  do {
    const p = new URLSearchParams({ maxResults: '250' });
    if (pageToken) p.set('pageToken', pageToken);
    const res = await gfetch(`${API}/users/me/calendarList?${p}`);
    if (!res.ok) throw new Error(`Google returned ${res.status}`);
    const data = await res.json();
    out.push(...(data.items || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  // Skip holiday / birthday / week-number calendars.
  return out
    .filter((c) => !/#(holiday|contacts|weeknum)@group\.v\.calendar\.google\.com$/.test(c.id))
    .map((c) => ({
      id: c.id,
      name: c.summaryOverride || c.summary || c.id,
      color: c.backgroundColor,
      role: c.accessRole, // owner | writer | reader | freeBusyReader
      primary: !!c.primary,
    }));
}

function responseFor(event, calendarId) {
  const a = (event.attendees || []).find((x) => x.self || x.email?.toLowerCase() === calendarId.toLowerCase());
  return a?.responseStatus;
}

// Events from now through the end of tomorrow for one calendar.
// Falls back to the free/busy endpoint when only free/busy is shared.
export async function fetchCalendar(calendarId, now = new Date()) {
  const timeMin = now.toISOString();
  const endDay = new Date(now);
  endDay.setDate(endDay.getDate() + 1);
  endDay.setHours(23, 59, 59, 999);
  const timeMax = endDay.toISOString();

  const p = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
  const res = await gfetch(`${API}/calendars/${encodeURIComponent(calendarId)}/events?${p}`);

  if (res.ok) {
    const data = await res.json();
    const events = (data.items || [])
      .filter((e) => e.start?.dateTime && e.end?.dateTime) // ignore all-day events
      .filter((e) => e.status !== 'cancelled' && e.transparency !== 'transparent')
      .filter((e) => responseFor(e, calendarId) !== 'declined')
      .map((e) => ({
        title: e.summary || null,
        private: e.visibility === 'private' || e.visibility === 'confidential',
        start: e.start.dateTime,
        end: e.end.dateTime,
        location: e.location || null,
        tentative: responseFor(e, calendarId) === 'tentative' || e.status === 'tentative',
      }));
    return { access: data.accessRole === 'freeBusyReader' ? 'freebusy' : 'details', events };
  }

  if (res.status === 401) throw new Error('Not signed in');

  const fb = await gfetch(`${API}/freeBusy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin, timeMax, items: [{ id: calendarId }] }),
  });
  if (!fb.ok) return { access: 'none', events: [], reason: `HTTP ${fb.status}` };
  const data = await fb.json();
  const cal = data.calendars?.[calendarId];
  if (!cal || cal.errors?.length) return { access: 'none', events: [], reason: cal?.errors?.[0]?.reason || 'notFound' };
  return {
    access: 'freebusy',
    events: (cal.busy || []).map((b) => ({ title: null, start: b.start, end: b.end, location: null, tentative: false })),
  };
}
