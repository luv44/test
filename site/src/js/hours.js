import { $ } from './state.js';
// [open, close] in minutes after midnight; day 0=Sun..6=Sat; null = closed. Close past midnight not used in this demo.
const H = { 0: [16 * 60, 21 * 60], 1: null, 2: [17 * 60, 22 * 60], 3: [17 * 60, 22 * 60], 4: [17 * 60, 22 * 60], 5: [17 * 60, 23 * 60], 6: [17 * 60, 23 * 60] };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ':00'} ${h >= 12 ? 'PM' : 'AM'}`; };
function nowNY() {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return { day: DAYS.indexOf(g('weekday')), min: (+g('hour')) * 60 + (+g('minute')) };
}
function text() {
  const { day, min } = nowNY();
  const t = H[day];
  if (t && min >= t[0] && min < t[1]) return `Open now · closes ${fmt(t[1])} (demo hours)`;
  if (t && min < t[0]) return `Closed · opens today ${fmt(t[0])} (demo hours)`;
  for (let i = 1; i <= 7; i++) { const d = (day + i) % 7; if (H[d]) return `Closed · opens ${i === 1 ? 'tomorrow' : DAYS[d]} ${fmt(H[d][0])} (demo hours)`; }
  return '';
}
export function initHours() {
  const el = $('#open-status'); if (!el) return;
  const u = () => { try { el.textContent = text(); } catch (e) { el.textContent = ''; } };
  u(); setInterval(u, 60000);
}
