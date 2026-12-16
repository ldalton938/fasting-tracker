/* Fasting: a personal fasting timer.
   Local-first (localStorage). Optional sync to one JSON file in a private GitHub repo. */
'use strict';
(() => {

const H = 3600e3, MIN = 60e3, DAY = 864e5;
const DATA_KEY = 'ft.data.v1', PREFS_KEY = 'ft.prefs.v1', SYNC_KEY = 'ft.sync.v1';
const DEFAULT_REPO = 'moviemakerjapann-bit/fasting-data';
const DEFAULT_PATH = 'fasting-data.json';
const GOAL_PRESETS = [12, 14, 16, 18, 20, 24, 36, 48];
const SUBS_PATH = 'push-subscriptions.json';
// Public half of the key the alert job signs notifications with (the private half is a repo secret).
const VAPID_PUBLIC = 'BPch2AUs2kXtXiOvPwcf6M4md49a9e9ZiMIj1GI1wf3-R8qWw5Kp7t1sFiXVfWb-GNMB9pF75U0nZib1QzQ773U';
const RING_C = 2 * Math.PI * 104;
const VIEWS = ['dashboard', 'timer', 'workouts', 'settings', 'history', 'calories', 'steps', 'weight', 'workout'];
const DETAIL_VIEWS = ['history', 'calories', 'steps', 'weight', 'workout']; // opened from a card or button, not in the menu
const WORKOUTS_KEY = 'ft.workouts.v1', WORKOUTS_PATH = 'workouts.json', DRAFT_KEY = 'ft.wdraft.v1';
const HEALTH_KEY = 'ft.health.v1', HEALTH_PATH = 'health.json';
const APK_URL = 'https://github.com/moviemakerjapann-bit/fasting-tracker/releases/latest/download/fasting-health-sync.apk';
const COMPANION_PKG = 'app.fasting.healthsync';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- icons (Lucide-style paths, ISC licence) ---------- */
const ICONS = {
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9.5 2h5"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'cloud-check': '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
  'cloud-off': '<path d="m2 2 20 20"/><path d="M5.78 5.78A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.31-.19"/><path d="M21.53 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7 7 0 0 0 10 5.07"/>',
  refresh: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
  pencil: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  download: '<path d="M12 15V3M7 10l5 5 5-5M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  upload: '<path d="M12 3v12M17 8l-5-5-5 5M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  bell: '<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>',
  'bell-off': '<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M17 17H4a1 1 0 0 1-.74-1.67C4.59 13.96 6 12.5 6 8a6 6 0 0 1 .26-1.74"/><path d="m2 2 20 20"/><path d="M8.67 3.18A6 6 0 0 1 18 8c0 1.83.23 3.23.6 4.35"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  scale: '<path d="M6 3h12l3 18H3z"/><path d="M9.5 8.5a3.5 3.5 0 0 1 5 0"/><path d="m12 9 1.5-1.5"/>',
  dumbbell: '<path d="M14.4 14.4 9.6 9.6"/><path d="M18.66 21.49a2 2 0 1 1-2.83-2.83l-1.77 1.77a2 2 0 1 1-2.83-2.83l6.36-6.36a2 2 0 1 1 2.83 2.83l-1.77 1.77a2 2 0 1 1 2.83 2.83z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.4 12.77a2 2 0 1 1-2.83-2.83l1.77-1.77a2 2 0 1 1-2.83-2.83l2.83-2.83a2 2 0 1 1 2.83 2.83l1.77-1.77a2 2 0 1 1 2.83 2.83z"/>',
  minus: '<path d="M5 12h14"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  footprints: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v; // trusted strings only (icons)
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    n.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return n;
}

/* ---------- storage & data model ---------- */
function loadJSON(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ } }
const num = v => (typeof v === 'number' && Number.isFinite(v)) ? v : null;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const roundGoal = h => Math.round(clamp(h, 1, 168) * 60) / 60;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

function emptyData() {
  return { version: 1, settings: { defaultGoal: 16, streakHours: 16, alertHourBefore: false, stepsGoal: 10000, kcalTarget: 0, updatedAt: 0 }, fasts: [] };
}
function sanitizeFast(f) {
  if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !f.id) return null;
  const start = num(f.start);
  if (start == null) return null;
  const out = {
    id: f.id,
    start,
    end: f.end == null ? null : num(f.end),
    goal: roundGoal(num(f.goal) ?? 16),
    note: typeof f.note === 'string' ? f.note.slice(0, 500) : '',
    updatedAt: num(f.updatedAt) ?? 0,
  };
  if (f.deleted) out.deleted = true;
  return out;
}
function sanitizeData(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.fasts)) return null;
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  return normalize({
    settings: {
      defaultGoal: roundGoal(num(s.defaultGoal) ?? 16),
      streakHours: roundGoal(num(s.streakHours) ?? 16),
      alertHourBefore: s.alertHourBefore === true,
      stepsGoal: Math.round(clamp(num(s.stepsGoal) ?? 10000, 0, 100000)),
      kcalTarget: Math.round(clamp(num(s.kcalTarget) ?? 0, 0, 10000)),
      updatedAt: num(s.updatedAt) ?? 0,
    },
    fasts: raw.fasts.map(sanitizeFast).filter(Boolean),
  });
}
/* One canonical shape (fixed key order, fasts sorted) so two copies compare as strings. */
function normalize(d) {
  return {
    version: 1,
    settings: { defaultGoal: d.settings.defaultGoal, streakHours: d.settings.streakHours, alertHourBefore: !!d.settings.alertHourBefore, stepsGoal: d.settings.stepsGoal ?? 10000, kcalTarget: d.settings.kcalTarget ?? 0, updatedAt: d.settings.updatedAt },
    fasts: d.fasts.map(f => {
      const o = { id: f.id, start: f.start, end: f.end, goal: f.goal, note: f.note, updatedAt: f.updatedAt };
      if (f.deleted) o.deleted = true;
      return o;
    }).sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
}
const canon = d => JSON.stringify(normalize(d));
/* Last write wins per fast (and for settings). Ties are broken the same way on every device. */
function pickNewer(a, b) {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}
function mergeData(a, b) {
  const byId = new Map(a.fasts.map(f => [f.id, f]));
  for (const f of b.fasts) byId.set(f.id, byId.has(f.id) ? pickNewer(byId.get(f.id), f) : f);
  return normalize({ settings: pickNewer(a.settings, b.settings), fasts: [...byId.values()] });
}

let data = sanitizeData(loadJSON(DATA_KEY)) || emptyData();
let prefs = Object.assign({ theme: 'auto', display: 'elapsed', view: 'dashboard', deviceId: '', dashRange: 7 }, loadJSON(PREFS_KEY));
prefs.periods = Object.assign({ calories: 'day', steps: 'week', weight: 'month' }, prefs.periods);
const resumeWorkout = prefs.view === 'workout'; // reopen an unfinished workout after Android closed the app
if (DETAIL_VIEWS.includes(prefs.view)) prefs.view = resumeWorkout ? 'workouts' : 'dashboard';
const anchors = { calories: Date.now(), steps: Date.now(), weight: Date.now() };
let detailFrom = 'dashboard';
let sync = Object.assign({ apiBase: 'https://api.github.com', repo: DEFAULT_REPO, path: DEFAULT_PATH, token: '', lastSyncAt: 0, lastError: '' }, loadJSON(SYNC_KEY));
let syncState = 'off';

/* Daily steps and calories eaten, written to health.json by the Android companion app. Read-only here. */
function sanitizeHealth(raw) {
  if (!raw || typeof raw !== 'object' || !raw.days || typeof raw.days !== 'object') return null;
  const days = {};
  for (const [k, v] of Object.entries(raw.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
    const steps = num(v.steps), kcalIn = num(v.kcalIn), weightKg = num(v.weightKg);
    if (steps == null && kcalIn == null && weightKg == null) continue;
    const g = x => (num(x) == null ? null : Math.max(0, num(x)));
    days[k] = {
      steps: steps == null ? null : Math.round(steps),
      kcalIn: kcalIn == null ? null : Math.round(kcalIn),
      weightKg: weightKg == null || weightKg <= 0 ? null : weightKg,
      proteinG: g(v.proteinG), carbsG: g(v.carbsG), fatG: g(v.fatG),
    };
  }
  return { updatedAt: num(raw.updatedAt) || 0, days };
}
let health = sanitizeHealth(loadJSON(HEALTH_KEY));

/* Workouts: one pull, one push and one leg exercise (or two abs and one leg), sets of reps (planks: seconds). */
const EXERCISES = {
  pull: [['pull-classic', 'Classic pull-ups, legs straight'], ['pull-c2b', 'Chest-to-bar pull-ups, legs bent'],
    ['pull-wide', 'Wide-grip pull-ups, legs straight'], ['pull-ringrow', 'Incline ring rows']],
  push: [['push-classic', 'Classic push-ups'], ['push-parallette', 'Small parallette push-ups'], ['push-deficit-flat', 'Flat deficit push-ups'],
    ['push-deficit-incline', 'Incline deficit push-ups'], ['push-dips', 'Dips'], ['push-deficit-decline', 'Decline deficit push-ups'],
    ['push-deficit-pike', 'Deficit pike push-ups']],
  legs: [['legs-squat', 'Squats'], ['legs-reverse-lunge', 'Reverse lunges'], ['legs-hindu', 'Hindu squats'],
    ['legs-bulgarian', 'Bulgarian split squats'], ['legs-heel-elevated', 'Heel-elevated squats']],
  abs: [['abs-incline-obliques', 'Incline obliques'], ['abs-t2b', 'Toes to bar'], ['abs-knee-raises', 'Knee raises'],
    ['abs-lsit', 'L-sits'], ['abs-plank', 'Planks']],
};
const TIMED = new Set(['abs-plank', 'abs-lsit']); // held for time, entered in seconds
const EX_NAME = Object.fromEntries(Object.values(EXERCISES).flat());
const SLOTS = { standard: ['pull', 'push', 'legs'], abs: ['abs', 'abs', 'legs'] };
const SLOT_NAME = { pull: 'Pull', push: 'Push', legs: 'Legs', abs: 'Abs' };
const TYPE_NAME = { standard: 'Pull · Push · Legs', abs: 'Abs · Legs' };

function sanitizeExercise(e) {
  if (!e || typeof e !== 'object' || typeof e.key !== 'string' || !e.key) return null;
  return {
    slot: ['pull', 'push', 'legs', 'abs'].includes(e.slot) ? e.slot : 'legs',
    key: e.key,
    vestKg: Math.max(0, Math.round((num(e.vestKg) ?? 0) * 10) / 10),
    sets: (Array.isArray(e.sets) ? e.sets : []).map(num).filter(v => v != null && v > 0).map(Math.round).slice(0, 30),
  };
}
function sanitizeWorkout(w) {
  if (!w || typeof w !== 'object' || typeof w.id !== 'string' || !w.id) return null;
  const date = num(w.date);
  if (date == null) return null;
  const out = {
    id: w.id, date, type: w.type === 'abs' ? 'abs' : 'standard', paused: w.paused === true,
    note: typeof w.note === 'string' ? w.note.slice(0, 1000) : '',
    exercises: (Array.isArray(w.exercises) ? w.exercises : []).map(sanitizeExercise).filter(Boolean).slice(0, 6),
    updatedAt: num(w.updatedAt) ?? 0,
  };
  if (w.deleted) out.deleted = true;
  return out;
}
function normalizeWorkouts(d) {
  return {
    version: 1,
    workouts: d.workouts.map(w => {
      const o = { id: w.id, date: w.date, type: w.type, paused: w.paused, note: w.note,
        exercises: w.exercises.map(e => ({ slot: e.slot, key: e.key, vestKg: e.vestKg, sets: e.sets })), updatedAt: w.updatedAt };
      if (w.deleted) o.deleted = true;
      return o;
    }).sort((a, b) => a.date - b.date || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
}
function sanitizeWorkouts(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.workouts)) return null;
  return normalizeWorkouts({ workouts: raw.workouts.map(sanitizeWorkout).filter(Boolean) });
}
function mergeWorkouts(a, b) {
  const byId = new Map(a.workouts.map(w => [w.id, w]));
  for (const w of b.workouts) byId.set(w.id, byId.has(w.id) ? pickNewer(byId.get(w.id), w) : w);
  return normalizeWorkouts({ workouts: [...byId.values()] });
}
let wdata = sanitizeWorkouts(loadJSON(WORKOUTS_KEY)) || { version: 1, workouts: [] };
let draft = loadJSON(DRAFT_KEY);

const saveData = () => saveJSON(DATA_KEY, data);
const saveWorkouts = () => saveJSON(WORKOUTS_KEY, wdata);
const saveDraft = () => saveJSON(DRAFT_KEY, draft);
function commitWorkouts(fn) {
  fn();
  wdata = normalizeWorkouts(wdata);
  saveWorkouts();
  if (prefs.view === 'workouts') renderWorkouts();
  scheduleSync();
}
const liveWorkouts = () => wdata.workouts.filter(w => !w.deleted).sort((a, b) => b.date - a.date);
const savePrefs = () => saveJSON(PREFS_KEY, prefs);
const saveSync = () => saveJSON(SYNC_KEY, sync);

function commit(fn) {
  fn();
  data = normalize(data);
  saveData();
  renderAll();
  scheduleSync();
}
const liveFasts = () => data.fasts.filter(f => !f.deleted);
function activeFast() {
  let a = null;
  for (const f of liveFasts()) if (f.end == null && (!a || f.start > a.start)) a = f;
  return a;
}
const doneFasts = () => liveFasts().filter(f => f.end != null).sort((a, b) => b.end - a.end);
const findFast = id => data.fasts.find(f => f.id === id);
const nextStamp = prev => Math.max(Date.now(), (prev || 0) + 1);

/* ---------- actions ---------- */
function startFast(start = Date.now()) {
  if (activeFast()) return;
  commit(() => data.fasts.push({ id: uid(), start, end: null, goal: data.settings.defaultGoal, note: '', updatedAt: Date.now() }));
  const hint = pushSupported() && Notification.permission !== 'granted' && !prefs.alertHintShown;
  if (hint) { prefs.alertHintShown = true; savePrefs(); }
  toast(`Fast started. Goal: ${fmtHours(data.settings.defaultGoal)}`, hint ? { label: 'Get an alert', fn: () => go('settings') } : null);
}
function patchFast(id, patch) {
  commit(() => {
    const f = findFast(id);
    if (f) Object.assign(f, patch, { updatedAt: nextStamp(f.updatedAt) });
  });
}
function setSettings(patch) {
  commit(() => Object.assign(data.settings, patch, { updatedAt: nextStamp(data.settings.updatedAt) }));
}
function deleteFast(id) {
  patchFast(id, { deleted: true });
  toast('Fast deleted', { label: 'Undo', fn: () => patchFast(id, { deleted: false }) });
}

/* ---------- time helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const dfDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dfTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
const dfMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const dfWd = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dfWdNarrow = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' });
function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function addDays(ts, n) { const d = new Date(ts); d.setDate(d.getDate() + n); return startOfDay(d.getTime()); }
function dayKey(ts) { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function keyToTs(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
function toLocalInput(ts) { const d = new Date(ts); return `${dayKey(ts)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fromLocalInput(v) { if (!v) return null; const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null; }
function fmtClock(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
function fmtDur(ms) {
  const m = Math.floor(Math.max(0, ms) / MIN), h = Math.floor(m / 60);
  return h ? `${h}h ${pad(m % 60)}m` : `${m % 60}m`;
}
function fmtHours(h) {
  const whole = Math.floor(h), mins = Math.round((h - whole) * 60);
  return mins ? `${whole}h ${pad(mins)}m` : `${whole}h`;
}
function fmtWhen(ts) { // "Today, 20:15" / "Tue 15 Dec, 20:15"
  const d = startOfDay(ts), today = startOfDay(Date.now()), t = dfTime.format(ts);
  if (d === today) return `Today, ${t}`;
  if (d === addDays(today, -1)) return `Yesterday, ${t}`;
  if (d === addDays(today, 1)) return `Tomorrow, ${t}`;
  return `${dfDay.format(ts)}, ${t}`;
}
function fmtRel(ts) { // "12:15 tomorrow"
  const d = startOfDay(ts), today = startOfDay(Date.now()), t = dfTime.format(ts);
  if (d === today) return `${t} today`;
  if (d === addDays(today, 1)) return `${t} tomorrow`;
  if (d === addDays(today, -1)) return `${t} yesterday`;
  return `${t}, ${dfDay.format(ts)}`;
}
function ago(ts) {
  if (!ts) return 'never';
  const s = (Date.now() - ts) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return dfDay.format(ts);
}

/* ---------- streaks ----------
   A day counts when a fast reaches the streak threshold (X hours) on that day.
   A fast that keeps going past midnight also counts for every later day it covers,
   so a 36 h fast covers two days in a row. */
function streakInfo(now = Date.now()) {
  const X = data.settings.streakHours * H, days = new Set();
  for (const f of liveFasts()) {
    const end = f.end ?? now;
    if (end - f.start < X) continue;
    const last = startOfDay(end);
    for (let d = startOfDay(f.start + X), guard = 0; d <= last && guard < 400; d = addDays(d, 1), guard++) days.add(dayKey(d));
  }
  const today = startOfDay(now), todayDone = days.has(dayKey(today));
  let cur = 0;
  for (let d = todayDone ? today : addDays(today, -1); days.has(dayKey(d)); d = addDays(d, -1)) cur++;
  let best = 0, run = 0, prev = null;
  for (const k of [...days].sort()) {
    run = prev && dayKey(addDays(keyToTs(prev), 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { days, cur, best, todayDone };
}

/* ---------- rendering ---------- */
let reachedNotified = null;

function tick() {
  const now = Date.now(), f = activeFast();
  const fill = $('#ringFill'), label = $('#ringLabel'), time = $('#ringTime'), sub = $('#ringSub'), card = $('#timerCard');
  if (!f) {
    const g = data.settings.defaultGoal;
    card.classList.remove('is-reached');
    fill.style.strokeDashoffset = RING_C;
    fill.style.opacity = 0;
    label.textContent = 'Ready';
    time.textContent = prefs.display === 'remaining' ? fmtClock(g * H) : fmtClock(0);
    sub.textContent = `${fmtHours(g)} goal`;
    document.title = 'Fasting';
    return;
  }
  const goalMs = f.goal * H, elapsed = now - f.start, goalAt = f.start + goalMs, reached = elapsed >= goalMs;
  const p = clamp(elapsed / goalMs, 0, 1);
  card.classList.toggle('is-reached', reached);
  fill.style.opacity = p > 0 ? 1 : 0;
  fill.style.strokeDashoffset = RING_C * (1 - p);
  if (prefs.display === 'remaining') {
    if (reached) {
      label.textContent = 'Past goal';
      time.textContent = '+' + fmtClock(elapsed - goalMs);
      sub.textContent = `Reached at ${fmtRel(goalAt)}`;
    } else {
      label.textContent = 'Remaining';
      time.textContent = fmtClock(goalMs - elapsed);
      sub.textContent = `Goal at ${fmtRel(goalAt)}`;
    }
  } else {
    label.textContent = 'Elapsed';
    time.textContent = fmtClock(elapsed);
    sub.textContent = reached ? `Goal reached, +${fmtDur(elapsed - goalMs)}` : `${Math.floor(p * 100)}% of ${fmtHours(f.goal)}`;
  }
  $('#goalAtLabel').textContent = reached ? 'Goal reached' : 'Goal at';
  $('#goalAt').textContent = fmtWhen(goalAt);
  document.title = `${time.textContent} · Fasting`;
  if (reached && elapsed - goalMs < 5000 && reachedNotified !== f.id) {
    reachedNotified = f.id;
    toast(`Goal reached: ${fmtHours(f.goal)}`);
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }
}

function renderTimer() {
  const f = activeFast();
  document.body.classList.toggle('fasting', !!f);
  $$('[data-display]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.display === prefs.display)));
  if (!f) {
    const g = data.settings.defaultGoal, isPreset = GOAL_PRESETS.includes(g);
    $('#goalChips').replaceChildren(
      ...GOAL_PRESETS.map(h => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(h === g), onclick: () => setSettings({ defaultGoal: h }) }, `${h}h`)),
      el('button', { type: 'button', class: 'chip', 'aria-pressed': String(!isPreset), onclick: () => goalModal(g, v => setSettings({ defaultGoal: v })) }, isPreset ? 'Custom' : fmtHours(g)),
    );
  } else {
    $('#startedAt').textContent = fmtWhen(f.start);
    $('#goalVal').textContent = fmtHours(f.goal);
  }
}

function renderStreak() {
  const s = streakInfo(), X = data.settings.streakHours, today = startOfDay(Date.now());
  $('#streakNum').textContent = s.cur;
  $('#streakUnit').textContent = s.cur === 1 ? 'day' : 'days';
  $('#streakSub').textContent = `Current streak of days with a ${fmtHours(X)}+ fast`;
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i), on = s.days.has(dayKey(d));
    cells.push(el('div', { class: `wd${on ? ' on' : ''}${i === 0 ? ' today' : ''}`, title: `${dfDay.format(d)}: ${on ? 'counted' : 'not counted'}` },
      el('span', { class: 'dot', html: on ? icon('check') : '' }),
      el('span', {}, i === 0 ? 'Today' : dfWd.format(d))));
  }
  $('#weekDots').replaceChildren(...cells);
  $('#streakFoot').textContent = `Best streak: ${s.best} ${s.best === 1 ? 'day' : 'days'}. Today ${s.todayDone ? 'counts already' : 'is not counted yet'}.`;
}

function fastItem(f) {
  const now = Date.now(), end = f.end ?? now, dur = end - f.start, met = f.end != null && dur >= f.goal * H;
  const sameDay = startOfDay(f.start) === startOfDay(end);
  const range = f.end == null
    ? `${dfTime.format(f.start)} → now`
    : `${dfTime.format(f.start)} → ${sameDay ? '' : dfWd.format(f.end) + ' '}${dfTime.format(f.end)}`;
  const status = f.end == null
    ? el('span', { class: 'fi-goal live' }, 'In progress')
    : el('span', { class: `fi-goal${met ? ' met' : ''}`, html: met ? icon('check') : '' }, `Goal ${fmtHours(f.goal)}`);
  return el('button', { type: 'button', class: 'fast-item', onclick: () => (f.end == null ? go('timer') : editFastModal(f)) },
    el('div', { class: 'fi-left' },
      el('div', { class: 'fi-title' }, dfDay.format(f.start)),
      el('div', { class: 'fi-sub' }, range, f.note ? ` · ${f.note}` : '')),
    el('div', { class: 'fi-right' }, el('div', { class: 'fi-dur' }, fmtDur(dur)), status));
}

function renderRecent() {
  const list = doneFasts().slice(0, 3);
  $('#recentList').replaceChildren(...(list.length ? list.map(fastItem) : [el('p', { class: 'empty' }, 'Your finished fasts will show up here.')]));
}

function renderHistory() {
  const s = streakInfo(), now = Date.now();
  const last30 = doneFasts().filter(f => f.end >= now - 30 * DAY);
  const avg = last30.length ? last30.reduce((t, f) => t + (f.end - f.start), 0) / last30.length : 0;
  const tile = (label, value, unit) => el('div', { class: 'tile' }, el('div', { class: 'tile-label' }, label),
    el('div', { class: 'tile-value' }, value, unit ? el('span', { class: 'tile-unit' }, unit) : null));
  $('#tiles').replaceChildren(
    tile('Current streak', s.cur, s.cur === 1 ? 'day' : 'days'),
    tile('Best streak', s.best, s.best === 1 ? 'day' : 'days'),
    tile('Fasts, last 30 days', last30.length),
    tile('Average, last 30 days', avg ? fmtDur(avg) : '–'),
  );
  renderChart();
  const all = liveFasts().sort((a, b) => b.start - a.start);
  const out = [];
  let month = '';
  for (const f of all) {
    const m = dfMonth.format(f.start);
    if (m !== month) { month = m; out.push(el('h3', { class: 'month-head' }, m)); }
    out.push(fastItem(f));
  }
  $('#historyList').replaceChildren(...(out.length ? out : [el('p', { class: 'empty' }, 'No fasts yet. Start one from the Timer, or add a past fast.')]));
}

function barPath(x, base, w, h, r) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  const top = base - h;
  return `M${x},${base}V${top + r}A${r},${r} 0 0 1 ${x + r},${top}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${top + r}V${base}Z`;
}

/** One row per calendar day from `first` to `last` (inclusive, oldest first): longest fast that ended that day,
    steps, calories eaten, macros (grams), last weigh-in. */
function rowsBetween(first, last) {
  const now = Date.now(), fastByDay = new Map();
  for (const f of liveFasts()) {
    const end = f.end ?? now, k = dayKey(end), v = (end - f.start) / H;
    if (!fastByDay.has(k) || fastByDay.get(k).v < v) fastByDay.set(k, { v, live: f.end == null });
  }
  const rows = [];
  for (let d = startOfDay(first), guard = 0; d <= last && guard < 400; d = addDays(d, 1), guard++) {
    const k = dayKey(d), h = (health && health.days[k]) || {}, fz = fastByDay.get(k);
    rows.push({
      d, k, fast: fz ? fz.v : null, live: !!(fz && fz.live),
      steps: h.steps ?? null, kcal: h.kcalIn ?? null, weight: h.weightKg ?? null,
      p: h.proteinG ?? null, c: h.carbsG ?? null, f: h.fatG ?? null,
    });
  }
  return rows;
}
function dayRows(n) { const today = startOfDay(Date.now()); return rowsBetween(addDays(today, -(n - 1)), today); }

/* Macros: share of calories from protein (4 kcal/g), carbs (4 kcal/g) and fat (9 kcal/g). */
const MACROS = [
  { key: 'p', name: 'Protein', per: 4, cls: 'm-p' },
  { key: 'c', name: 'Carbs', per: 4, cls: 'm-c' },
  { key: 'f', name: 'Fat', per: 9, cls: 'm-f' },
];
/** Whole percentages that add up to 100 (each rounded down, leftover points to the largest remainders). */
function pct100(values) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return values.map(() => 0);
  const raw = values.map(v => (v / total) * 100), out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}
