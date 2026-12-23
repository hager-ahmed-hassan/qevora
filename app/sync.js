// sync.js — the optional account: email + password sign-in, and progress that
// follows the person between devices.
//
// Nothing here runs unless someone signs in. The app keeps playing exactly as
// before, on the device, with no account at all.
//
// Talks to Supabase over plain fetch: /auth/v1 for the session, /rest/v1 for
// the one row per person in public.progress.

import { SUPABASE } from './config.js';

const SESSION_KEY = 'skillquest.session.v1';
const TABLE = 'progress';
const REFRESH_MARGIN_MS = 60 * 1000;

/** A failure the screens can name: code is a short key, detail is for logs. */
export class SyncError extends Error {
    constructor(code, detail) {
        super(code);
        this.name = 'SyncError';
        this.code = code;
        this.detail = detail || null;
    }
}

let session = readSession();

export function configured() {
    return Boolean(SUPABASE && SUPABASE.url && SUPABASE.key);
}

/** The signed-in person, or null. */
export function user() {
    return session && session.user ? session.user : null;
}

function readSession() {
    try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.access_token || !parsed.user || !parsed.user.id) return null;
        return parsed;
    } catch (err) {
        return null;
    }
}

function writeSession(next) {
    session = next || null;
    try {
        if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        else localStorage.removeItem(SESSION_KEY);
    } catch (err) {
        /* storage blocked: the session lasts this visit only */
    }
}

function keepSession(data) {
    if (!data || !data.access_token) return null;
    const expiresIn = Number(data.expires_in) || 3600;
    const next = {
        access_token: data.access_token,
        refresh_token: data.refresh_token || '',
        expires_at: Date.now() + expiresIn * 1000,
        user: {
            id: data.user && data.user.id ? data.user.id : '',
            email: data.user && data.user.email ? data.user.email : '',
        },
    };
    if (!next.user.id) return null;
    writeSession(next);
    return next;
}

/** Turn the server's words into the few cases the screens speak about. */
function codeFor(message, status) {
    const text = String(message || '').toLowerCase();
    if (status === 429) return 'slow';
    if (text.includes('invalid login') || text.includes('invalid credentials')) return 'credentials';
    if (text.includes('already registered') || text.includes('already been registered') || text.includes('user already exists')) return 'exists';
    if (text.includes('email not confirmed')) return 'confirm';
    if (text.includes('password should be') || text.includes('password is too')) return 'weak';
    if (status === 0 || status === 502 || status === 503 || status === 504) return 'offline';
    return 'unknown';
}

async function call(url, options) {
    let res;
    try {
        res = await fetch(url, options);
    } catch (err) {
        throw new SyncError('offline', err);
    }
    let data = null;
    try {
        data = await res.json();
    } catch (err) {
        data = null;
    }
    if (!res.ok) {
        const message = (data && (data.msg || data.message || data.error_description || data.error)) || '';
        throw new SyncError(codeFor(message, res.status), { status: res.status, message });
    }
    return data;
}

function authHeaders() {
    return { apikey: SUPABASE.key, 'Content-Type': 'application/json' };
}

/* ---------- Google ---------- */

/** True once the Google provider is configured for this project. */
export function googleEnabled() {
    return Boolean(SUPABASE.googleEnabled);
}

/** Send the browser to Google. Supabase brings it back with tokens. */
export function startGoogle(redirectTo) {
    const back = redirectTo || `${location.origin}${location.pathname}`;
    location.assign(`${SUPABASE.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`);
}

/**
 * On the way back from Google the tokens arrive in the address bar. Turn them
 * into a session, read who it is, and wipe the tokens out of the URL so a
 * reload or a shared link cannot replay them.
 */
