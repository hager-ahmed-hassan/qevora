// state.js — the model: progress, XP, levels, streaks, freezes, achievements.
// Pure functions over a plain object, so the same code runs against
// localStorage (standalone) or the viewer bridge (hosted).

export const STATE_KEY = 'skillquest.state.v1';
export const VERSION = 3;
const XP_STEP = 50;
const FREEZES_PER_WEEK = 1;
const BOSS_MULTIPLIER = 3;

export function emptyState() {
    return {
        v: VERSION,
        lang: '',
        sound: true,
        theme: 'system', // light | dark | system
        xp: 0,
        done: {}, // challengeId -> ISO date
        activity: {}, // 'YYYY-MM-DD' -> challenges finished that day
        proof: {}, // challengeId -> { text, at }
        custom: [], // skills the user built
        ach: {}, // achievement id -> ISO date
        freeze: { bridges: {} }, // 'YYYY-MM-DD' -> true, days forgiven
        daily: { date: '', id: '', doneAt: '' },
        stats: { bosses: 0, dailies: 0, proofs: 0 },
        flags: { shared: false, imported: 0 },
        lastActive: '',
    };
}

/** Repair anything missing or malformed, so an old save never breaks the app. */
export function normalize(raw) {
    const base = emptyState();
    if (!raw || typeof raw !== 'object') return base;
    const state = Object.assign(base, raw);
    state.v = VERSION;
    state.xp = Number.isFinite(state.xp) && state.xp > 0 ? Math.floor(state.xp) : 0;
    ['done', 'activity', 'proof', 'ach'].forEach((key) => {
        state[key] = state[key] && typeof state[key] === 'object' && !Array.isArray(state[key]) ? state[key] : {};
    });
    state.custom = Array.isArray(state.custom) ? state.custom.filter((s) => s && s.id && Array.isArray(s.stages)) : [];
    state.freeze = state.freeze && typeof state.freeze === 'object' ? state.freeze : { bridges: {} };
    state.freeze.bridges = state.freeze.bridges && typeof state.freeze.bridges === 'object' ? state.freeze.bridges : {};
    state.daily = state.daily && typeof state.daily === 'object' ? state.daily : { date: '', id: '', doneAt: '' };
    state.stats = Object.assign({ bosses: 0, dailies: 0, proofs: 0 }, state.stats || {});
    state.flags = Object.assign({ shared: false, imported: 0 }, state.flags || {});
    state.sound = state.sound !== false;
    state.theme = ['light', 'dark', 'system'].includes(state.theme) ? state.theme : 'system';
    state.lang = typeof state.lang === 'string' ? state.lang : '';
    return state;
}

/* ---------- dates ---------- */

export function dayKey(date) {
    const d = date || new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
}

export function parseDay(key) {
    const [y, m, d] = String(key).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date, delta) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + delta);
    return d;
}

/** ISO week key, so a freeze can be granted once per calendar week. */
export function weekKey(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - day + 3); // Thursday of this ISO week
    const firstThursday = new Date(d.getFullYear(), 0, 4);
    const shift = (firstThursday.getDay() + 6) % 7;
    firstThursday.setDate(firstThursday.getDate() - shift + 3);
    const week = 1 + Math.round((d - firstThursday) / (7 * 86400000));
    return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

/* ---------- levels ---------- */

export function xpForLevel(level) {
    return (XP_STEP * (level - 1) * level) / 2;
}

export function levelFor(xp) {
    let level = 1;
    while (xp >= xpForLevel(level + 1) && level < 99) level += 1;
    return level;
}

export function levelInfo(xp) {
    const level = levelFor(xp);
    const floor = xpForLevel(level);
    const next = xpForLevel(level + 1);
    const span = Math.max(1, next - floor);
    const into = Math.max(0, Math.min(span, xp - floor));
    return { level, floor, next, span, into, remaining: Math.max(0, next - xp), pct: into / span };
}

/* ---------- skills ---------- */

export function allSkills(state, seeded) {
    return (seeded || []).concat(state.custom || []);
}

export function findSkill(state, seeded, id) {
    return allSkills(state, seeded).find((skill) => skill.id === id) || null;
}