function macroSplit(p, c, f) {
  const kcal = [(p || 0) * 4, (c || 0) * 4, (f || 0) * 9];
  if (!kcal.some(v => v > 0)) return null;
  return { grams: [p || 0, c || 0, f || 0], kcal, pct: pct100(kcal) };
}
const fmtG = g => `${g >= 100 ? Math.round(g) : +g.toFixed(1)} g`;
const fmtKg = kg => `${kg.toFixed(1)} kg`;
const signed = (v, unit) => `${v > 0 ? '+' : v < 0 ? '\u2212' : '\u00b1'}${Math.abs(v).toFixed(1)} ${unit}`;
const nf = new Intl.NumberFormat('en-GB');
/** Axis ticks: one style per axis, compact (5k, 10k) only when the axis reaches 10,000. */
const compact = (v, top) => (top >= 10000 && v ? `${+(v / 1000).toFixed(1)}k` : nf.format(v));
function niceStep(max) {
  const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}
const hourStep = max => (max <= 24 ? 6 : max <= 48 ? 12 : max <= 96 ? 24 : 48);

/** Single-series column chart with an optional dashed reference line and a per-bar tooltip. */
function drawBars(box, o) {
  if (!box || !box.clientWidth) return;
  const W = box.clientWidth, Ht = box.clientHeight || 180, n = o.rows.length;
  const vals = o.rows.map(o.get);
  const maxV = Math.max(o.ref ? o.ref.v : 0, ...vals.map(v => v || 0), 1);
  const step = (o.step || niceStep)(maxV), top = Math.max(step, Math.ceil(maxV / step) * step);
  const labels = o.labels || dayLabels, when = o.when || (r => dfDay.format(r.d));
  const padL = 40, padR = 4, padT = 22, padB = labelLines(o.rows, labels) > 1 ? 40 : 24;
  const pw = W - padL - padR, ph = Ht - padT - padB, band = pw / n;
  const bw = Math.max(3, Math.min(24, band - (band > 14 ? 6 : 2)));
  const y = v => padT + ph * (1 - v / top);
  let svg = `<svg viewBox="0 0 ${W} ${Ht}" width="${W}" height="${Ht}" role="img" aria-label="${o.title}">`;
  for (let t = 0; t <= top; t += step) {
    svg += `<line class="c-grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="c-axis" x="${padL - 8}" y="${y(t)}" dy="0.32em" text-anchor="end">${o.axis(t, top)}</text>`;
  }
  o.rows.forEach((r, i) => {
    const v = vals[i], x = padL + band * i + (band - bw) / 2, cx = padL + band * i + band / 2;
    if (v > 0) svg += `<path class="c-bar ${o.cls}${o.live && o.live(r) ? ' live' : ''}" data-i="${i}" d="${barPath(x, y(0), bw, y(0) - y(v), Math.min(4, bw / 2))}"/>`;
    svg += axisLabels(labels(r, i, n), cx, Ht - padB, isNow(r));
  });
  if (o.ref && o.ref.v > 0) {
    svg += `<line class="c-ref" x1="${padL}" x2="${W - padR}" y1="${y(o.ref.v)}" y2="${y(o.ref.v)}"/>`;
    svg += `<text class="c-ref-label" x="${W - padR}" y="${y(o.ref.v) - 7}" text-anchor="end">${o.ref.label}</text>`;
  }
  o.rows.forEach((r, i) => {
    const v = vals[i];
    svg += `<rect class="c-hit" data-i="${i}" x="${padL + band * i}" y="${padT}" width="${band}" height="${ph + padB}" tabindex="0" role="img" aria-label="${when(r)}: ${v ? o.fmt(v) : o.empty}"/>`;
  });
  svg += '</svg><div class="tip" aria-hidden="true"></div>';
  box.innerHTML = svg;

  const tip = $('.tip', box);
  const show = i => {
    const r = o.rows[i], v = vals[i], note = o.note ? o.note(r, v) : '';
    tip.replaceChildren(el('strong', {}, v ? o.fmt(v) : o.empty), el('span', {}, when(r)), note ? el('span', {}, note) : '');
    tip.style.left = clamp(padL + band * i + band / 2, 70, W - 70) + 'px';
    tip.style.top = (v ? y(v) : y(0)) - 10 + 'px';
    tip.classList.add('show');
    $$('.c-bar', box).forEach(b => b.classList.toggle('hover', b.dataset.i === String(i)));
  };
  const hide = () => { tip.classList.remove('show'); $$('.c-bar', box).forEach(b => b.classList.remove('hover')); };
  $$('.c-hit', box).forEach(rc => {
    const i = +rc.dataset.i;
    rc.addEventListener('pointerenter', () => show(i));
    rc.addEventListener('pointerdown', () => show(i));
    rc.addEventListener('focus', () => show(i));
    rc.addEventListener('blur', hide);
  });
  box.onpointerleave = e => { if (e.pointerType !== 'touch') hide(); };
  box._hide = hide;
}

