// Turns a member's upcoming events into a simple status for display.
// States: free | busy | wrapping | tentative | quiet | unknown

export const STATE_COLORS = {
  free: '#22a06b',
  busy: '#e5484d',
  wrapping: '#f5a524',
  tentative: '#f5a524',
  quiet: '#9aa0a6',
  unknown: '#9aa0a6',
};

const WRAP_MINUTES = 10;

function toMin(hhmm) {
  const [h, m] = String(hhmm || '0:0').split(':').map(Number);
  return h * 60 + (m || 0);
}

export function inQuietHours(now, settings) {
  if (!settings?.quietEnabled) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  const s = toMin(settings.quietStart), e = toMin(settings.quietEnd);
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

export function summarize(result, now = new Date(), settings = {}) {
  if (!result || result.error) return { state: 'unknown', reason: result?.error || 'No data yet' };
  if (result.access === 'none') return { state: 'unknown', reason: 'Calendar not shared with you' };

  const events = result.events
    .map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) }))
    .filter((e) => e.end > now)
    .sort((a, b) => a.start - b.start);

  const current = events.filter((e) => e.start <= now && e.end > now);

  if (current.length) {
    // Follow back-to-back / overlapping events to find when they're really free.
    let until = new Date(Math.max(...current.map((e) => e.end)));
    let grew = true;
    while (grew) {
      grew = false;
      for (const e of events) {
        if (e.start <= until && e.end > until) { until = e.end; grew = true; }
      }
    }
    const now_ = [...current].sort((a, b) => b.start - a.start)[0];
    const minsLeft = Math.round((until - now) / 60000);
    let state = 'busy';
    if (minsLeft <= WRAP_MINUTES) state = 'wrapping';
    else if (current.every((e) => e.tentative)) state = 'tentative';
    const next = events.find((e) => e.start >= until) || null;
    return { state, current: now_, until, minsLeft, next, access: result.access };
  }

  const next = events.find((e) => e.start > now) || null;
  if (inQuietHours(now, settings)) return { state: 'quiet', next, access: result.access };
  return { state: 'free', next, freeUntil: next?.start || null, access: result.access };
}

export function fmtTime(d) {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function fmtDayTime(d, now = new Date()) {
  const sameDay = d.toDateString() === now.toDateString();
  const tmw = new Date(now); tmw.setDate(tmw.getDate() + 1);
  if (sameDay) return fmtTime(d);
  if (d.toDateString() === tmw.toDateString()) return `Tomorrow ${fmtTime(d)}`;
  return d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

function fmtDuration(mins) {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// One-line label shown under each name.
export function statusLine(s, now = new Date()) {
  switch (s.state) {
    case 'busy': return `Busy until ${fmtDayTime(s.until, now)}`;
    case 'tentative': return `Maybe busy until ${fmtDayTime(s.until, now)}`;
    case 'wrapping': return `Wrapping up · free in ${Math.max(1, s.minsLeft)} min`;
    case 'quiet': return 'Quiet hours';
    case 'unknown': return s.reason;
    case 'free': {
      if (!s.freeUntil) return 'Free';
      const mins = Math.round((s.freeUntil - now) / 60000);
      if (mins <= 120) return `Free for ${fmtDuration(Math.max(1, mins))}`;
      if (s.freeUntil.toDateString() === now.toDateString()) return `Free until ${fmtTime(s.freeUntil)}`;
      return 'Free for the rest of today';
    }
  }
  return '';
}

export function eventTitle(e, access) {
  if (e.title) return e.title;
  if (access === 'freebusy') return 'Busy';
  return e.private ? 'Private event' : '(No title)';
}