/** Every challenge of a skill, with its stage index and boss flag. */
export function flatChallenges(skill) {
    const out = [];
    (skill.stages || []).forEach((stage, index) => {
        const list = stage.challenges || [];
        list.forEach((challenge, i) => {
            out.push(
                Object.assign({}, challenge, {
                    // ids repeat inside a locale file, so every challenge gets a
                    // globally unique key: skill.stage.challenge
                    id: `${skill.id}.${stage.id}.${challenge.id}`,
                    rawId: challenge.id,
                    stageIndex: index,
                    stageId: stage.id,
                    skillId: skill.id,
                    isBoss: i === list.length - 1 && list.length > 1,
                })
            );
        });
    });
    return out;
}

export function findChallenge(state, seeded, challengeId) {
    for (const skill of allSkills(state, seeded)) {
        for (const challenge of flatChallenges(skill)) {
            if (challenge.id === challengeId) return { skill, challenge, isBoss: challenge.isBoss };
        }
    }
    return null;
}

export function challengeXp(challenge, isBoss) {
    const base = Number(challenge.xp) || 0;
    return isBoss ? base * BOSS_MULTIPLIER : base;
}

export function skillStats(state, skill) {
    const flat = flatChallenges(skill);
    const stages = (skill.stages || []).map((stage, index) => {
        const list = flat.filter((c) => c.stageIndex === index);
        const done = list.filter((c) => state.done[c.id]).length;
        return { total: list.length, done, complete: list.length > 0 && done === list.length };
    });
    const total = stages.reduce((sum, s) => sum + s.total, 0);
    const done = stages.reduce((sum, s) => sum + s.done, 0);
    const unlocked = stages.map((stage, index) => index === 0 || stages[index - 1].complete);
    return {
        stages,
        unlocked,
        total,
        done,
        pct: total ? done / total : 0,
        complete: total > 0 && done === total,
        started: done > 0,
    };
}

export function totalChallenges(state, seeded) {
    return allSkills(state, seeded).reduce((sum, skill) => sum + flatChallenges(skill).length, 0);
}

export function completedChallenges(state, seeded) {
    const set = new Set(Object.keys(state.done));
    let count = 0;
    allSkills(state, seeded).forEach((skill) => {
        flatChallenges(skill).forEach((challenge) => {
            if (set.has(challenge.id)) count += 1;
        });
    });
    return count;
}

function stageCounts(state, seeded) {
    let stages = 0;
    let roadmaps = 0;
    allSkills(state, seeded).forEach((skill) => {
        const stats = skillStats(state, skill);
        stages += stats.stages.filter((s) => s.complete).length;
        if (stats.complete) roadmaps += 1;
    });
    return { stages, roadmaps };
}

function kindsDone(state, seeded) {
    const kinds = new Set();
    allSkills(state, seeded).forEach((skill) => {
        flatChallenges(skill).forEach((challenge) => {
            if (state.done[challenge.id]) kinds.add(challenge.kind);
        });
    });
    return kinds;
}

/* ---------- streak + freezes ---------- */

/**
 * Walk back from today over the activity log. A day with activity extends the
 * streak; a single missed day is forgiven once per calendar week, if the day
 * before it was active. Returns the streak, the days that were forgiven and
 * how many freezes are left this week.
 */
export function computeStreak(state, now) {
    const today = now || new Date();
    const act = state.activity || {};
    const stored = (state.freeze && state.freeze.bridges) || {};
    const bridges = Object.assign({}, stored);
    let count = 0;
    let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!act[dayKey(cursor)]) cursor = addDays(cursor, -1); // today is not over yet
    let guard = 0;
    while (guard < 400) {
        guard += 1;
        const key = dayKey(cursor);
        if (act[key]) {
            count += 1;
            cursor = addDays(cursor, -1);
            continue;
        }
        const prevKey = dayKey(addDays(cursor, -1));
        const hasBefore = Boolean(act[prevKey]) || Boolean(bridges[prevKey]);
        const week = weekKey(cursor);
        const usedThisWeek = Object.keys(bridges).filter((k) => bridges[k] && weekKey(parseDay(k)) === week).length;
        if (hasBefore && usedThisWeek < FREEZES_PER_WEEK) {
            bridges[key] = true; // forgiven, but it does not add to the count
            cursor = addDays(cursor, -1);
            continue;
        }
        break;
    }
    const thisWeek = weekKey(today);
    const usedNow = Object.keys(bridges).filter((k) => bridges[k] && weekKey(parseDay(k)) === thisWeek).length;
    const forgiven = Object.keys(bridges).filter((k) => bridges[k] && !stored[k]);
    return {
        count,
        bridges,
        forgiven,
        freezesLeft: Math.max(0, FREEZES_PER_WEEK - usedNow),
        freezesPerWeek: FREEZES_PER_WEEK,
    };
}