/** Default x labels for daily rows: weekday + date up to 14 days, else every 5th date. */
function dayLabels(r, i, n) {
  if (n <= 14) return [dfWdNarrow.format(r.d), String(new Date(r.d).getDate())];
  return (n - 1 - i) % 5 === 0 ? [String(new Date(r.d).getDate())] : null;
}
const labelLines = (rows, labels) => Math.max(1, ...rows.map((r, i) => (labels(r, i, rows.length) || []).length));
const isNow = r => (r.current != null ? r.current : r.k === dayKey(Date.now()));
function axisLabels(lines, cx, base, now) {
  if (!lines) return '';
  return lines.map((t, j) => `<text class="c-axis${now ? ' today' : ''}" x="${cx}" y="${base + 17 + j * 15}" text-anchor="middle">${t}</text>`).join('');
}

function fastChart(box, rows) {
  const X = data.settings.streakHours;
  drawBars(box, {
    rows, cls: 'fast', get: r => r.fast, live: r => r.live, step: hourStep,
    title: 'Longest fast that ended each day', axis: t => `${t}h`, fmt: v => fmtDur(v * H), empty: 'No fast',
    ref: { v: X, label: `Streak threshold ${fmtHours(X)}` },
    note: (r, v) => (r.live ? 'In progress' : v >= X ? 'Reached the threshold' : v ? 'Below the threshold' : ''),
  });
}
function renderChart() { fastChart($('#chart'), dayRows(14)); }

function latestWeight() {
  if (!health) return null;
  const keys = Object.keys(health.days).filter(k => health.days[k].weightKg != null).sort();
  return keys.length ? { k: keys[keys.length - 1], kg: health.days[keys[keys.length - 1]].weightKg } : null;
}

