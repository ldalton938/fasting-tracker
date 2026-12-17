/* Habits: the maths behind the Habits tab, kept apart from the page so it can be tested on its own.
   It follows the rules of Loop Habit Tracker, so scores, streaks and "auto" days match a Loop export:
   - a habit is done N times in D days. When the target is met, the other days of that stretch
     count as done too ("auto" days, shown dimmed);
   - the score is a running average of how much of the target was met, so recent days weigh more;
   - a streak is a run of days that are done, by hand or auto.
   Days are numbered: whole days since 1970-01-01 on the calendar, with no time zone involved. */
'use strict';
(function (root) {

const DAY_MS = 864e5;
const pad2 = n => String(n).padStart(2, '0');
const fromYmd = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
function dn(key) { const [y, m, d] = key.split('-').map(Number); return fromYmd(y, m, d); }
function ymd(n) { const d = new Date(n * DAY_MS); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
function dkey(n) { const [y, m, d] = ymd(n); return `${y}-${pad2(m)}-${pad2(d)}`; }
const weekday = n => (((n + 4) % 7) + 7) % 7; // 0 = Sunday
function todayDn(now = Date.now()) { const d = new Date(now); return fromYmd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
const monthLength = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function bucketStart(n, unit, firstWeekday = 0) {
  const [y, m] = ymd(n);
  switch (unit) {
    case 'week': return n - ((weekday(n) - firstWeekday + 7) % 7);
    case 'month': return fromYmd(y, m, 1);
    case 'quarter': return fromYmd(y, Math.floor((m - 1) / 3) * 3 + 1, 1);
    case 'year': return fromYmd(y, 1, 1);
    default: return n;
  }
}
function nextBucket(start, unit) {
  const [y, m] = ymd(start);
  switch (unit) {
    case 'week': return start + 7;
    case 'month': return fromYmd(y, m + 1, 1);
    case 'quarter': return fromYmd(y, m + 3, 1);
    case 'year': return fromYmd(y + 1, 1, 1);
    default: return start + 1;
  }
}

/* "Every day" is 1 in 1. A target of D in D days is the same thing. */
function normFreq(num, den) {
  num = Math.max(1, Math.round(num) || 1);
  den = Math.max(1, Math.round(den) || 1);
  if (num >= den) return [1, 1];
  return [num, den];
}
function freqLabel(num, den) {
  [num, den] = normFreq(num, den);
  if (num === den) return 'Every day';
  const month = den === 30 || den === 31;
  if (num === 1) return den === 7 ? 'Every week' : month ? 'Every month' : `Every ${den} days`;
  if (den === 7) return `${num} times per week`;
  if (month) return `${num} times per month`;
  return `${num} times in ${den} days`;
}

/* Day values after the frequency rule: 2 = done by hand, 1 = done because the target was met
   (auto), 0 = not done. `yes` lists the days done by hand, any order. `oldest` can stretch the
   range back (a day with only a note, for example). */
function computeEntries(yesDays, num, den, oldest = null) {
  [num, den] = normFreq(num, den);
  const yes = [...new Set(yesDays)].sort((a, b) => b - a); // newest first
  const intervals = [];
  // Every run of `num` hand-ticked days that fits inside `den` days opens a stretch of `den` days.
  for (let i = num - 1; i < yes.length; i++) {
    const begin = yes[i], center = yes[i - num + 1];
    let size = den;
    if (den === 30 || den === 31) { // "per month" follows the real month length
      const [y, m, d] = ymd(begin);
      size = d === monthLength(y, m) ? monthLength(...ymd(begin + 1)) : monthLength(y, m);
    }
    if (center - begin < size) intervals.push([begin, center, begin + size - 1]);
  }
  // Older stretches slide back so they don't overlap newer ones, which keeps streaks long.
  for (let i = 1; i < intervals.length; i++) {
    const cur = intervals[i], next = intervals[i - 1], gap = cur[2] - next[0];
    if (gap >= 0) {
      const shift = Math.min(cur[2] - cur[1], gap + 1);
      cur[0] -= shift;
      cur[2] -= shift;
    }
  }
  let from = yes.length ? yes[yes.length - 1] : null, to = yes.length ? yes[0] : null;
  if (oldest != null) { from = from == null ? oldest : Math.min(from, oldest); to = to == null ? oldest : Math.max(to, oldest); }
  for (const [b, , e] of intervals) { from = Math.min(from, b); to = Math.max(to, e); }
  if (from == null) return { from: null, to: null, vals: new Uint8Array(0) };
  const vals = new Uint8Array(to - from + 1);
  for (const [b, , e] of intervals) vals.fill(1, b - from, e - from + 1);
  for (const d of yes) vals[d - from] = 2;
  return { from, to, vals };
}
const valueOn = (c, day) => (c.from == null || day < c.from || day > c.to ? 0 : c.vals[day - c.from]);

/* One score per day from the first entry to `today`, between 0 and 1. */
function computeScores(c, num, den, today) {
  [num, den] = normFreq(num, den);
  const from = c.from == null ? today : Math.min(c.from, today);
  const out = new Float64Array(today - from + 1);
  if (c.from == null) return { from, values: out };
  const freq = num / den, mult = Math.pow(0.5, Math.sqrt(freq) / 13);
  let need = num, win = den;
  if (freq < 1) { need *= 2; win *= 2; } // a wider window smooths out irregular weeks
  let rolling = 0, prev = 0;
  for (let i = 0; i < out.length; i++) {
    const day = from + i;
    if (valueOn(c, day) === 2) rolling++;
    if (day - win >= from && valueOn(c, day - win) === 2) rolling--;
    prev = prev * mult + Math.min(1, rolling / need) * (1 - mult);
    out[i] = prev;
  }
  return { from, values: out };
}
const scoreOn = (s, day) => (day < s.from || day >= s.from + s.values.length ? 0 : s.values[day - s.from]);

function computeStreaks(c, today) {
  const list = [];
  if (c.from == null) return list;
  const last = Math.min(c.to, today);
  let start = null;
  for (let day = c.from; day <= last; day++) {
    if (valueOn(c, day) >= 1) { if (start === null) start = day; }
    else if (start !== null) { list.push({ start, end: day - 1, len: day - start }); start = null; }
  }
  if (start !== null) list.push({ start, end: last, len: last - start + 1 });
  return list;
}
/* The longest ones (newer first on a tie), listed newest first. */
function bestStreaks(list, limit = 10) {
  return list.slice().sort((a, b) => b.len - a.len || b.end - a.end).slice(0, limit).sort((a, b) => b.end - a.end);
}

/* Hand-ticked days per month and weekday: Map(first day of the month → [Sun..Sat counts]). */
function weekdayCounts(yesDays) {
  const map = new Map();
  for (const d of yesDays) {
    const ms = bucketStart(d, 'month');
    if (!map.has(ms)) map.set(ms, [0, 0, 0, 0, 0, 0, 0]);
    map.get(ms)[weekday(d)]++;
  }
  return map;
}
/* How many Sundays, Mondays… a month has. */
function weekdaysInMonth(monthStartDn) {
  const [y, m] = ymd(monthStartDn), out = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < monthLength(y, m); i++) out[weekday(monthStartDn + i)]++;
  return out;
}

/* Buckets from the one holding `from` to the one holding `to`, oldest first. */
function buckets(from, to, unit, firstWeekday = 0) {
  const out = [];
  for (let b = bucketStart(from, unit, firstWeekday); b <= to; b = nextBucket(b, unit)) out.push(b);
  return out;
}
function groupScores(s, today, unit, firstWeekday = 0) {
  return buckets(s.from, today, unit, firstWeekday).map(b => {
    const end = Math.min(nextBucket(b, unit) - 1, today), start = Math.max(b, s.from);
    let sum = 0;
    for (let d = start; d <= end; d++) sum += scoreOn(s, d);
    return { start: b, value: end >= start ? sum / (end - start + 1) : 0 };
  });
}
function groupCounts(c, today, unit, firstWeekday = 0) {
  if (c.from == null) return [];
  return buckets(c.from, today, unit, firstWeekday).map(b => {
    const end = Math.min(nextBucket(b, unit) - 1, today);
    let n = 0;
    for (let d = Math.max(b, c.from); d <= end; d++) if (valueOn(c, d) === 2) n++;
    return { start: b, value: n };
  });
}

/* ---------- Loop Habit Tracker export (Settings → Export as CSV gives a .zip) ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/* Reads the files of a .zip. `want(name)` picks which ones to unpack. */
async function unzip(buffer, want = () => true) {
  const u8 = new Uint8Array(buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let end = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('not a zip file');
  const count = dv.getUint16(end + 10, true), td = new TextDecoder(), out = new Map();
  let p = dv.getUint32(end + 16, true);
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('damaged zip file');
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true), name = td.decode(u8.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/') || !want(name)) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = u8.subarray(start, start + size);
    if (method === 0) out.set(name, raw.slice());
    else if (method === 8) {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, new Uint8Array(await new Response(stream).arrayBuffer()));
    }
  }
  return out;
}

/* Loop's colours, in its order, as it writes them to the CSV. Unknown colours go to the nearest one. */
const LOOP_CSV_COLORS = ['#D32F2F', '#E64A19', '#F57C00', '#FF8F00', '#F9A825', '#AFB42B', '#7CB342', '#388E3C', '#00897B', '#00ACC1',
  '#039BE5', '#1976D2', '#303F9F', '#5E35B1', '#8E24AA', '#D81B60', '#5D4037', '#303030', '#757575', '#AAAAAA'];
function colorIndex(hex) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return 7;
  const c = rgb(hex);
  let best = 7, bestD = Infinity;
  LOOP_CSV_COLORS.forEach((h, i) => {
    const d = rgb(h).reduce((s, v, j) => s + (v - c[j]) ** 2, 0);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/* files: Map(path in the zip → text). Returns the habits in Loop's order, each with its days:
   [{ pos, name, question, color, num, den, archived, days: [{ day: 'YYYY-MM-DD', done, note }] }] */
function parseLoopExport(files) {
  const find = re => [...files.keys()].find(k => re.test(k));
  const habitsPath = find(/(^|\/)Habits\.csv$/);
  if (!habitsPath) throw new Error('Habits.csv is missing');
  const rows = parseCSV(files.get(habitsPath)), head = rows[0].map(h => h.trim());
  const col = name => head.indexOf(name);
  const get = (r, name) => (col(name) >= 0 ? (r[col(name)] || '').trim() : '');
  const allPath = habitsPath.replace(/Habits\.csv$/, 'Checkmarks.csv'); // all habits in one table, next to Habits.csv
  const allRows = files.has(allPath) ? parseCSV(files.get(allPath)) : null;
  const out = [];
  for (const r of rows.slice(1)) {
    const name = get(r, 'Name');
    if (!name) continue;
    const posText = get(r, 'Position'), pos = parseInt(posText, 10) || out.length + 1;
    const numeric = get(r, 'Type') && get(r, 'Type') !== 'YES_NO';
    const done = v => (numeric ? parseFloat(v) > 0 : v === 'YES_MANUAL');
    const days = [];
    const own = [...files.keys()].find(k => {
      const m = k.match(/(?:^|\/)(\d+) [^/]*\/Checkmarks\.csv$/);
      return m && parseInt(m[1], 10) === pos;
    });
    if (own) {
      const cr = parseCSV(files.get(own)), ch = cr[0].map(h => h.trim());
      const iD = ch.indexOf('Date'), iV = ch.indexOf('Value'), iN = ch.indexOf('Notes');
      for (const x of cr.slice(1)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(x[iD] || '')) continue;
        const v = (x[iV] || '').trim(), note = iN >= 0 ? (x[iN] || '').trim() : '';
        if (v === 'YES_AUTO' || (v === 'UNKNOWN' && !note)) continue; // auto days are worked out again here
        days.push({ day: x[iD], done: done(v), note });
      }
    } else if (allRows) { // older exports: one table, one column per habit, no notes
      const ci = allRows[0].map(h => h.trim()).indexOf(name);
      if (ci >= 0) for (const x of allRows.slice(1)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(x[0] || '') && done((x[ci] || '').trim())) days.push({ day: x[0], done: true, note: '' });
      }
    }
    out.push({
      pos, name: name.slice(0, 100), question: get(r, 'Question').slice(0, 200), color: colorIndex(get(r, 'Color')),
      num: parseInt(get(r, 'FrequencyNumerator'), 10) || 1, den: parseInt(get(r, 'FrequencyDenominator'), 10) || 1,
      archived: /^true$/i.test(get(r, 'Archived?')), days,
    });
  }
  return out.sort((a, b) => a.pos - b.pos);
}
async function readLoopZip(buffer) {
  const raw = await unzip(buffer, n => /(^|\/)(Habits|Checkmarks)\.csv$/.test(n));
  const td = new TextDecoder(), files = new Map();
  for (const [k, v] of raw) files.set(k, td.decode(v));
  return parseLoopExport(files);
}

const api = {
  dn, dkey, ymd, weekday, todayDn, monthLength, bucketStart, nextBucket, normFreq, freqLabel,
  computeEntries, valueOn, computeScores, scoreOn, computeStreaks, bestStreaks, weekdayCounts, weekdaysInMonth,
  buckets, groupScores, groupCounts, parseCSV, unzip, parseLoopExport, readLoopZip, colorIndex,
};
root.HabitsCore = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