/** Persist any newly forgiven day so the streak stays put between visits. */
export function reconcileFreeze(state, now) {
    const info = computeStreak(state, now);
    let changed = false;
    info.forgiven.forEach((key) => {
        state.freeze.bridges[key] = true;
        changed = true;
    });
    return { changed, info };
}

/* ---------- activity heatmap ---------- */

/** `weeks` columns of 7 days, oldest first, ending on the current week. */
export function activityGrid(state, weeks, now) {
    const today = now || new Date();
    const total = weeks || 16;
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOffset = (end.getDay() + 7) % 7; // Sunday-based columns
    const start = addDays(end, -startOffset - (total - 1) * 7);
    const act = state.activity || {};
    const cells = [];
    for (let i = 0; i < total * 7; i += 1) {
        const date = addDays(start, i);
        const key = dayKey(date);
        const future = date > end;
        cells.push({ key, date, count: future ? 0 : act[key] || 0, future });
    }
    return { cells, weeks: total, start, end };
}

/* ---------- daily challenge ---------- */

function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

/** Choose today's challenge and store it, so it stays the same all day. */
export function ensureDaily(state, seeded, now) {
    const today = now || new Date();
    const key = dayKey(today);
    if (state.daily && state.daily.date === key && state.daily.id) {
        const found = findChallenge(state, seeded, state.daily.id);
        if (found) return found;
    }
    const pool = [];
    allSkills(state, seeded).forEach((skill) => {
        const stats = skillStats(state, skill);
        if (!stats.started || stats.complete) return;
        flatChallenges(skill).forEach((challenge) => {
            if (!state.done[challenge.id] && stats.unlocked[challenge.stageIndex]) pool.push(challenge.id);
        });
    });
    let id = '';
    if (pool.length) {
        id = pool[hash(key) % pool.length];
    } else {
        const first = allSkills(state, seeded)[0];
        const list = first ? flatChallenges(first) : [];
        const next = list.find((c) => !state.done[c.id]);
        id = next ? next.id : '';
    }
    state.daily = { date: key, id, doneAt: '' };
    return id ? findChallenge(state, seeded, id) : null;
}

/* ---------- achievements ---------- */

export const ACHIEVEMENTS = [
    { id: 'first-step', icon: 'spark', secret: false },
    { id: 'first-stage', icon: 'flag', secret: false },
    { id: 'xp-500', icon: 'medal', secret: false },
    { id: 'streak-3', icon: 'flame', secret: false },
    { id: 'roadmap-done', icon: 'star', secret: false },
    { id: 'creator', icon: 'wand', secret: false },
    { id: 'proof', icon: 'pin', secret: false },
    { id: 'boss-slain', icon: 'shield', secret: false },
    { id: 'five-stages', icon: 'layers', secret: false },
    { id: 'daily-first', icon: 'sun', secret: false },
    { id: 'ten-challenges', icon: 'bolt', secret: true },
    { id: 'xp-1000', icon: 'trophy', secret: true },
    { id: 'level-5', icon: 'crown', secret: true },
    { id: 'streak-7', icon: 'calendar', secret: true },
    { id: 'two-roadmaps', icon: 'compass', secret: true },
    { id: 'all-kinds', icon: 'palette', secret: true },
    { id: 'five-bosses', icon: 'skull', secret: true },
    { id: 'daily-3', icon: 'moon', secret: true },
    { id: 'importer', icon: 'box', secret: true },
    { id: 'sharer', icon: 'send', secret: true },
];