function renderDashboard() {
  const n = prefs.dashRange === 30 ? 30 : 7, st = data.settings, rows = dayRows(n), today = rows[n - 1];
  $$('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.range === n)));
  const f = activeFast(), lw = latestWeight();
  const tile = (ic, cls, value, unit, aria, view) => el('button', { class: 'tile dash-tile', type: 'button', 'aria-label': aria, onclick: () => openDetail(view) },
    el('span', { class: `tile-icon ${cls}`, html: icon(ic) }),
    el('div', { class: 'tile-value' }, String(value), unit ? el('span', { class: 'tile-unit' }, unit) : null));
  const fastNow = f ? fmtDur(Date.now() - f.start) : today.fast ? fmtDur(today.fast * H) : '–';
  const steps = today.steps != null ? nf.format(today.steps) : '–', kcal = today.kcal != null ? nf.format(today.kcal) : '–';
  $('#dashTiles').replaceChildren(
    tile('timer', 'fast', fastNow, '', `Fasting: ${fastNow}. Open fasting history`, 'history'),
    tile('footprints', 'steps', steps, '', `Steps today: ${steps}. Open steps`, 'steps'),
    tile('utensils', 'food', kcal, today.kcal != null ? 'kcal' : '', `Calories eaten today: ${kcal}. Open calories and macros`, 'calories'),
    tile('scale', 'weight', lw ? lw.kg.toFixed(1) : '–', lw ? 'kg' : '', `Weight: ${lw ? fmtKg(lw.kg) : 'none yet'}. Open weight`, 'weight'),
  );
  const src = $('#dashSource');
  src.textContent = health
    ? `Steps, food and weight from Samsung Health, updated ${ago(health.updatedAt)}.`
    : 'Steps, food and weight appear here once the phone app is connected (Settings → Steps & calories).';
  $('#dashConnect').hidden = !!health;
  fastChart($('#chartFast'), rows);
  drawBars($('#chartSteps'), {
    rows, cls: 'steps', get: r => r.steps, title: 'Steps per day', axis: compact, fmt: v => `${nf.format(v)} steps`, empty: 'No steps recorded',
    ref: st.stepsGoal ? { v: st.stepsGoal, label: `Goal ${nf.format(st.stepsGoal)}` } : null,
    note: (r, v) => (st.stepsGoal && v ? `${Math.floor((v / st.stepsGoal) * 100)}% of goal` : ''),
  });
  drawBars($('#chartFood'), {
    rows, cls: 'food', get: r => r.kcal, title: 'Calories eaten per day', axis: compact, fmt: v => `${nf.format(v)} kcal`, empty: 'No food logged',
    ref: st.kcalTarget ? { v: st.kcalTarget, label: `Target ${nf.format(st.kcalTarget)}` } : null,
    note: (r, v) => { const m = macroSplit(r.p, r.c, r.f); return m && v ? `P ${m.pct[0]}%, C ${m.pct[1]}%, F ${m.pct[2]}%` : ''; },
  });
  drawLine($('#chartWeight'), { rows, get: r => r.weight, title: 'Weight per day', empty: 'No weigh-in' });
  const cell = v => el('td', {}, v);
  $('#dashTable').replaceChildren(el('table', { class: 'dtable' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Day'), el('th', {}, 'Fasting'), el('th', {}, 'Steps'), el('th', {}, 'Calories eaten'), el('th', {}, 'Weight'))),
    el('tbody', {}, [...rows].reverse().map(r => el('tr', {},
      el('th', { scope: 'row' }, dfDay.format(r.d)),
      cell(r.fast ? fmtDur(r.fast * H) + (r.live ? ' so far' : '') : '–'),
      cell(r.steps != null ? nf.format(r.steps) : '–'),
      cell(r.kcal != null ? `${nf.format(r.kcal)} kcal` : '–'),
      cell(r.weight != null ? fmtKg(r.weight) : '–'))))));
}

/** Line chart for a sparse daily measurement (weight): points where measured, joined by a 2px line. */
function drawLine(box, o) {
  if (!box || !box.clientWidth) return;
  const W = box.clientWidth, Ht = box.clientHeight || 180, n = o.rows.length, vals = o.rows.map(o.get);
  const pts = vals.map((v, i) => [i, v]).filter(([, v]) => v != null);
  if (!pts.length) { box.innerHTML = `<p class="chart-empty">No weigh-ins in this period.</p>`; box._hide = null; return; }
  const minV = Math.min(...pts.map(p => p[1])), maxV = Math.max(...pts.map(p => p[1]));
  const span = Math.max(1, (maxV - minV) * 1.3), step = niceStep(span) || 0.5;
  const lo = Math.floor((minV - span * 0.12) / step) * step, hi = Math.ceil((maxV + span * 0.12) / step) * step;
  const labels = o.labels || dayLabels, when = o.when || (r => dfDay.format(r.d));
  const padL = 40, padR = 8, padT = 16, padB = labelLines(o.rows, labels) > 1 ? 40 : 24, pw = W - padL - padR, ph = Ht - padT - padB, band = pw / n;
  const x = i => padL + band * i + band / 2, y = v => padT + ph * (1 - (v - lo) / (hi - lo));
  const dec = step < 1 ? 1 : 0;
  let svg = `<svg viewBox="0 0 ${W} ${Ht}" width="${W}" height="${Ht}" role="img" aria-label="${o.title}">`;
  for (let t = lo; t <= hi + 1e-9; t += step) {
    svg += `<line class="c-grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="c-axis" x="${padL - 8}" y="${y(t)}" dy="0.32em" text-anchor="end">${t.toFixed(dec)}</text>`;
  }
  o.rows.forEach((r, i) => { svg += axisLabels(labels(r, i, n), x(i), Ht - padB, isNow(r)); });
  svg += `<line class="c-cross" x1="0" x2="0" y1="${padT}" y2="${padT + ph}" opacity="0"/>`;
  if (pts.length > 1) svg += `<path class="c-line" d="${pts.map(([i, v], j) => `${j ? 'L' : 'M'}${x(i)},${y(v)}`).join('')}"/>`;
  for (const [i, v] of pts) svg += `<circle class="c-dot" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="4.5"/>`;
  o.rows.forEach((r, i) => {
    const v = vals[i];
    svg += `<rect class="c-hit" data-i="${i}" x="${padL + band * i}" y="${padT}" width="${band}" height="${ph + padB}" tabindex="0" role="img" aria-label="${when(r)}: ${v != null ? fmtKg(v) : o.empty}"/>`;
  });
  svg += '</svg><div class="tip" aria-hidden="true"></div>';
  box.innerHTML = svg;
  const tip = $('.tip', box), cross = $('.c-cross', box);
  const show = i => {
    const r = o.rows[i], v = vals[i];
    const prev = pts.filter(([j]) => j < i).pop();
    tip.replaceChildren(el('strong', {}, v != null ? fmtKg(v) + (o.avgNote ? ' average' : '') : o.empty), el('span', {}, when(r)),
      v != null && prev ? el('span', {}, `${signed(v - prev[1], 'kg')} since ${when(o.rows[prev[0]])}`) : '');
    tip.style.left = clamp(x(i), 70, W - 70) + 'px';
    tip.style.top = (v != null ? y(v) : padT + ph / 2) - 12 + 'px';
    tip.classList.add('show');
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', '1');
    $$('.c-dot', box).forEach(d => d.classList.toggle('hover', d.dataset.i === String(i)));
  };
  const hide = () => { tip.classList.remove('show'); cross.setAttribute('opacity', '0'); $$('.c-dot', box).forEach(d => d.classList.remove('hover')); };
  $$('.c-hit', box).forEach(rc => {
    const i = +rc.dataset.i;
    rc.addEventListener('pointerenter', () => show(i));
    rc.addEventListener('pointerdown', () => show(i));
    rc.addEventListener('focus', () => show(i));
    rc.addEventListener('blur', hide);
  });
  box.onpointerleave = e => { if (e.pointerType !== 'touch') hide(); };
  box._hide = hide;
}

/* ---------- detail screens (opened from the Dashboard cards) ---------- */
const dfMonthNarrow = new Intl.DateTimeFormat('en-GB', { month: 'narrow' });
const dfMonthDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

function openDetail(view) {
  if (!DETAIL_VIEWS.includes(prefs.view)) detailFrom = prefs.view;
  if (anchors[view] != null) anchors[view] = Date.now();
  history.pushState({ detail: view }, '');
  go(view);
}
function closeDetail() {
  if (history.state && history.state.detail) history.back();
  else go(detailFrom || 'dashboard');
}
function rangeFor(view) {
  const a = new Date(startOfDay(anchors[view])), p = prefs.periods[view];
  if (p === 'day') return [a.getTime(), a.getTime()];
  if (p === 'week') { const first = addDays(a.getTime(), -((a.getDay() + 6) % 7)); return [first, addDays(first, 6)]; }
  if (p === 'month') return [new Date(a.getFullYear(), a.getMonth(), 1).getTime(), new Date(a.getFullYear(), a.getMonth() + 1, 0).getTime()];
  return [new Date(a.getFullYear(), 0, 1).getTime(), new Date(a.getFullYear(), 11, 31).getTime()];
}
function shiftDetail(view, dir) {
  const d = new Date(anchors[view]), p = prefs.periods[view];
  if (p === 'day') d.setDate(d.getDate() + dir);
  else if (p === 'week') d.setDate(d.getDate() + 7 * dir);
  else if (p === 'month') d.setMonth(d.getMonth() + dir, 1);
  else d.setFullYear(d.getFullYear() + dir, 0, 1);
  anchors[view] = Math.min(d.getTime(), Date.now());
  renderDetail(view);
}
function periodLabel(view, first, last) {
  const today = startOfDay(Date.now()), p = prefs.periods[view], now = first <= today && today <= last;
  if (p === 'day') return first === today ? `Today, ${dfDay.format(first)}` : first === addDays(today, -1) ? `Yesterday, ${dfDay.format(first)}` : dfDay.format(first);
  if (p === 'week') return `${now ? 'This week, ' : ''}${dfMonthDay.format(first)} – ${dfMonthDay.format(last)}`;
  if (p === 'month') return dfMonth.format(first);
  return String(new Date(first).getFullYear());
}
function periodUI(view, first, lastFull) {
  $$(`[data-periods="${view}"] [data-p]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === prefs.periods[view])));
  $(`#${view}Label`).textContent = periodLabel(view, first, lastFull);
  $(`[data-view="${view}"][data-shift="1"]`).disabled = lastFull >= startOfDay(Date.now());
}
function renderDetail(view) {
  if (view === 'calories') renderCalories();
  else if (view === 'workout') renderWorkoutEditor();
  else if (view === 'steps') renderSteps();
  else if (view === 'weight') renderWeight();
  else if (view === 'history') renderHistory();
}
/** One row per month of `year`: average steps per day with data, steps total, days at goal, average weight. */
function monthRows(year) {
  const today = startOfDay(Date.now()), goal = data.settings.stepsGoal, out = [];
  for (let m = 0; m < 12; m++) {
    const first = new Date(year, m, 1).getTime(), lastFull = new Date(year, m + 1, 0).getTime();
    const days = first > today ? [] : rowsBetween(first, Math.min(lastFull, today));
    const st = days.filter(r => r.steps != null), wt = days.filter(r => r.weight != null);
    const total = st.reduce((a, r) => a + r.steps, 0);
    out.push({
      d: first, k: `${year}-${pad(m + 1)}`, current: first <= today && today <= lastFull,
      steps: st.length ? total / st.length : null, stepsTotal: total, stepsDays: st.length,
      atGoal: goal ? st.filter(r => r.steps >= goal).length : null,
      weight: wt.length ? wt.reduce((a, r) => a + r.weight, 0) / wt.length : null, weighIns: wt.length,
    });
  }
  return out;
}
const monthLabels = r => [dfMonthNarrow.format(r.d)];
const monthWhen = r => dfMonth.format(r.d);
function summaryHead(label, value, unit, side) {
  return el('div', { class: 'cal-head' },
    el('div', {}, el('div', { class: 'tile-label' }, label), el('div', { class: 'cal-big' }, value, el('span', { class: 'tile-unit' }, unit))),
    el('div', { class: 'cal-side muted small' }, side.filter(Boolean).map(t => el('div', {}, t))));
}
function table(head, rows) {
  return el('table', { class: 'dtable' }, el('thead', {}, el('tr', {}, head.map(h => el('th', {}, h)))), el('tbody', {}, rows));
}

function renderSteps() {
  const v = 'steps', p = prefs.periods.steps, [first, lastFull] = rangeFor(v), today = startOfDay(Date.now()), last = Math.min(lastFull, today);
  periodUI(v, first, lastFull);
  const goal = data.settings.stepsGoal, days = rowsBetween(first, last), withData = days.filter(r => r.steps != null);
  const box = $('#stepsSummary');
  box.replaceChildren();
  if (!withData.length) box.append(el('p', { class: 'empty' }, 'No steps recorded in this period.'));
  else {
    const total = withData.reduce((a, r) => a + r.steps, 0), atGoal = goal ? withData.filter(r => r.steps >= goal).length : null;
    box.append(summaryHead('Average per day', nf.format(Math.round(total / withData.length)), 'steps', [
      `${nf.format(total)} steps in total`,
      goal ? `Goal of ${nf.format(goal)} reached on ${atGoal} of ${withData.length} ${withData.length === 1 ? 'day' : 'days'}` : null]));
  }
  const ref = goal ? { v: goal, label: `Goal ${nf.format(goal)}` } : null;
  if (p === 'year') {
    const months = monthRows(new Date(first).getFullYear());
    drawBars($('#chartStepsDetail'), { rows: months, cls: 'steps', get: r => r.steps, title: 'Average steps per day, by month', axis: compact,
      fmt: v => `${nf.format(Math.round(v))} a day`, empty: 'No steps recorded', labels: monthLabels, when: monthWhen, ref });
    $('#stepsTableTitle').textContent = 'Month by month';
    $('#stepsTable').replaceChildren(table(['Month', 'Per day', 'Total', 'At goal'],
      months.filter(r => r.stepsDays).reverse().map(r => el('tr', {}, el('th', { scope: 'row' }, dfMonth.format(r.d)),
        el('td', {}, nf.format(Math.round(r.steps))), el('td', {}, nf.format(r.stepsTotal)), el('td', {}, goal ? `${r.atGoal} of ${r.stepsDays} days` : '–')))));
  } else {
    drawBars($('#chartStepsDetail'), { rows: rowsBetween(first, lastFull), cls: 'steps', get: r => r.steps, title: 'Steps per day', axis: compact,
      fmt: v => `${nf.format(v)} steps`, empty: 'No steps recorded', ref, note: (r, val) => (goal && val ? `${Math.floor((val / goal) * 100)}% of goal` : '') });
    $('#stepsTableTitle').textContent = 'Day by day';
    $('#stepsTable').replaceChildren(table(['Day', 'Steps', 'Of goal'],
      [...days].reverse().map(r => el('tr', {}, el('th', { scope: 'row' }, dfDay.format(r.d)),
        el('td', {}, r.steps != null ? nf.format(r.steps) : '–'),
        el('td', {}, r.steps != null && goal ? `${Math.floor((r.steps / goal) * 100)}%` : '–')))));
  }
}

function renderWeight() {
  const v = 'weight', p = prefs.periods.weight, [first, lastFull] = rangeFor(v), today = startOfDay(Date.now()), last = Math.min(lastFull, today);
  periodUI(v, first, lastFull);
  const days = rowsBetween(first, last), w = days.filter(r => r.weight != null);
  const box = $('#weightSummary');
  box.replaceChildren();
  if (!w.length) box.append(el('p', { class: 'empty' }, 'No weigh-ins in this period.'));
  else {
    const latest = w[w.length - 1], kgs = w.map(r => r.weight);
    box.append(summaryHead(`Last weigh-in, ${dfDay.format(latest.d)}`, latest.weight.toFixed(1), 'kg', [
      w.length > 1 ? `${signed(latest.weight - w[0].weight, 'kg')} since ${dfDay.format(w[0].d)}` : null,
      w.length > 1 ? `Lowest ${fmtKg(Math.min(...kgs))}, highest ${fmtKg(Math.max(...kgs))}` : null,
      `${w.length} ${w.length === 1 ? 'weigh-in' : 'weigh-ins'}`]));
  }
  if (p === 'year') {
    const months = monthRows(new Date(first).getFullYear());
    drawLine($('#chartWeightDetail'), { rows: months, get: r => r.weight, title: 'Average weight by month', empty: 'No weigh-ins', labels: monthLabels, when: monthWhen, avgNote: true });
    $('#weightTableTitle').textContent = 'Month by month';
    const withW = months.filter(r => r.weighIns);
    $('#weightTable').replaceChildren(table(['Month', 'Average', 'Change', 'Weigh-ins'],
      withW.map((r, i) => el('tr', {}, el('th', { scope: 'row' }, dfMonth.format(r.d)), el('td', {}, fmtKg(r.weight)),
        el('td', {}, i ? signed(r.weight - withW[i - 1].weight, 'kg') : '–'), el('td', {}, String(r.weighIns)))).reverse()));
  } else {
    drawLine($('#chartWeightDetail'), { rows: rowsBetween(first, lastFull), get: r => r.weight, title: 'Weight per day', empty: 'No weigh-in' });
    $('#weightTableTitle').textContent = 'Weigh-ins';
    $('#weightTable').replaceChildren(table(['Day', 'Weight', 'Change'],
      w.map((r, i) => el('tr', {}, el('th', { scope: 'row' }, dfDay.format(r.d)), el('td', {}, fmtKg(r.weight)),
        el('td', {}, i ? signed(r.weight - w[i - 1].weight, 'kg') : '–'))).reverse()));
  }
}

function macroBar(split) {
  // Tall segmented bar: one block per macro, its share printed inside when it fits.
  return el('div', { class: 'mbar', role: 'img', 'aria-label': MACROS.map((m, i) => `${m.name} ${split.pct[i]}%`).join(', ') },
    MACROS.map((m, i) => split.pct[i] > 0
      ? el('div', { class: `mseg ${m.cls}`, style: `flex: ${split.kcal[i]} 1 0` }, split.pct[i] >= 9 ? `${split.pct[i]}%` : '')
      : null));
}

function renderCalories() {
  const [first, lastFull] = rangeFor('calories'), today = startOfDay(Date.now()), last = Math.min(lastFull, today);
  const st = data.settings, rows = rowsBetween(first, last), logged = rows.filter(r => r.kcal != null);
  periodUI('calories', first, lastFull);
  const isDay = prefs.periods.calories === 'day';
  const sum = k => logged.reduce((a, r) => a + (r[k] || 0), 0);
  const withMacros = logged.filter(r => (r.p || r.c || r.f));
  const split = macroSplit(sum('p'), sum('c'), sum('f'));
  const per = d => (d ? 1 / d : 0), avgDiv = isDay ? 1 : withMacros.length;
  const kcal = isDay ? (logged[0] ? logged[0].kcal : null) : (logged.length ? sum('kcal') / logged.length : null);

  const box = $('#calSummary');
  box.replaceChildren();
  if (kcal == null) {
    box.append(el('p', { class: 'empty' }, isDay ? 'No food logged on this day.' : 'No food logged in this period.'));
  } else {
    box.append(el('div', { class: 'cal-head' },
      el('div', {},
        el('div', { class: 'tile-label' }, isDay ? 'Calories eaten' : 'Average per logged day'),
        el('div', { class: 'cal-big' }, nf.format(Math.round(kcal)), el('span', { class: 'tile-unit' }, 'kcal'))),
      el('div', { class: 'cal-side muted small' },
        st.kcalTarget ? el('div', {}, `${Math.floor((kcal / st.kcalTarget) * 100)}% of your ${nf.format(st.kcalTarget)} kcal target`) : null,
        !isDay ? el('div', {}, `${logged.length} of ${rows.length} ${rows.length === 1 ? 'day' : 'days'} logged`) : null)));
    if (split) {
      box.append(macroBar(split));
      box.append(el('div', { class: 'mlegend' }, MACROS.map((m, i) => el('div', { class: 'mrow' },
        el('span', { class: `mkey ${m.cls}` }),
        el('span', { class: 'mname' }, m.name),
        el('span', { class: 'mval' }, `${fmtG(split.grams[i] * per(avgDiv))}${isDay ? '' : ' a day'}`),
        el('strong', { class: 'mpct' }, `${split.pct[i]}%`)))));
      box.append(el('p', { class: 'muted small cal-note' }, 'Share of calories from protein and carbs (4 kcal per gram) and fat (9 kcal per gram).'));
    } else {
      box.append(el('p', { class: 'muted small cal-note' }, 'Samsung Health has no protein, carbs or fat for these meals.'));
    }
  }

  $('#calChartCard').hidden = isDay;
  $('#calTableCard').hidden = isDay;
  if (isDay) return;
  $('#calLegend').replaceChildren(...MACROS.map(m => el('span', { class: 'lg' }, el('span', { class: `mkey ${m.cls}` }), m.name)),
    el('span', { class: 'lg' }, el('span', { class: 'mkey m-x' }), 'No macros'));
  drawStacked($('#chartMacros'), rowsBetween(first, lastFull), st.kcalTarget);
  const cell = v => el('td', {}, v);
  const mcell = (r, i) => {
    const m = macroSplit(r.p, r.c, r.f);
    return m ? el('td', {}, el('div', {}, `${m.pct[i]}%`), el('div', { class: 'sub' }, fmtG(m.grams[i]))) : cell('–');
  };
  $('#calTable').replaceChildren(el('table', { class: 'dtable' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Day'), el('th', {}, 'kcal'), ...MACROS.map(m => el('th', {}, m.name)))),
    el('tbody', {}, [...rows].reverse().map(r => el('tr', {},
      el('th', { scope: 'row' }, dfDay.format(r.d)),
      cell(r.kcal != null ? nf.format(r.kcal) : '–'),
      mcell(r, 0), mcell(r, 1), mcell(r, 2))))));
}

/** Stacked columns: each day's logged calories, split by macro share (protein at the bottom). */
function drawStacked(box, rows, target) {
  if (!box || !box.clientWidth) return;
  const W = box.clientWidth, Ht = box.clientHeight || 200, n = rows.length;
  const maxV = Math.max(target || 0, ...rows.map(r => r.kcal || 0), 1);
  const step = niceStep(maxV), top = Math.max(step, Math.ceil(maxV / step) * step);
  const padL = 40, padR = 4, padT = 22, padB = n > 14 ? 24 : 40, pw = W - padL - padR, ph = Ht - padT - padB, band = pw / n;
  const bw = Math.max(3, Math.min(24, band - (band > 14 ? 6 : 2))), y = v => padT + ph * (1 - v / top);
  let svg = `<svg viewBox="0 0 ${W} ${Ht}" width="${W}" height="${Ht}" role="img" aria-label="Calories eaten per day, split by macro">`;
  for (let t = 0; t <= top; t += step) {
    svg += `<line class="c-grid" x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="c-axis" x="${padL - 8}" y="${y(t)}" dy="0.32em" text-anchor="end">${compact(t, top)}</text>`;
  }
  rows.forEach((r, i) => {
    const x = padL + band * i + (band - bw) / 2, cx = padL + band * i + band / 2;
    if (r.kcal > 0) {
      const m = macroSplit(r.p, r.c, r.f);
      const parts = m ? MACROS.map((mm, j) => [mm.cls, (r.kcal * m.kcal[j]) / m.kcal.reduce((a, b) => a + b, 0)]).filter(p => p[1] > 0) : [['m-x', r.kcal]];
      let base = y(0);
      parts.forEach(([cls, v], j) => {
        const h = y(0) - y(v), gap = j ? 2 : 0, isTop = j === parts.length - 1, hh = Math.max(0, h - gap);
        const yb = base - gap;
        svg += isTop
          ? `<path class="c-seg ${cls}" data-i="${i}" d="${barPath(x, yb, bw, hh, Math.min(4, bw / 2))}"/>`
          : `<rect class="c-seg ${cls}" data-i="${i}" x="${x}" y="${yb - hh}" width="${bw}" height="${hh}"/>`;
        base = yb - hh;
      });
    }
    svg += axisLabels(dayLabels(r, i, n), cx, Ht - padB, isNow(r));
  });
  if (target > 0) {
    svg += `<line class="c-ref" x1="${padL}" x2="${W - padR}" y1="${y(target)}" y2="${y(target)}"/>`;
    svg += `<text class="c-ref-label" x="${W - padR}" y="${y(target) - 7}" text-anchor="end">Target ${nf.format(target)}</text>`;
  }
  rows.forEach((r, i) => {
    svg += `<rect class="c-hit" data-i="${i}" x="${padL + band * i}" y="${padT}" width="${band}" height="${ph + padB}" tabindex="0" role="img" aria-label="${dfDay.format(r.d)}: ${r.kcal != null ? nf.format(r.kcal) + ' kcal' : 'no food logged'}"/>`;
  });
  svg += '</svg><div class="tip" aria-hidden="true"></div>';
  box.innerHTML = svg;
  const tip = $('.tip', box);
  const show = i => {
    const r = rows[i], m = macroSplit(r.p, r.c, r.f);
    tip.replaceChildren(el('strong', {}, r.kcal != null ? `${nf.format(r.kcal)} kcal` : 'No food logged'), el('span', {}, dfDay.format(r.d)),
      ...(m ? MACROS.map((mm, j) => el('span', {}, `${mm.name} ${fmtG(m.grams[j])} · ${m.pct[j]}%`)) : []));
    tip.style.left = clamp(padL + band * i + band / 2, 80, W - 80) + 'px';
    tip.style.top = (r.kcal ? y(r.kcal) : y(0)) - 10 + 'px';
    tip.classList.add('show');
    $$('.c-seg', box).forEach(b => b.classList.toggle('hover', b.dataset.i === String(i)));
  };
  const hide = () => { tip.classList.remove('show'); $$('.c-seg', box).forEach(b => b.classList.remove('hover')); };
  $$('.c-hit', box).forEach(rc => {
    const i = +rc.dataset.i;
    rc.addEventListener('pointerenter', () => show(i));
    rc.addEventListener('pointerdown', () => show(i));
    rc.addEventListener('focus', () => show(i));
    rc.addEventListener('blur', hide);
  });
  box.onpointerleave = e => { if (e.pointerType !== 'touch') hide(); };
  box._hide = hide;
}

function healthSetupLink() {
  const d = encodeURIComponent(b64encode(JSON.stringify({ t: sync.token, r: sync.repo })));
  return `intent://setup?d=${d}#Intent;scheme=fastinghealth;package=${COMPANION_PKG};S.browser_fallback_url=${encodeURIComponent(APK_URL)};end`;
}
function renderHealthSettings() {
  const line = $('#healthLine');
  if (!line) return;
  const a = document.activeElement;
  if ($('#stepsGoalInput') !== a) $('#stepsGoalInput').value = data.settings.stepsGoal;
  if ($('#kcalTargetInput') !== a) $('#kcalTargetInput').value = data.settings.kcalTarget;
  const on = !!health;
  line.dataset.state = on ? 'ok' : 'off';
  line.innerHTML = icon(on ? 'cloud-check' : 'cloud-off');
  line.append(el('span', {}, on ? `Connected. Last update from your phone ${ago(health.updatedAt)}.` : 'Not connected yet.'));
  const android = /Android/i.test(navigator.userAgent);
  const btn = $('#connectHealthBtn');
  btn.hidden = !android || !syncReady();
  if (!btn.hidden) btn.href = healthSetupLink();
  $('#connectHint').textContent = !syncReady() ? 'Turn on sync above first.'
    : android ? 'Opens the phone app with everything filled in.' : 'Do this step on your phone, in the Fasting app.';
}
async function pullHealth() {
  const res = await gh('GET', `/repos/${sync.repo}/contents/${HEALTH_PATH}?t=${Date.now()}`);
  if (res.status === 404) {
    if (health) { health = null; localStorage.removeItem(HEALTH_KEY); renderHealthViews(); }
    return;
  }
  if (!res.ok) return; // keep the last copy
  const j = await res.json();
  let h = null;
  try { h = sanitizeHealth(JSON.parse(b64decode(j.content || ''))); } catch { /* ignore a broken file */ }
  if (!h) return;
  const changed = !health || health.updatedAt !== h.updatedAt;
  health = h;
  saveJSON(HEALTH_KEY, h);
  if (changed) renderHealthViews();
}
function renderHealthViews() {
  if (prefs.view === 'dashboard') renderDashboard();
  if (['calories', 'steps', 'weight'].includes(prefs.view)) renderDetail(prefs.view);
  if (prefs.view === 'settings') renderHealthSettings();
}

function renderSettings() {
  const a = document.activeElement;
  const setVal = (sel, v) => { const i = $(sel); if (i !== a) i.value = v; };
  setVal('#defaultGoalInput', +data.settings.defaultGoal.toFixed(2));
  setVal('#streakInput', +data.settings.streakHours.toFixed(2));
  setVal('#repoInput', sync.repo);
  setVal('#pathInput', sync.path);
  $('#tokenInput').placeholder = sync.token ? `Saved, ends in …${sync.token.slice(-4)}. Leave empty to keep it.` : 'github_pat_…';
  $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === prefs.theme)));
  for (const id of ['#syncNowBtn', '#disconnectBtn', '#copyLinkBtn']) $(id).hidden = !sync.token;
  renderSyncStatus();
  renderAlerts();
  renderHealthSettings();
}

const SYNC_UI = {
  off: ['cloud-off', 'Sync off'],
  syncing: ['refresh', 'Syncing…'],
  ok: ['cloud-check', 'Synced'],
  error: ['alert', 'Sync error'],
  offline: ['cloud-off', 'Offline'],
};
function renderSyncStatus() {
  const [ic, label] = SYNC_UI[syncState];
  const short = syncState === 'ok' ? `Synced ${ago(sync.lastSyncAt)}` : label;
  const detail = syncState === 'off' ? 'Sync is off. Set it up in Settings.'
    : (syncState === 'error' || syncState === 'offline') && sync.lastError ? `${label}: ${sync.lastError}` : short;
  for (const b of $$('[data-sync-btn]')) {
    b.dataset.state = syncState;
    b.innerHTML = icon(ic, syncState === 'syncing' ? 'spin' : '') + '<span class="sync-label"></span>';
    b.lastChild.textContent = short;
    b.title = detail;
    b.setAttribute('aria-label', detail);
  }
  const line = $('#syncLine');
  if (line) {
    line.dataset.state = syncState;
    line.innerHTML = icon(ic, syncState === 'syncing' ? 'spin' : '');
    line.append(el('span', {}, !sync.token ? 'Off. Your data is only on this device.'
      : syncState === 'ok' ? `On. Synced ${ago(sync.lastSyncAt)} with ${sync.repo}.` : detail));
  }
}

function renderAll() {
  renderTimer();
  tick();
  renderStreak();
  renderRecent();
  if (prefs.view === 'dashboard') renderDashboard();
  if (prefs.view === 'workouts') renderWorkouts();
  if (DETAIL_VIEWS.includes(prefs.view) && prefs.view !== 'workout') renderDetail(prefs.view); // never redraw a form being typed in
  if (prefs.view === 'settings') renderSettings();
  renderSyncStatus();
}

function go(view) {
  if (!VIEWS.includes(view)) view = 'dashboard';
  const detail = DETAIL_VIEWS.includes(view);
  if (!detail) detailFrom = view;
  prefs.view = view;
  savePrefs();
  document.body.dataset.view = view;
  const navView = detail ? detailFrom : view;
  $$('.nav-btn, .tab-btn').forEach(b => b.setAttribute('aria-current', b.dataset.nav === navView ? 'page' : 'false'));
  const backTo = { timer: 'IF', workouts: 'Workouts', settings: 'Settings' }[detailFrom] || 'Dashboard';
  $$('[data-back] span').forEach(sp => { sp.textContent = backTo; });
  if (view === 'workouts') renderWorkouts();
  if (view === 'dashboard') renderDashboard();
  if (detail) renderDetail(view);
  if (view === 'settings') renderSettings();
  window.scrollTo(0, 0);
}

/* ---------- theme ---------- */
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const effectiveTheme = () => (prefs.theme === 'auto' ? (mqDark.matches ? 'dark' : 'light') : prefs.theme);
function applyTheme() {
  const t = effectiveTheme();
  document.documentElement.dataset.theme = t;
  $('meta[name="theme-color"]').setAttribute('content', t === 'dark' ? '#0E0F11' : '#F3F1EC');
  for (const b of $$('[data-theme-toggle]')) {
    b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    const l = t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    b.title = l;
    b.setAttribute('aria-label', l);
  }
  $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === prefs.theme)));
}
function setTheme(t) { prefs.theme = t; savePrefs(); applyTheme(); }

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(msg, action) {
  const t = $('#toast');
  t.replaceChildren(el('span', {}, msg));
  if (action) t.append(el('button', { type: 'button', class: 'toast-btn', onclick: () => { hideToast(); action.fn(); } }, action.label));
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 3500);
}
function hideToast() { $('#toast').classList.remove('show'); }

