// Fake family so you can try the extension before connecting Google Calendar.
const min = (n) => new Date(Date.now() + n * 60000).toISOString();

export function demoFamily() {
  return [
    { id: 'd1', name: 'Mom', calendarId: 'mom@example.com', color: '#ec4899' },
    { id: 'd2', name: 'Dad', calendarId: 'dad@example.com', color: '#6366f1' },
    { id: 'd3', name: 'Emma', calendarId: 'emma', color: '#14b8a6' },
    { id: 'd4', name: 'Jack', calendarId: 'jack', color: '#f97316' },
    { id: 'd5', name: 'Grandma', calendarId: 'grandma@example.com', color: '#8b5cf6' },
  ];
}

export function demoCache() {
  return {
    d1: { access: 'details', events: [
      { title: 'Dentist appointment', start: min(-20), end: min(25), location: 'Bright Smiles Dental' },
      { title: 'Pick up Jack', start: min(150), end: min(170) },
    ] },
    d2: { access: 'details', events: [
      { title: 'Team standup', start: min(40), end: min(55), location: 'Zoom' },
    ] },
    d3: { access: 'details', events: [
      { title: 'Soccer practice', start: min(-80), end: min(6), location: 'Riverside Park field 2' },
      { title: 'Piano lesson', start: min(90), end: min(135) },
    ] },
    d4: { access: 'freebusy', events: [
      { title: null, start: min(-30), end: min(95) },
    ] },
    d5: { access: 'details', events: [] },
  };
}
