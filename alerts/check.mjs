// Fasting alerts. Runs in GitHub Actions every ~5 minutes (GitHub may run it later than that).
// Reads the data repo, and sends a Web Push notification to every subscribed device when
// the current fast reaches its goal (and 1 hour before, if that option is on).
// State (which alerts were already sent) lives in alert-state.json in the data repo.
import webpush from 'web-push';

const H = 3600e3;
const env = process.env;
const API = env.API_BASE || 'https://api.github.com';
const REPO = env.DATA_REPO;
const DATA_PATH = 'fasting-data.json', SUBS_PATH = 'push-subscriptions.json', STATE_PATH = 'alert-state.json';

function gh(method, path, body) {
  return fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${env.DATA_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'fasting-alerts',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function readJSON(path) {
  const r = await gh('GET', `/repos/${REPO}/contents/${path}`);
  if (r.status === 404) return { sha: null, json: null };
  if (!r.ok) throw new Error(`reading ${path} failed: ${r.status} ${await r.text()}`);
  const j = await r.json();
  return { sha: j.sha, json: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')) };
}
async function writeJSON(path, json, sha, message) {
  const r = await gh('PUT', `/repos/${REPO}/contents/${path}`, {
    message,
    content: Buffer.from(JSON.stringify(json, null, 2) + '\n').toString('base64'),
    ...(sha ? { sha } : {}),
  });
  if (!r.ok) throw new Error(`writing ${path} failed: ${r.status} ${await r.text()}`);
}
function fmtHours(h) {
  const whole = Math.floor(h), mins = Math.round((h - whole) * 60);
  return mins ? `${whole}h ${String(mins).padStart(2, '0')}m` : `${whole}h`;
}

/** Pure decision step, so it can be tested without GitHub or a push service. */
export function dueAlerts({ data, subsFile, state, now, testInput }) {
  const out = [];
  const fasts = (data && Array.isArray(data.fasts)) ? data.fasts : [];
  const active = fasts.filter(f => !f.deleted && f.end == null).sort((a, b) => b.start - a.start)[0];
  if (active) {
    const goalAt = active.start + active.goal * H;
    const goalKey = `${active.id}:goal:${goalAt}`, hourKey = `${active.id}:1h:${goalAt}`;
    if (now >= goalAt && now - goalAt < 3 * H && !state.sent[goalKey]) {
      out.push({ key: goalKey, title: 'Goal reached', body: `Your ${fmtHours(active.goal)} fast is done. End it in the app, or keep going.`, tag: `goal-${active.id}` });
    } else if (data.settings && data.settings.alertHourBefore && active.goal > 1 && now >= goalAt - H && now < goalAt && !state.sent[hourKey]) {
      out.push({ key: hourKey, title: '1 hour to go', body: `One hour left on your ${fmtHours(active.goal)} fast.`, tag: `hour-${active.id}` });
    }
  }
  const requested = subsFile && subsFile.testRequestedAt;
  if (testInput || (requested && requested > (state.lastTest || 0) && now - requested < 6 * H)) {
    out.push({ key: null, test: requested || now, title: 'Test alert', body: 'Alerts work on this device.', tag: 'test' });
  }
  return out;
}

export async function run({ send = (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: 'high' }), now = Date.now() } = {}) {
  if (!env.DATA_TOKEN || !REPO) throw new Error('DATA_TOKEN and DATA_REPO must be set');
  if (env.VAPID_PRIVATE_KEY) webpush.setVapidDetails(env.APP_URL || 'https://github.com', env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

  const [data, subs, stateFile] = await Promise.all([readJSON(DATA_PATH), readJSON(SUBS_PATH), readJSON(STATE_PATH)]);
  const state = Object.assign({ sent: {}, lastTest: 0 }, stateFile.json);
  const subsFile = subs.json || { subs: [] };
  const list = Array.isArray(subsFile.subs) ? subsFile.subs : [];
  const due = dueAlerts({ data: data.json, subsFile, state, now, testInput: env.TEST_ALERT === 'true' });

  if (!due.length) { console.log('Nothing due.'); return { sent: 0 }; }
  if (!list.length) { console.log(`${due.length} alert(s) due, but no device has alerts turned on.`); return { sent: 0 }; }

  const gone = new Set();
  let sentCount = 0;
  for (const msg of due) {
    let ok = 0;
    for (const s of list) {
      try {
        const res = await send({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title: msg.title, body: msg.body, tag: msg.tag, url: env.APP_URL || './' }));
        console.log(`"${msg.title}" -> ${s.device || 'device'}: ${res && res.statusCode}`);
        ok++;
      } catch (e) {
        console.log(`"${msg.title}" -> ${s.device || 'device'}: failed ${e.statusCode || ''} ${e.body || e.message}`);
        if (e.statusCode === 404 || e.statusCode === 410) gone.add(s.endpoint); // subscription expired
      }
    }
    if (ok) {
      sentCount += ok;
      if (msg.key) state.sent[msg.key] = now;
      if (msg.test) state.lastTest = msg.test;
    }
  }
  for (const [k, t] of Object.entries(state.sent)) if (now - t > 7 * 24 * H) delete state.sent[k];
  await writeJSON(STATE_PATH, state, stateFile.sha, 'Alerts: record what was sent');
  if (gone.size) {
    try {
      await writeJSON(SUBS_PATH, { ...subsFile, subs: list.filter(s => !gone.has(s.endpoint)) }, subs.sha, 'Alerts: remove expired devices');
    } catch (e) { console.log('Could not prune expired devices (will retry next run):', e.message); }
  }
  return { sent: sentCount };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Never fail the run: a failing schedule would email you every 5 minutes.
  // Problems show up as annotations on the run, and as a sync error in the app.
  if (!env.DATA_TOKEN || !env.VAPID_PRIVATE_KEY) {
    console.log('::notice::Alerts are not configured yet (DATA_TOKEN / VAPID_PRIVATE_KEY secrets missing).');
  } else {
    run().catch(e => console.log(`::error::${e.message}`));
  }
}