/* ---------- modals ---------- */
const dlg = () => $('#dlg');
function openModal({ title, body, actions }) {
  const errEl = el('p', { class: 'modal-error', role: 'alert' });
  const err = msg => { errEl.textContent = msg; return false; };
  const form = el('form', { class: 'modal', novalidate: true });
  const foot = el('div', { class: 'modal-foot' });
  for (const a of actions) {
    const b = el('button', { type: a.submit ? 'submit' : 'button', class: `btn ${a.kind || 'btn-ghost'}${a.left ? ' push-right' : ''}` }, a.label);
    if (!a.submit) b.addEventListener('click', () => { if (!a.onClick || a.onClick(err, b) !== false) closeModal(); });
    foot.append(b);
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    errEl.textContent = '';
    const a = actions.find(x => x.submit);
    if (a.onClick(err) !== false) closeModal();
  });
  form.append(
    el('div', { class: 'modal-head' }, el('h2', {}, title), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', html: icon('x'), onclick: closeModal })),
    el('div', { class: 'modal-body' }, body), errEl, foot);
  dlg().replaceChildren(form);
  dlg().showModal();
}
function closeModal() { if (dlg().open) dlg().close(); }
const field = (label, input, hint) => el('label', { class: 'field' }, el('span', {}, label), input, hint ? el('small', {}, hint) : null);
function dtField(label, ts) {
  const input = el('input', { type: 'datetime-local', value: ts ? toLocalInput(ts) : '' });
  const orig = input.value;
  return { wrap: field(label, input), input, get: () => (input.value === orig && ts ? ts : fromLocalInput(input.value)) };
}
const goalInput = v => el('input', { type: 'number', min: 1, max: 168, step: 0.5, inputmode: 'decimal', value: +(+v).toFixed(2) });
function checkRange(st, en) {
  if (st == null) return 'Enter a start time.';
  if (en == null) return 'Enter an end time.';
  if (en <= st) return 'The end has to be after the start.';
  if (en > Date.now() + MIN) return "The end can't be in the future.";
  if (en - st > 14 * DAY) return 'That is longer than 14 days. Check the dates.';
  return null;
}
function checkGoal(v) { return v >= 1 && v <= 168 ? null : 'The goal has to be between 1 and 168 hours.'; }