export function satisfied(state, seeded) {
    const done = completedChallenges(state, seeded);
    const { stages, roadmaps } = stageCounts(state, seeded);
    const kinds = kindsDone(state, seeded);
    const level = levelFor(state.xp);
    const streak = computeStreak(state).count;
    const stats = state.stats || {};
    const out = {};
    const give = (id, condition) => {
        if (condition) out[id] = true;
    };
    give('first-step', done >= 1);
    give('first-stage', stages >= 1);
    give('ten-challenges', done >= 10);
    give('xp-500', state.xp >= 500);
    give('xp-1000', state.xp >= 1000);
    give('level-5', level >= 5);
    give('streak-3', streak >= 3);
    give('streak-7', streak >= 7);
    give('roadmap-done', roadmaps >= 1);
    give('two-roadmaps', roadmaps >= 2);
    give('five-stages', stages >= 5);
    give('creator', (state.custom || []).length >= 1);
    give('all-kinds', ['read', 'build', 'practice', 'quiz'].every((kind) => kinds.has(kind)));
    give('proof', (stats.proofs || 0) >= 1);
    give('boss-slain', (stats.bosses || 0) >= 1);
    give('five-bosses', (stats.bosses || 0) >= 5);
    give('daily-first', (stats.dailies || 0) >= 1);
    give('daily-3', (stats.dailies || 0) >= 3);
    give('importer', (state.flags && state.flags.imported) >= 1);
    give('sharer', Boolean(state.flags && state.flags.shared));
    return out;
}

export function evaluateAchievements(state, seeded, now) {
    const earned = satisfied(state, seeded);
    const stamp = (now || new Date()).toISOString();
    const fresh = [];
    Object.keys(earned).forEach((id) => {
        if (!state.ach[id]) {
            state.ach[id] = stamp;
            fresh.push(id);
        }
    });
    return fresh;
}

/* ---------- mutations ---------- */

export function completeChallenge(state, skill, challenge, seeded, now) {
    const stamp = (now || new Date()).toISOString();
    if (state.done[challenge.id]) return { changed: false, achievements: [], levelUp: false };
    const before = levelFor(state.xp);
    const xp = challengeXp(challenge, challenge.isBoss);
    state.done[challenge.id] = stamp;
    state.xp += xp;
    state.lastActive = stamp;
    const key = dayKey(now || new Date());
    state.activity[key] = (state.activity[key] || 0) + 1;
    state.stats.bosses = (state.stats.bosses || 0) + (challenge.isBoss ? 1 : 0);
    if (state.daily && state.daily.date === key && state.daily.id === challenge.id) {
        state.daily.doneAt = stamp;
        state.stats.dailies = (state.stats.dailies || 0) + 1;
    }
    const after = levelFor(state.xp);
    const achievements = evaluateAchievements(state, seeded, now || new Date());
    return { changed: true, xp, levelUp: after > before, level: after, achievements };
}

export function undoChallenge(state, challenge) {
    if (!state.done[challenge.id]) return { changed: false };
    const stamp = state.done[challenge.id];
    delete state.done[challenge.id];
    state.xp = Math.max(0, state.xp - challengeXp(challenge, challenge.isBoss));
    const key = dayKey(new Date(stamp));
    if (state.activity[key]) state.activity[key] = Math.max(0, state.activity[key] - 1);
    if (challenge.isBoss) state.stats.bosses = Math.max(0, (state.stats.bosses || 0) - 1);
    return { changed: true };
}

export function saveProof(state, challengeId, text) {
    const value = String(text || '').trim();
    if (!value) {
        delete state.proof[challengeId];
        return { changed: true, empty: true };
    }
    const first = !state.proof[challengeId];
    state.proof[challengeId] = { text: value.slice(0, 500), at: new Date().toISOString() };
    if (first) state.stats.proofs = (state.stats.proofs || 0) + 1;
    return { changed: true, empty: false };
}

export function resetSkill(state, skill) {
    flatChallenges(skill).forEach((challenge) => {
        if (state.done[challenge.id]) {
            state.xp = Math.max(0, state.xp - challengeXp(challenge, challenge.isBoss));
            if (challenge.isBoss) state.stats.bosses = Math.max(0, (state.stats.bosses || 0) - 1);
            delete state.done[challenge.id];
        }
    });
}

export function removeCustomSkill(state, skillId) {
    state.custom = (state.custom || []).filter((skill) => skill.id !== skillId);
}