export async function finishGoogle() {
    const raw = String(location.hash || '').replace(/^#/, '');
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const failed = params.get('error_description') || params.get('error');
    const access = params.get('access_token');
    if (!access && !failed) return null;
    try {
        history.replaceState(null, '', `${location.pathname}${location.search}`);
    } catch (err) {
        /* the address bar keeps the tokens; the session still works */
    }
    if (failed) throw new SyncError('google', failed);
    const expiresIn = Number(params.get('expires_in')) || 3600;
    const profile = await call(`${SUPABASE.url}/auth/v1/user`, {
        method: 'GET',
        headers: { apikey: SUPABASE.key, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    });
    if (!profile || !profile.id) throw new SyncError('unknown', 'no profile');
    writeSession({
        access_token: access,
        refresh_token: params.get('refresh_token') || '',
        expires_at: Date.now() + expiresIn * 1000,
        user: { id: profile.id, email: profile.email || '' },
    });
    return user();
}

/* ---------- the session ---------- */

export async function signUp(email, password) {
    const data = await call(`${SUPABASE.url}/auth/v1/signup`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
    });
    // With email confirmation on, signup returns a user but no session.
    return keepSession(data) ? user() : null;
}

export async function signIn(email, password) {
    const data = await call(`${SUPABASE.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email, password }),
    });
    const kept = keepSession(data);
    if (!kept) throw new SyncError('unknown', 'no session in response');
    return user();
}

export async function signOut() {
    const current = session;
    writeSession(null);
    if (!current || !current.access_token) return;
    try {
        await fetch(`${SUPABASE.url}/auth/v1/logout`, {
            method: 'POST',
            headers: Object.assign({ Authorization: `Bearer ${current.access_token}` }, authHeaders()),
        });
    } catch (err) {
        /* the local session is already gone, which is what matters */
    }
}

/** A usable session, refreshed when it is about to expire. */
export async function ensureSession() {
    if (!session) return null;
    if (session.expires_at && session.expires_at - Date.now() > REFRESH_MARGIN_MS) return session;
    if (!session.refresh_token) {
        writeSession(null);
        return null;
    }
    try {
        const data = await call(`${SUPABASE.url}/auth/v1/token?grant_type=refresh_token`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ refresh_token: session.refresh_token }),
        });
        const kept = keepSession(data);
        if (!kept) throw new SyncError('unknown', 'refresh without session');
        return kept;
    } catch (err) {
        if (err instanceof SyncError && err.code === 'offline') throw err;
        writeSession(null);
        return null;
    }
}

/* ---------- the row ---------- */

async function rest(path, options) {
    const current = await ensureSession();
    if (!current) throw new SyncError('signed-out');
    const opts = options || {};
    return call(`${SUPABASE.url}/rest/v1/${path}`, {
        method: opts.method || 'GET',
        headers: Object.assign(
            { Authorization: `Bearer ${current.access_token}`, 'Content-Type': 'application/json' },
            authHeaders(),
            opts.headers || {}
        ),
        body: opts.body,
    });
}

/** The progress stored for this person, or null when there is none yet. */
export async function pull() {
    const current = await ensureSession();
    if (!current) throw new SyncError('signed-out');
    const rows = await rest(`${TABLE}?select=state&user_id=eq.${encodeURIComponent(current.user.id)}`);
    if (!Array.isArray(rows) || !rows.length) return null;
    return rows[0].state || null;
}

/** Write this person's progress. Upsert on the primary key. */
export async function push(state) {
    const current = await ensureSession();
    if (!current) throw new SyncError('signed-out');
    await rest(`${TABLE}`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ user_id: current.user.id, state, updated_at: new Date().toISOString() }]),
    });
    return true;
}

/* ---------- merging ---------- */

function laterDate(a, b) {
    if (!a) return b || '';
    if (!b) return a;
    return String(a) > String(b) ? a : b;
}

function unionDone(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((id) => {
        // The earlier completion date wins: it is when it really happened.
        if (!out[id] || String(b[id]) < String(out[id])) out[id] = b[id];
    });
    return out;
}

function unionActivity(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((day) => {
        const mine = Number(out[day]) || 0;
        const theirs = Number(b[day]) || 0;
        out[day] = Math.max(mine, theirs);
    });
    return out;
}

function unionProof(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((id) => {
        const mine = out[id];
        const theirs = b[id];
        if (!mine) out[id] = theirs;
        else if (theirs && String(theirs.at || '') > String(mine.at || '')) out[id] = theirs;
    });
    return out;
}

function unionCustom(a, b) {
    const out = (a || []).slice();
    const index = new Map(out.map((skill) => [skill.id, skill]));
    (b || []).forEach((skill) => {
        if (!skill || !skill.id) return;
        const mine = index.get(skill.id);
        if (!mine) {
            out.push(skill);
            index.set(skill.id, skill);
            return;
        }
        // Same roadmap on both sides: keep whichever holds more work.
        const mineSize = (mine.stages || []).reduce((n, stage) => n + (stage.challenges || []).length, 0);
        const theirsSize = (skill.stages || []).reduce((n, stage) => n + (stage.challenges || []).length, 0);
        if (theirsSize > mineSize) {
            out[out.indexOf(mine)] = skill;
            index.set(skill.id, skill);
        }
    });
    return out;
}

function unionAch(a, b) {
    const out = Object.assign({}, a || {});
    Object.keys(b || {}).forEach((id) => {
        if (!out[id] || String(b[id]) < String(out[id])) out[id] = b[id];
    });
    return out;
}

function maxNumber(a, b) {
    const mine = Number(a);
    const theirs = Number(b);
    const one = Number.isFinite(mine) ? mine : 0;
    const two = Number.isFinite(theirs) ? theirs : 0;
    return Math.max(one, two);
}

function pickDaily(a, b) {
    const mine = a || {};
    const theirs = b || {};
    if (!theirs.date) return mine;
    if (!mine.date) return theirs;
    if (theirs.date === mine.date) return mine.doneAt ? mine : theirs;
    return String(theirs.date) > String(mine.date) ? theirs : mine;
}

/**
 * Join two copies of the same progress without losing anything either side
 * has: finished challenges, achievements, activity days and custom roadmaps
 * are unioned, XP and counters keep the higher number, and the newest daily
 * pick wins. Neither copy is mutated.
 */
export function merge(local, remote) {
    const a = local || {};
    const b = remote || {};
    const out = Object.assign({}, a);
    out.done = unionDone(a.done, b.done);
    out.ach = unionAch(a.ach, b.ach);
    out.activity = unionActivity(a.activity, b.activity);
    out.proof = unionProof(a.proof, b.proof);
    out.custom = unionCustom(a.custom, b.custom);
    out.xp = maxNumber(a.xp, b.xp);
    out.stats = {
        bosses: maxNumber(a.stats && a.stats.bosses, b.stats && b.stats.bosses),
        dailies: maxNumber(a.stats && a.stats.dailies, b.stats && b.stats.dailies),
        proofs: maxNumber(a.stats && a.stats.proofs, b.stats && b.stats.proofs),
    };
    out.freeze = {
        bridges: Object.assign({}, (b.freeze && b.freeze.bridges) || {}, (a.freeze && a.freeze.bridges) || {}),
    };
    out.daily = pickDaily(a.daily, b.daily);
    out.flags = {
        shared: Boolean((a.flags && a.flags.shared) || (b.flags && b.flags.shared)),
        imported: maxNumber(a.flags && a.flags.imported, b.flags && b.flags.imported),
    };
    out.lastActive = laterDate(a.lastActive, b.lastActive);
    // Language and sound stay with this device: they are not progress.
    out.lang = a.lang || b.lang || '';
    out.sound = a.sound !== false;
    return out;
}