function goalModal(current, onSave, title = 'Fasting goal') {
  const input = goalInput(current);
  const chips = el('div', { class: 'chips' });
  for (const h of GOAL_PRESETS) {
    chips.append(el('button', { type: 'button', class: 'chip', 'aria-pressed': String(h === current), onclick: e => {
      input.value = h;
      $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
    } }, `${h}h`));
  }
  input.addEventListener('input', () => $$('.chip', chips).forEach(c => c.setAttribute('aria-pressed', String(c.textContent === `${input.value}h`))));
  openModal({ title, body: [chips, field('Hours', input, 'Halves work too, like 16.5')], actions: [
    { label: 'Cancel' },
    { label: 'Save', kind: 'btn-primary', submit: true, onClick: err => {
      const v = parseFloat(input.value), bad = checkGoal(v);
      if (bad) return err(bad);
      onSave(roundGoal(v));
    } },
  ] });
}

function startTimeModal({ title, initial, submitLabel, onSave }) {
  const s = dtField('Started at', initial);
  openModal({ title, body: [s.wrap], actions: [
    { label: 'Cancel' },
    { label: submitLabel, kind: 'btn-primary', submit: true, onClick: err => {
      const st = s.get();
      if (st == null) return err('Enter a start time.');
      if (st > Date.now() + MIN) return err("The start can't be in the future.");
      if (Date.now() - st > 14 * DAY) return err('That is more than 14 days ago. Check the date.');
      onSave(st);
    } },
  ] });
}

function endModal() {
  const f = activeFast();
  if (!f) return;
  const e = dtField('Ended at', Date.now());
  const note = el('input', { type: 'text', maxlength: 200, placeholder: 'Optional', value: f.note });
  const summary = el('div', { class: 'summary' });
  const update = () => {
    const en = e.get() ?? Date.now(), dur = en - f.start, met = dur >= f.goal * H;
    summary.replaceChildren(
      el('div', { class: 'summary-dur' }, fmtDur(dur)),
      el('div', { class: `fi-goal${met ? ' met' : ''}`, html: met ? icon('check') : '' },
        met ? `Goal of ${fmtHours(f.goal)} reached` : `${fmtDur(f.goal * H - dur)} short of the ${fmtHours(f.goal)} goal`));
  };
  e.input.addEventListener('input', update);
  update();
  openModal({ title: 'End fast', body: [summary, e.wrap, field('Note', note)], actions: [
    { label: 'Keep going' },
    { label: 'End fast', kind: 'btn-primary', submit: true, onClick: err => {
      const en = e.get(), bad = checkRange(f.start, en);
      if (bad) return err(bad);
      patchFast(f.id, { end: en, note: note.value.trim() });
      const dur = en - f.start;
      toast(`Saved: ${fmtDur(dur)}${dur >= f.goal * H ? ', goal reached' : ''}`);
    } },
  ] });
}

function fastFormModal({ title, fast, submitLabel, onSave, onDelete }) {
  const s = dtField('Start', fast.start), e = dtField('End', fast.end);
  const g = goalInput(fast.goal);
  const note = el('input', { type: 'text', maxlength: 200, placeholder: 'Optional', value: fast.note || '' });
  const actions = [];
  if (onDelete) actions.push({ label: 'Delete', kind: 'btn-danger', left: true, onClick: (err, b) => {
    if (b.dataset.armed) { onDelete(); return; }
    b.dataset.armed = '1';
    b.textContent = 'Tap again to delete';
    return false;
  } });
  actions.push({ label: 'Cancel' }, { label: submitLabel, kind: 'btn-primary', submit: true, onClick: err => {
    const st = s.get(), en = e.get(), gv = parseFloat(g.value);
    const bad = checkRange(st, en) || checkGoal(gv);
    if (bad) return err(bad);
    onSave({ start: st, end: en, goal: roundGoal(gv), note: note.value.trim() });
  } });
  openModal({ title, body: [el('div', { class: 'field-row' }, s.wrap, e.wrap), field('Goal (hours)', g), field('Note', note)], actions });
}
function editFastModal(f) {
  fastFormModal({ title: 'Edit fast', fast: f, submitLabel: 'Save',
    onSave: patch => { patchFast(f.id, patch); toast('Fast updated'); },
    onDelete: () => deleteFast(f.id) });
}
function addPastModal() {
  const end = Math.floor(Date.now() / MIN) * MIN, goal = data.settings.defaultGoal;
  fastFormModal({ title: 'Add a past fast', fast: { start: end - goal * H, end, goal, note: '' }, submitLabel: 'Add',
    onSave: v => { commit(() => data.fasts.push({ id: uid(), ...v, updatedAt: Date.now() })); toast(`Added: ${fmtDur(v.end - v.start)}`); } });
}

/* ---------- GitHub sync ----------
   One JSON file in a repo. Read it, merge it with local data (per-fast last write wins),
   write it back if it changed. The sha makes GitHub refuse a write when the file changed
   in between; we then read and merge again. */