export function resetAll() {
    return emptyState();
}

/* ---------- create / import ---------- */

export function buildSkill(draft) {
    const id = `custom-${Date.now().toString(36)}`;
    return {
        id,
        custom: true,
        accent: draft.accent || 'blue',
        glyph: (draft.title || '?').trim().slice(0, 2).toUpperCase(),
        title: draft.title.trim(),
        desc: '',
        stages: draft.stages.map((stage, index) => ({
            id: `s${index + 1}`,
            title: stage.title.trim() || '',
            challenges: stage.challenges
                .filter((c) => c.title.trim())
                .map((c, i) => ({
                    id: `${id}-s${index + 1}-c${i + 1}`,
                    kind: c.kind,
                    xp: Math.max(5, Math.min(200, Number(c.xp) || 20)),
                    title: c.title.trim(),
                    desc: c.desc || '',
                })),
        })),
    };
}

export const KINDS = ['read', 'build', 'practice', 'quiz'];
export const ACCENTS = ['terracotta', 'ochre', 'seafoam', 'purple', 'blue', 'orange'];

/**
 * Validate an imported roadmap. Returns { ok, skill } or { ok:false, error }
 * where error is a translation key.
 */
export function validateImport(raw) {
    let data = raw;
    if (typeof raw === 'string') {
        try {
            data = JSON.parse(raw);
        } catch (err) {
            return { ok: false, error: 'io.errJson' };
        }
    }
    if (!data || typeof data !== 'object') return { ok: false, error: 'io.errJson' };
    const source = data.skill || data;
    if (!source || typeof source.title !== 'string' || !source.title.trim()) return { ok: false, error: 'io.errTitle' };
    if (!Array.isArray(source.stages) || !source.stages.length) return { ok: false, error: 'io.errStages' };
    if (source.stages.length > 40) return { ok: false, error: 'io.errStages' };
    const id = `custom-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
    const stages = [];
    for (let i = 0; i < source.stages.length; i += 1) {
        const stage = source.stages[i];
        if (!stage || typeof stage !== 'object') return { ok: false, error: 'io.errStages' };
        const list = Array.isArray(stage.challenges) ? stage.challenges : [];
        if (!list.length) return { ok: false, error: 'io.errStages' };
        const challenges = [];
        for (let j = 0; j < list.length; j += 1) {
            const challenge = list[j];
            if (!challenge || typeof challenge.title !== 'string' || !challenge.title.trim()) return { ok: false, error: 'io.errChallenge' };
            challenges.push({
                id: `${id}-s${i + 1}-c${j + 1}`,
                kind: KINDS.includes(challenge.kind) ? challenge.kind : 'build',
                xp: Math.max(5, Math.min(200, Number(challenge.xp) || 20)),
                title: String(challenge.title).slice(0, 160),
                desc: typeof challenge.desc === 'string' ? challenge.desc.slice(0, 240) : '',
            });
        }
        stages.push({ id: `s${i + 1}`, title: String(stage.title || '').slice(0, 120), challenges });
    }
    return {
        ok: true,
        skill: {
            id,
            custom: true,
            accent: ACCENTS.includes(source.accent) ? source.accent : 'blue',
            glyph: String(source.glyph || source.title.trim().slice(0, 2)).slice(0, 3).toUpperCase(),
            title: source.title.trim().slice(0, 80),
            desc: typeof source.desc === 'string' ? source.desc.slice(0, 200) : '',
            stages,
        },
    };
}

/** The JSON shape we export, and that import accepts. */
export function exportSkill(skill) {
    return {
        format: 'skillquest.roadmap',
        version: 1,
        exportedAt: new Date().toISOString(),
        skill: {
            title: skill.title,
            desc: skill.desc || '',
            glyph: skill.glyph || '',
            accent: skill.accent || 'blue',
            stages: (skill.stages || []).map((stage) => ({
                title: stage.title || '',
                challenges: (stage.challenges || []).map((c) => ({
                    title: c.title,
                    desc: c.desc || '',
                    kind: c.kind,
                    xp: c.xp,
                })),
            })),
        },
    };
}

export function countAchievements(state) {
    return Object.keys(state.ach || {}).length;
}