class SyncError extends Error { constructor(msg, kind = 'error') { super(msg); this.kind = kind; } }
const syncReady = () => !!(sync.token && sync.repo && sync.path);
const encPath = p => p.split('/').map(encodeURIComponent).join('/');
const deviceName = () => (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'phone' : 'computer');
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
async function gh(method, path, body) {
  try {
    return await fetch(sync.apiBase + path, {
      method,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${sync.token}`, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new SyncError(navigator.onLine ? "Couldn't reach GitHub. Will retry." : 'No connection. Will sync when back online.', 'offline');
  }
}
async function explain(res) {
  let msg = '';
  try { msg = (await res.json()).message || ''; } catch { /* no body */ }
  if (res.status === 401) return new SyncError('GitHub rejected the token. It may have expired: make a new one.');
  if (res.status === 403) {
    if (res.headers.get('x-ratelimit-remaining') === '0') return new SyncError('GitHub rate limit reached. Try again later.');
    return new SyncError('The token is missing a permission. It needs Contents: Read and write on this repository.');
  }
  if (res.status === 404) return new SyncError('Repository not found, or the token has no access to it.');
  return new SyncError(`GitHub error ${res.status}${msg ? `: ${msg}` : ''}`);
}
/* Two synced files: the fasting data (alerts read it too) and workouts. Same read-merge-write cycle for both. */
const DOCS = [
  { path: () => sync.path, get: () => data, set: d => { data = d; saveData(); }, sanitize: sanitizeData, normalize, merge: mergeData, msg: 'Update', what: 'Fasting data' },
  { path: () => WORKOUTS_PATH, get: () => wdata, set: d => { wdata = d; saveWorkouts(); }, sanitize: sanitizeWorkouts, normalize: normalizeWorkouts, merge: mergeWorkouts, msg: 'Workouts: update', what: 'workout data' },
];
async function ghRead(doc) {
  const res = await gh('GET', `/repos/${sync.repo}/contents/${encPath(doc.path())}?t=${Date.now()}`);
  if (res.status === 404) {
    const repo = await gh('GET', `/repos/${sync.repo}`);
    if (!repo.ok) throw await explain(repo);
    return null; // repo is there, file not created yet
  }
  if (!res.ok) throw await explain(res);
  const j = await res.json();
  let remote = null;
  try { remote = doc.sanitize(JSON.parse(b64decode(j.content || ''))); } catch { /* invalid */ }
  if (!remote) throw new SyncError(`${doc.path()} in the repository isn't valid ${doc.what}, so it was left untouched.`);
  return { sha: j.sha, data: remote };
}
async function ghWrite(doc, d, sha) {
  const content = b64encode(JSON.stringify(doc.normalize(d), null, 2) + '\n');
  const res = await gh('PUT', `/repos/${sync.repo}/contents/${encPath(doc.path())}`, { message: `${doc.msg} from ${deviceName()}`, content, ...(sha ? { sha } : {}) });
  if (res.ok) return true;
  if (res.status === 409) return false; // file changed since we read it
  if (res.status === 422) {
    const copy = res.clone();
    let msg = '';
    try { msg = (await copy.json()).message || ''; } catch { /* no body */ }
    if (/sha/i.test(msg)) return false;
  }
  throw await explain(res);
}
async function syncDoc(doc) {
  const same = (x, y) => JSON.stringify(doc.normalize(x)) === JSON.stringify(doc.normalize(y));
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await sleep(700 * attempt);
    const remote = await ghRead(doc);
    const merged = remote ? doc.merge(doc.get(), remote.data) : doc.normalize(doc.get());
    if (!same(merged, doc.get())) { doc.set(merged); renderAll(); }
    if (remote && same(merged, remote.data)) return;
    if (await ghWrite(doc, merged, remote && remote.sha)) return;
  }
  throw new SyncError('The file kept changing during sync. Try again.');
}

let syncBusy = false, syncQueued = false, syncTimer = 0;
function setSyncState(s) { syncState = s; renderSyncStatus(); }
function scheduleSync(delay = 1500) {
  if (!syncReady()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(), delay);
}
async function syncNow({ manual = false } = {}) {
  if (!syncReady()) { setSyncState('off'); if (manual) go('settings'); return false; }
  if (syncBusy) { syncQueued = true; return false; }
  syncBusy = true;
  setSyncState('syncing');
  try {
    for (const doc of DOCS) await syncDoc(doc);
    sync.lastSyncAt = Date.now();
    sync.lastError = '';
    saveSync();
    setSyncState('ok');
    pullHealth().catch(() => { /* steps/calories are optional */ });
    return true;
  } catch (e) {
    sync.lastError = e.message || String(e);
    saveSync();
    setSyncState(e.kind === 'offline' ? 'offline' : 'error');
    if (manual) toast(sync.lastError);
    return false;
  } finally {
    syncBusy = false;
    if (syncQueued) { syncQueued = false; scheduleSync(300); }
  }
}

function setupLink() {
  const o = { t: sync.token };
  if (sync.repo !== DEFAULT_REPO) o.r = sync.repo;
  if (sync.path !== DEFAULT_PATH) o.p = sync.path;
  return `${location.origin}${location.pathname}#setup=${encodeURIComponent(b64encode(JSON.stringify(o)))}`;
}
function qrSvg(text) {
  if (typeof window.qrcode !== 'function') return null;
  const q = window.qrcode(0, 'L');
  q.addData(text);
  q.make();
  const n = q.getModuleCount(), m = 4;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m},${r + m}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR code with the setup link"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function handleSetupLink() {
  const m = location.hash.match(/^#setup=(.+)$/);
  if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const o = JSON.parse(b64decode(decodeURIComponent(m[1])));
    if (!o.t) throw new Error('incomplete');
    Object.assign(sync, { repo: o.r || DEFAULT_REPO, path: o.p || DEFAULT_PATH, token: o.t, lastError: '' });
    saveSync();
    setTimeout(() => toast('Sync is set up on this device'), 400);
    return true;
  } catch {
    setTimeout(() => toast("That setup link didn't work"), 400);
    return false;
  }
}
function setupLinkModal() {
  const link = setupLink();
  const input = el('input', { type: 'text', readonly: true, value: link, class: 'mono' });
  const qr = qrSvg(link);
  openModal({ title: 'Set up another device', body: [
    el('p', { class: 'modal-text' }, 'Scan this with your phone camera and open it in Chrome. Sync turns on there by itself; then install the app from Chrome’s menu.'),
    qr ? el('div', { class: 'qr-wrap', html: qr }) : null,
    el('p', { class: 'modal-text warn' }, 'This code contains your token. Only scan it with your own devices.'),
    field('Or copy the link', input),
  ], actions: [
    { label: 'Close' },
    { label: 'Copy link', kind: 'btn-primary', submit: true, onClick: () => {
      input.select();
      (navigator.clipboard ? navigator.clipboard.writeText(input.value) : Promise.reject())
        .then(() => toast('Setup link copied'))
        .catch(() => { document.execCommand('copy'); toast('Setup link copied'); });
    } },
  ] });
}

/* ---------- alerts (Web Push) ----------
   This device subscribes to push messages and lists itself in push-subscriptions.json in the
   data repo. A scheduled GitHub job reads that list and sends the alerts. */
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64urlBytes(s) {
  const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}
async function updateSubs(mutate) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await gh('GET', `/repos/${sync.repo}/contents/${SUBS_PATH}?t=${Date.now()}`);
    let sha = null, file = { version: 1, subs: [] };
    if (res.ok) {
      const j = await res.json();
      sha = j.sha;
      try { const parsed = JSON.parse(b64decode(j.content || '')); if (parsed && Array.isArray(parsed.subs)) file = parsed; } catch { /* start fresh */ }
    } else if (res.status !== 404) throw await explain(res);
    mutate(file);
    const put = await gh('PUT', `/repos/${sync.repo}/contents/${SUBS_PATH}`, {
      message: `Alerts: update from ${deviceName()}`,
      content: b64encode(JSON.stringify(file, null, 2) + '\n'),
      ...(sha ? { sha } : {}),
    });
    if (put.ok) return;
    if (put.status !== 409 && put.status !== 422) throw await explain(put);
    await sleep(600 * (attempt + 1));
  }
  throw new SyncError('Could not save the alert settings. Try again.');
}
async function currentSub() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}
async function renderAlerts() {
  const line = $('#alertLine'), btn = $('#alertsBtn'), test = $('#testAlertBtn');
  if (!line) return;
  $('#hourBeforeInput').checked = !!data.settings.alertHourBefore;
  let state, text;
  if (!pushSupported()) { state = 'off'; text = "This browser can't receive alerts. On Android, use Chrome."; }
  else if (!syncReady()) { state = 'off'; text = 'Turn on sync first. Alerts are sent through your GitHub repository.'; }
  else if (Notification.permission === 'denied') { state = 'error'; text = 'Notifications are blocked for this app. Allow them in Chrome: site settings → Notifications.'; }
  else if (await currentSub() && Notification.permission === 'granted') { state = 'ok'; text = 'On for this device.'; }
  else { state = 'off'; text = 'Off on this device.'; }
  line.dataset.state = state;
  line.innerHTML = icon(state === 'ok' ? 'bell' : 'bell-off');
  line.append(el('span', {}, text));
  btn.hidden = !pushSupported() || !syncReady() || Notification.permission === 'denied';
  btn.textContent = state === 'ok' ? 'Turn off on this device' : 'Turn on alerts on this device';
  btn.className = `btn ${state === 'ok' ? 'btn-ghost' : 'btn-primary'}`;
  btn.dataset.on = state === 'ok' ? '1' : '';
  test.hidden = state !== 'ok';
}
async function toggleAlerts() {
  const btn = $('#alertsBtn');
  btn.disabled = true;
  try {
    if (!prefs.deviceId) { prefs.deviceId = uid(); savePrefs(); }
    if (btn.dataset.on) {
      const sub = await currentSub();
      if (sub) await sub.unsubscribe();
      await updateSubs(f => { f.subs = f.subs.filter(s => s.id !== prefs.deviceId && (!sub || s.endpoint !== sub.endpoint)); });
      toast('Alerts are off on this device');
    } else {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Notifications were not allowed'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription())
        || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlBytes(VAPID_PUBLIC) });
      const json = sub.toJSON();
      await updateSubs(f => {
        f.subs = f.subs.filter(s => s.id !== prefs.deviceId && s.endpoint !== json.endpoint);
        f.subs.push({ id: prefs.deviceId, device: deviceName(), endpoint: json.endpoint, keys: json.keys, addedAt: Date.now() });
      });
      toast('Alerts are on for this device');
    }
  } catch (e) {
    toast(e.message || "Couldn't change alerts");
  } finally {
    btn.disabled = false;
    renderAlerts();
  }
}
async function requestTestAlert() {
  try {
    await updateSubs(f => { f.testRequestedAt = Date.now(); });
    toast('Test sent. It arrives with the next check, usually within 15 minutes.');
  } catch (e) { toast(e.message); }
}

/* ---------- workouts ---------- */
const fmtSets = e => e.sets.map(v => (TIMED.has(e.key) ? `${v} s` : String(v))).join(' · ');
function lastFor(key, excludeId) {
  for (const w of liveWorkouts()) {
    if (w.id === excludeId) continue;
    const e = w.exercises.find(x => x.key === key);
    if (e) return { w, e };
  }
  return null;
}
function newDraft(type) {
  const last = liveWorkouts().find(w => w.type === type);
  const exercises = SLOTS[type].map((slot, i) => {
    const prev = last && last.exercises.filter(e => e.slot === slot)[slot === 'abs' ? i : 0];
    const n = prev ? prev.sets.length : 3;
    return { slot, key: prev ? prev.key : '', vestKg: prev && prev.vestKg ? String(prev.vestKg) : '', sets: Array(n).fill('') };
  });
  return { editId: null, date: Date.now(), type, paused: !!(last && last.paused), note: '', exercises };
}
function draftFrom(w) {
  const exercises = SLOTS[w.type].map((slot, i) => {
    const e = w.exercises.filter(x => x.slot === slot)[slot === 'abs' ? i : 0];
    return e ? { slot, key: e.key, vestKg: e.vestKg ? String(e.vestKg) : '', sets: e.sets.map(String) } : { slot, key: '', vestKg: '', sets: ['', '', ''] };
  });
  return { editId: w.id, date: w.date, type: w.type, paused: w.paused, note: w.note, exercises };
}
function openWorkout(w) {
  if (w) draft = draftFrom(w);
  else if (!draft || draft.editId) draft = newDraft(liveWorkouts()[0] ? liveWorkouts()[0].type : 'standard');
  saveDraft();
  if (!DETAIL_VIEWS.includes(prefs.view)) detailFrom = prefs.view;
  history.pushState({ detail: 'workout' }, '');
  go('workout');
}

function renderWorkouts() {
  const btn = $('#newWorkoutBtn');
  btn.lastChild.textContent = draft && !draft.editId ? 'Continue workout' : 'Log workout';
  const list = liveWorkouts(), out = [];
  let month = '';
  for (const w of list) {
    const m = dfMonth.format(w.date);
    if (m !== month) { month = m; out.push(el('h3', { class: 'month-head' }, m)); }
    out.push(el('button', { type: 'button', class: 'w-item', onclick: () => openWorkout(w) },
      el('div', { class: 'w-top' },
        el('span', { class: 'w-date' }, `${dfDay.format(w.date)}, ${dfTime.format(w.date)}`),
        el('span', { class: 'w-type' }, TYPE_NAME[w.type]),
        w.paused ? el('span', { class: 'w-badge' }, 'Paused reps') : null),
      w.exercises.map(e => el('div', { class: 'w-ex' },
        el('span', { class: `w-slot s-${e.slot}` }, SLOT_NAME[e.slot]),
        el('span', { class: 'w-name' }, EX_NAME[e.key] || e.key, e.vestKg ? el('span', { class: 'w-vest' }, ` +${e.vestKg} kg`) : null),
        el('span', { class: 'w-sets' }, fmtSets(e)))),
      w.note ? el('div', { class: 'w-note' }, w.note) : null));
  }
  $('#workoutList').replaceChildren(...(out.length ? out : [el('p', { class: 'empty' }, 'No workouts yet. Tap Log workout to add your first one.')]));
}

function renderWorkoutEditor() {
  const d = draft;
  if (!d) { go('workouts'); return; }
  $('#wTitle').textContent = d.editId ? 'Edit workout' : 'Log workout';
  $$('[data-wtype]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.wtype === d.type)));
  $('#wDate').value = toLocalInput(d.date);
  $('#wPausedRow').hidden = d.type !== 'standard';
  $('#wPaused').checked = !!d.paused;
  $('#wNote').value = d.note || '';
  const del = $('#wDelete');
  del.textContent = d.editId ? 'Delete' : 'Discard';
  delete del.dataset.armed;
  $('#wExercises').replaceChildren(...d.exercises.map((ex, i) => exerciseCard(ex, i)));
}

function exerciseCard(ex, idx) {
  const card = el('div', { class: 'card w-card' });
  const draw = () => {
    const timed = TIMED.has(ex.key), last = ex.key ? lastFor(ex.key, draft.editId) : null;
    const sel = el('select', { class: 'select', 'aria-label': `${SLOT_NAME[ex.slot]} exercise` },
      el('option', { value: '' }, 'Choose an exercise'),
      EXERCISES[ex.slot].map(([k, n]) => el('option', { value: k, selected: k === ex.key }, n)));
    sel.addEventListener('change', () => {
      ex.key = sel.value;
      const prev = ex.key ? lastFor(ex.key, draft.editId) : null;
      if (prev && ex.sets.every(v => !v)) ex.sets = Array(prev.e.sets.length).fill('');
      if (prev && !ex.vestKg && prev.e.vestKg) ex.vestKg = String(prev.e.vestKg);
      saveDraft();
      draw();
    });
    const setInputs = ex.sets.map((v, i) => {
      const inp = el('input', { type: 'number', class: 'set-input', inputmode: 'numeric', min: 0, step: 1, value: v,
        placeholder: last && last.e.sets[i] != null ? String(last.e.sets[i]) : '', 'aria-label': `Set ${i + 1} ${timed ? 'seconds' : 'reps'}` });
      inp.addEventListener('input', () => { ex.sets[i] = inp.value; saveDraft(); });
      return el('label', { class: 'set' }, el('span', {}, `Set ${i + 1}`), inp);
    });
    const addSet = el('button', { type: 'button', class: 'icon-btn set-btn', 'aria-label': 'Add a set', html: icon('plus'), onclick: () => {
      ex.sets.push(''); saveDraft(); draw(); const all = $$('.set-input', card); all[all.length - 1].focus();
    } });
    const removeSet = el('button', { type: 'button', class: 'icon-btn set-btn', 'aria-label': 'Remove the last set', html: icon('minus'), disabled: ex.sets.length <= 1, onclick: () => {
      ex.sets.pop(); saveDraft(); draw();
    } });
    const vest = ex.slot === 'abs' ? null : (() => {
      const inp = el('input', { type: 'number', class: 'vest-input', inputmode: 'decimal', min: 0, step: 0.5, value: ex.vestKg, placeholder: '0', 'aria-label': 'Vest weight in kg' });
      inp.addEventListener('input', () => { ex.vestKg = inp.value; saveDraft(); });
      return el('label', { class: 'vest' }, el('span', {}, 'Vest'), inp, el('span', { class: 'muted' }, 'kg'));
    })();
    const lastText = last ? `Last time, ${dfDay.format(last.w.date)}: ${fmtSets(last.e)}${last.e.vestKg ? `, vest ${last.e.vestKg} kg` : ''}${last.w.paused && ['push', 'pull'].includes(ex.slot) ? ', paused' : ''}` : '';
    card.replaceChildren(...[
      el('div', { class: 'w-card-head' }, el('span', { class: `w-slot s-${ex.slot}` }, SLOT_NAME[ex.slot]), vest),
      sel,
      el('div', { class: 'sets-head' }, el('span', {}, timed ? 'Seconds per set' : 'Reps per set'), el('span', { class: 'set-tools' }, removeSet, addSet)),
      el('div', { class: 'sets' }, setInputs),
      lastText ? el('p', { class: 'w-last' }, lastText) : null,
    ].filter(Boolean));
  };
  draw();
  return card;
}

function saveWorkout() {
  const d = draft;
  const typed = $('#wDate').value;
  const date = typed === toLocalInput(d.date) ? d.date : (fromLocalInput(typed) ?? d.date); // keep seconds unless edited
  if (date > Date.now() + 5 * MIN) return toast("The date can't be in the future");
  const exercises = d.exercises
    .map(ex => ({ slot: ex.slot, key: ex.key, vestKg: ex.slot === 'abs' ? 0 : Math.max(0, Math.round((parseFloat(ex.vestKg) || 0) * 10) / 10),
      sets: ex.sets.map(v => parseInt(v, 10)).filter(v => v > 0) }))
    .filter(ex => ex.key && ex.sets.length);
  if (!exercises.length) return toast('Pick an exercise and enter at least one set');
  const rec = { id: d.editId || uid(), date, type: d.type, paused: d.type === 'standard' && !!d.paused,
    note: (d.note || '').trim().slice(0, 1000), exercises, updatedAt: Date.now() };
  commitWorkouts(() => {
    const i = wdata.workouts.findIndex(w => w.id === rec.id);
    if (i >= 0) { rec.updatedAt = nextStamp(wdata.workouts[i].updatedAt); wdata.workouts[i] = rec; } else wdata.workouts.push(rec);
  });
  const skipped = d.exercises.filter(ex => ex.key && !ex.sets.some(v => parseInt(v, 10) > 0)).length;
  draft = null;
  localStorage.removeItem(DRAFT_KEY);
  toast(d.editId ? 'Workout updated' : skipped ? 'Workout saved (an exercise without sets was left out)' : 'Workout saved');
  closeDetail();
}
function deleteOrDiscardWorkout(btn) {
  if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = draft.editId ? 'Tap again to delete' : 'Tap again to discard'; return; }
  const id = draft.editId;
  draft = null;
  localStorage.removeItem(DRAFT_KEY);
  if (id) {
    commitWorkouts(() => { const w = wdata.workouts.find(x => x.id === id); if (w) Object.assign(w, { deleted: true, updatedAt: nextStamp(w.updatedAt) }); });
    toast('Workout deleted', { label: 'Undo', fn: () => commitWorkouts(() => { const w = wdata.workouts.find(x => x.id === id); if (w) { delete w.deleted; w.updatedAt = nextStamp(w.updatedAt); } }) });
  }
  closeDetail();
}

/* ---------- backup file ---------- */
function exportBackup() {
  const blob = new Blob([JSON.stringify({ ...normalize(data), workouts: normalizeWorkouts(wdata).workouts }, null, 2) + '\n'], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `fasting-backup-${dayKey(Date.now())}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function importBackup(file) {
  try {
    const raw = JSON.parse(await file.text()), incoming = sanitizeData(raw), inW = sanitizeWorkouts(raw);
    if (!incoming && !inW) throw new Error('invalid');
    const before = liveFasts().length, beforeW = liveWorkouts().length;
    if (incoming) commit(() => { data = mergeData(data, incoming); });
    if (inW) commitWorkouts(() => { wdata = mergeWorkouts(wdata, inW); });
    const added = liveFasts().length - before, addedW = liveWorkouts().length - beforeW;
    const parts = [added ? `${added} ${added === 1 ? 'fast' : 'fasts'}` : '', addedW ? `${addedW} ${addedW === 1 ? 'workout' : 'workouts'}` : ''].filter(Boolean);
    toast(parts.length ? `Imported ${parts.join(' and ')}` : 'Nothing new in that file');
  } catch {
    toast("That file isn't a Fasting backup");
  }
}

/* ---------- wiring ---------- */
function bind() {
  $$('[data-nav]').forEach(b => b.addEventListener('click', () => go(b.dataset.nav)));
  const setDisplay = d => { prefs.display = d; savePrefs(); renderTimer(); tick(); };
  $$('[data-display]').forEach(b => b.addEventListener('click', () => setDisplay(b.dataset.display)));
  $('#ringCenter').addEventListener('click', () => setDisplay(prefs.display === 'elapsed' ? 'remaining' : 'elapsed'));
  $('#startBtn').addEventListener('click', () => startFast());
  $('#startEarlierBtn').addEventListener('click', () => startTimeModal({
    title: 'When did you start?', initial: Math.floor((Date.now() - H) / MIN) * MIN, submitLabel: 'Start fast', onSave: st => startFast(st) }));
  $('#editStartBtn').addEventListener('click', () => {
    const f = activeFast();
    if (f) startTimeModal({ title: 'Edit start time', initial: f.start, submitLabel: 'Save', onSave: st => patchFast(f.id, { start: st }) });
  });
  $('#editGoalBtn').addEventListener('click', () => {
    const f = activeFast();
    if (f) goalModal(f.goal, v => patchFast(f.id, { goal: v }), 'Goal for this fast');
  });
  $('#endBtn').addEventListener('click', endModal);
  $('#addPastBtn').addEventListener('click', addPastModal);

  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => setTheme(effectiveTheme() === 'dark' ? 'light' : 'dark')));
  $$('[data-theme-set]').forEach(b => b.addEventListener('click', () => setTheme(b.dataset.themeSet)));
  mqDark.addEventListener('change', () => { if (prefs.theme === 'auto') applyTheme(); });

  $$('[data-sync-btn]').forEach(b => b.addEventListener('click', () => (syncReady() ? syncNow({ manual: true }) : go('settings'))));

  const hoursSetting = (sel, key) => $(sel).addEventListener('change', e => {
    const v = parseFloat(e.target.value);
    if (checkGoal(v)) { toast('Enter a number of hours between 1 and 168'); renderSettings(); return; }
    setSettings({ [key]: roundGoal(v) });
    toast('Saved');
  });
  hoursSetting('#defaultGoalInput', 'defaultGoal');
  hoursSetting('#streakInput', 'streakHours');
  const intSetting = (sel, key, max, what) => $(sel).addEventListener('change', e => {
    const v = Math.round(parseFloat(e.target.value));
    if (!(v >= 0 && v <= max)) { toast(`Enter a ${what} between 0 and ${nf.format(max)}`); renderHealthSettings(); return; }
    setSettings({ [key]: v });
    toast('Saved');
  });
  intSetting('#stepsGoalInput', 'stepsGoal', 100000, 'steps goal');
  intSetting('#kcalTargetInput', 'kcalTarget', 10000, 'calorie target');
  $$('[data-range]').forEach(b => b.addEventListener('click', () => { prefs.dashRange = +b.dataset.range; savePrefs(); renderDashboard(); }));
  $('#apkLink').href = APK_URL;
  $$('[data-periods] [data-p]').forEach(b => b.addEventListener('click', () => {
    const view = b.closest('[data-periods]').dataset.periods;
    prefs.periods[view] = b.dataset.p;
    savePrefs();
    anchors[view] = Date.now();
    renderDetail(view);
  }));
  $$('[data-shift]').forEach(b => b.addEventListener('click', () => shiftDetail(b.dataset.view, +b.dataset.shift)));
  $$('[data-back]').forEach(b => b.addEventListener('click', closeDetail));
  $$('[data-open]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.open)));
  $('#newWorkoutBtn').addEventListener('click', () => openWorkout(null));
  $$('[data-wtype]').forEach(b => b.addEventListener('click', () => {
    if (!draft || draft.type === b.dataset.wtype) return;
    const next = newDraft(b.dataset.wtype);
    draft = { ...next, editId: draft.editId, date: draft.date, note: draft.note };
    saveDraft();
    renderWorkoutEditor();
  }));
  $('#wDate').addEventListener('change', e => { const t = fromLocalInput(e.target.value); if (t && draft) { draft.date = t; saveDraft(); } });
  $('#wPaused').addEventListener('change', e => { if (draft) { draft.paused = e.target.checked; saveDraft(); } });
  $('#wNote').addEventListener('input', e => { if (draft) { draft.note = e.target.value; saveDraft(); } });
  $('#wSave').addEventListener('click', saveWorkout);
  $('#wDelete').addEventListener('click', e => deleteOrDiscardWorkout(e.currentTarget));
  window.addEventListener('popstate', () => { if (DETAIL_VIEWS.includes(prefs.view)) go(detailFrom || 'dashboard'); });

  $('#syncForm').addEventListener('submit', async e => {
    e.preventDefault();
    const repo = $('#repoInput').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    const path = $('#pathInput').value.trim().replace(/^\/+/, '') || DEFAULT_PATH;
    const token = $('#tokenInput').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast('The repository should look like owner/name');
    if (!token && !sync.token) return toast('Paste your access token first');
    Object.assign(sync, { repo, path, lastError: '' }, token ? { token } : {});
    saveSync();
    $('#tokenInput').value = '';
    renderSettings();
    if (await syncNow({ manual: true })) toast('Sync is on');
  });
  $('#syncNowBtn').addEventListener('click', () => syncNow({ manual: true }));
  $('#disconnectBtn').addEventListener('click', () => {
    sync.token = '';
    sync.lastError = '';
    saveSync();
    setSyncState('off');
    renderSettings();
    toast('Sync is off on this device. Your data stays here and in the repo.');
  });
  $('#copyLinkBtn').addEventListener('click', setupLinkModal);
  $('#alertsBtn').addEventListener('click', toggleAlerts);
  $('#testAlertBtn').addEventListener('click', requestTestAlert);
  $('#hourBeforeInput').addEventListener('change', e => { setSettings({ alertHourBefore: e.target.checked }); toast(e.target.checked ? 'You’ll also get an alert 1 hour before the goal' : 'Only the goal alert from now on'); });
  $('#exportBtn').addEventListener('click', exportBackup);
  $('#importInput').addEventListener('change', e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) importBackup(file);
  });

  dlg().addEventListener('click', e => { if (e.target === dlg()) closeModal(); });
  document.addEventListener('pointerdown', e => { $$('.chart-box').forEach(box => { if (box._hide && !box.contains(e.target)) box._hide(); }); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { renderAll(); scheduleSync(200); }
  });
  window.addEventListener('online', () => scheduleSync(200));
  window.addEventListener('hashchange', () => { // setup link opened while the app is already open
    if (handleSetupLink()) { setSyncState('ok'); renderAll(); syncNow(); }
  });
  window.addEventListener('storage', e => {
    if (e.key === DATA_KEY) { data = sanitizeData(loadJSON(DATA_KEY)) || data; renderAll(); }
    if (e.key === WORKOUTS_KEY) { wdata = sanitizeWorkouts(loadJSON(WORKOUTS_KEY)) || wdata; renderAll(); }
    if (e.key === SYNC_KEY) { sync = Object.assign(sync, loadJSON(SYNC_KEY)); renderSyncStatus(); }
  });
  let resizeRaf = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      if (prefs.view === 'dashboard') renderDashboard();
      if (DETAIL_VIEWS.includes(prefs.view) && prefs.view !== 'workout') renderDetail(prefs.view);
    });
  });
  $$('.chart-box').forEach(b => ro.observe(b));
  setInterval(() => { if (document.visibilityState === 'visible') scheduleSync(0); }, 3 * 60e3);
}

function startClock() {
  let n = 0;
  const loop = () => {
    tick();
    if (++n % 30 === 0) { renderSyncStatus(); renderStreak(); if (prefs.view === 'dashboard' && activeFast()) renderDashboard(); }
    setTimeout(loop, 1005 - (Date.now() % 1000));
  };
  loop();
}

function init() {
  $$('i[data-i]').forEach(i => { i.insertAdjacentHTML('afterend', icon(i.dataset.i)); i.remove(); });
  handleSetupLink();
  syncState = syncReady() ? (sync.lastError ? 'error' : 'ok') : 'off';
  applyTheme();
  bind();
  $('#syncHelp').open = !sync.token;
  go(prefs.view);
  if (resumeWorkout && draft) { detailFrom = 'workouts'; go('workout'); }
  renderAll();
  startClock();
  if (syncReady()) syncNow();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ });
  }
}

// Small hook for automated tests; changes nothing on its own.
window.__fasting = { syncNow, getData: () => data, getSync: () => sync, getHealth: () => health };

init();
})();
