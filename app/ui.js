// ui.js — the screens. Pure render functions returning HTML strings.
import { t, tp, formatNumber, formatPercent, formatDate } from './i18n.js';
import { icon, esc, bar, ring, accentStyle, proofHtml } from './dom.js';
import {
    levelInfo,
    skillStats,
    allSkills,
    flatChallenges,
    challengeXp,
    computeStreak,
    activityGrid,
    dayKey,
    countAchievements,
    ACHIEVEMENTS,
    completedChallenges,
    totalChallenges,
} from './state.js';

/* ---------- chrome ---------- */

export function renderHeader(state) {
    const code = (state.lang || '').toUpperCase();
    return `<header class="sq-head">
        <div class="sq-brand">
            <span class="sq-brand-mark">${t('app.name')}</span>
            <span class="sq-brand-tag">${t('app.tagline')}</span>
        </div>
        <div class="sq-head-actions">
            <button class="sq-icon-btn sq-lang-btn" type="button" data-act="lang" aria-label="${t('header.language')}" title="${t('header.language')}">
                ${icon('globe')}<span class="sq-lang-code">${esc(code)}</span>
            </button>
            <button class="sq-icon-btn" type="button" data-act="go-settings" aria-label="${t('header.settings')}" title="${t('header.settings')}">${icon('gear')}</button>
        </div>
    </header>`;
}

export function renderTabs(view) {
    const tabs = [
        { name: 'home', icon: 'layers', label: t('nav.quests') },
        { name: 'achievements', icon: 'medal', label: t('nav.achievements') },
        { name: 'profile', icon: 'target', label: t('nav.profile') },
    ];
    return `<nav class="sq-tabs" role="tablist">${tabs
        .map(
            (tab) =>
                `<button class="sq-tab${view.name === tab.name ? ' is-on' : ''}" type="button" role="tab" aria-selected="${view.name === tab.name}" data-act="tab" data-view="${tab.name}">${icon(tab.icon)}<span>${tab.label}</span></button>`
        )
        .join('')}</nav>`;
}

function backRow(label, act) {
    return `<div class="sq-backrow"><button class="sq-back" type="button" data-act="${act || 'tab'}" data-view="home">${icon('chevron', 'sq-flip')}<span>${esc(label)}</span></button></div>`;
}

/* ---------- home ---------- */

function heroHtml(state, streak) {
    const info = levelInfo(state.xp);
    const days = streak.count;
    return `<section class="sq-hero">
        <div class="sq-hero-row">
            <div class="sq-level-badge"><span>${formatNumber(info.level)}</span></div>
            <div class="sq-hero-mid">
                <div class="sq-hero-line">
                    <b>${t('level.label', { n: formatNumber(info.level) })}</b>
                    <span class="sq-hero-xp">${t('hero.xpOf', { xp: formatNumber(state.xp), next: formatNumber(info.next) })}</span>
                </div>
                ${bar(info.pct)}
                <div class="sq-hint">${info.remaining > 0 ? t('hero.toNext', { n: formatNumber(info.remaining), next: formatNumber(info.level + 1) }) : t('hero.maxed')}</div>
            </div>
            <div class="sq-streak${days ? '' : ' is-off'}" title="${t('streak.title')}">
                ${icon('flame')}
                <b>${formatNumber(days)}</b>
                <span>${t('streak.unit')}</span>
            </div>
        </div>
    </section>`;
}

function freezeHtml(streak) {
    const left = streak.freezesLeft;
    const label = left > 0 ? tp('freeze.left', left) : t('freeze.none');
    return `<div class="sq-freeze${left ? '' : ' is-off'}">
        ${icon('shield')}
        <span class="sq-freeze-label">${t('freeze.title')}</span>
        <b>${label}</b>
        <span class="sq-freeze-hint">${t('freeze.hint')}</span>
    </div>`;
}

function dailyHtml(state, seeded, daily) {
    if (!daily) {
        return `<section class="sq-daily is-empty">
            <div class="sq-daily-head"><span class="sq-pill sq-pill-daily">${t('daily.badge')}</span></div>
            <h3>${t('daily.empty')}</h3>
            <p>${t('daily.emptySub')}</p>
            <button class="sq-btn sq-btn-sm" type="button" data-act="create">${t('daily.start')}</button>
        </section>`;
    }
    const done = Boolean(state.daily.doneAt) && state.daily.date === dayKey(new Date());
    const xp = challengeXp(daily.challenge, daily.isBoss);
    return `<section class="sq-daily${done ? ' is-done' : ''}">
        <div class="sq-daily-head">
            <span class="sq-pill sq-pill-daily">${icon('sun')}${t('daily.badge')}</span>
            <span class="sq-daily-xp">${t('challenge.xp', { n: formatNumber(xp) })}</span>
        </div>
        <h3>${esc(daily.challenge.title)}</h3>
        <p>${done ? t('daily.doneSub') : esc(daily.challenge.desc || '')}</p>
        <div class="sq-daily-foot">
            <span class="sq-daily-skill">${esc(daily.skill.title)}</span>
            ${done ? `<span class="sq-done-mark">${icon('check')}${t('daily.done')}</span>` : `<button class="sq-btn sq-btn-sm" type="button" data-act="open-challenge" data-id="${esc(daily.challenge.id)}" data-skill="${esc(daily.skill.id)}">${t('daily.go')}</button>`}
        </div>
    </section>`;
}

function skillCard(state, skill) {
    const stats = skillStats(state, skill);
    return `<li class="sq-skill" style="${accentStyle(skill.accent)}" data-act="open-skill" data-id="${esc(skill.id)}" role="button" tabindex="0">
        <div class="sq-skill-glyph">${esc(skill.glyph || '?')}</div>
        <div class="sq-skill-body">
            <div class="sq-skill-top">
                <span class="sq-skill-title">${esc(skill.title)}</span>
                <span class="sq-skill-pct">${formatPercent(stats.pct)}</span>
            </div>
            <div class="sq-skill-meta">${tp('home.stages', stats.stages.length)} · ${tp('home.challenges', stats.total)}${stats.complete ? ` · ${icon('check')}` : ''}</div>
            ${bar(stats.pct, 'sq-bar-sm')}
        </div>
        <div class="sq-skill-ring">${ring(stats.pct, 42)}</div>
    </li>`;
}

function storageNotice(storage) {
    if (!storage) return '';
    const message = String(storage.message || '');
    // Only ever a warning: if the viewer says nothing about saving, or says it
    // is fine, the home screen stays quiet.
    if (storage.mode !== 'blocked' && !/not saved/i.test(message)) return '';
    return `<div class="sq-notice" role="status">
        ${icon('lock')}
        <div class="sq-notice-body">
            <b>${t('storage.noticeTitle')}</b>
            <span>${esc(message || t('storage.off'))}</span>
        </div>
        <button class="sq-btn sq-btn-quiet sq-btn-sm" type="button" data-act="go-settings">${t('storage.noticeAction')}</button>
    </div>`;
}

export function renderHome(state, seeded, streak, daily, storage) {
    const skills = allSkills(state, seeded);
    const list = skills.length
        ? `<ul class="sq-skills">${skills.map((skill) => skillCard(state, skill)).join('')}</ul>`
        : `<p class="sq-empty">${t('home.empty')}</p>`;
    return `<div class="sq-screen">
        ${heroHtml(state, streak)}
        ${dailyHtml(state, seeded, daily)}
        ${freezeHtml(streak)}
        ${storageNotice(storage)}
        <div class="sq-section-head">
            <h2 class="sq-h2">${t('home.title')}</h2>
            <p class="sq-sub">${t('home.sub')}</p>
        </div>
        ${list}
        <div class="sq-actions">
            <button class="sq-btn sq-btn-ghost" type="button" data-act="create">${icon('plus')}${t('home.newSkill')}</button>
            <button class="sq-btn sq-btn-quiet" type="button" data-act="import">${icon('upload')}${t('io.import')}</button>
        </div>
    </div>`;
}

/* ---------- roadmap ---------- */

function challengeRow(state, skill, challenge) {
    const done = Boolean(state.done[challenge.id]);
    const proof = state.proof[challenge.id];
    const xp = challengeXp(challenge, challenge.isBoss);
    return `<li class="sq-chal${done ? ' is-done' : ''}${challenge.isBoss ? ' is-boss' : ''}" data-act="open-challenge" data-id="${esc(challenge.id)}" data-skill="${esc(skill.id)}" role="button" tabindex="0">
        <span class="sq-chal-mark">${done ? icon('check') : challenge.isBoss ? icon('skull') : icon('chevron', 'sq-flip')}</span>
        <div class="sq-chal-body">
            <div class="sq-chal-title">${esc(challenge.title)}</div>
            <div class="sq-chal-meta">
                <span class="sq-kind sq-kind-${esc(challenge.kind)}">${t(`kind.${challenge.kind}`)}</span>
                <span class="sq-chal-xp">${t('challenge.xp', { n: formatNumber(xp) })}</span>
                ${challenge.isBoss ? `<span class="sq-boss-tag">${t('boss.label')}</span>` : ''}
            </div>
            ${proof ? `<div class="sq-chal-proof">${icon('pin')}${proofHtml(proof.text)}</div>` : ''}
        </div>
    </li>`;
}

export function renderRoadmap(state, seeded, skillId) {
    const skill = allSkills(state, seeded).find((s) => s.id === skillId);
    if (!skill) return `<div class="sq-screen">${backRow(t('roadmap.back'))}<p class="sq-empty">${t('home.empty')}</p></div>`;
    const stats = skillStats(state, skill);
    const stages = skill.stages || [];
    const flat = flatChallenges(skill);
    const stageHtml = stages
        .map((stage, index) => {
            const st = stats.stages[index];
            const unlocked = stats.unlocked[index];
            const rows = flat.filter((c) => c.stageIndex === index).map((challenge) => challengeRow(state, skill, challenge));
            return `<li class="sq-stage${st.complete ? ' is-done' : ''}${unlocked ? '' : ' is-locked'}">
                <div class="sq-stage-head">
                    <span class="sq-stage-num">${st.complete ? icon('check') : formatNumber(index + 1)}</span>
                    <div class="sq-stage-titles">
                        <span class="sq-stage-kicker">${t('roadmap.stage', { n: formatNumber(index + 1) })}</span>
                        <span class="sq-stage-title">${esc(stage.title || '')}</span>
                    </div>
                    <span class="sq-stage-count">${formatNumber(st.done)}/${formatNumber(st.total)}</span>
                </div>
                ${bar(st.total ? st.done / st.total : 0, 'sq-bar-sm')}
                ${
                    unlocked
                        ? `<ul class="sq-chals">${rows.join('')}</ul>`
                        : `<p class="sq-locked-hint">${icon('lock')}${t('roadmap.locked')} · ${t('roadmap.lockedHint')}</p>`
                }
            </li>`;
        })
        .join('');

    return `<div class="sq-screen">
        ${backRow(t('roadmap.back'))}
        <section class="sq-skill-hero" style="${accentStyle(skill.accent)}">
            <div class="sq-skill-hero-top">
                <div class="sq-skill-glyph sq-skill-glyph-lg">${esc(skill.glyph || '?')}</div>
                <div>
                    <h1 class="sq-h1">${esc(skill.title)}</h1>
                    ${skill.desc ? `<p class="sq-sub">${esc(skill.desc)}</p>` : ''}
                </div>
                <div class="sq-skill-hero-ring">${ring(stats.pct, 52)}<b>${formatPercent(stats.pct)}</b></div>
            </div>
            <div class="sq-progress-line">
                <span>${t('roadmap.overall')}</span>
                <b>${formatNumber(stats.done)} / ${formatNumber(stats.total)}</b>
            </div>
            ${bar(stats.pct)}
            ${stats.complete ? `<p class="sq-done-line">${icon('star')}${t('roadmap.complete')}</p>` : ''}
        </section>
        <ol class="sq-stages">${stageHtml}</ol>
        <div class="sq-actions">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="export-skill" data-id="${esc(skill.id)}">${icon('download')}${t('io.export')}</button>
            ${
                skill.custom
                    ? `<button class="sq-btn sq-btn-quiet" type="button" data-act="delete-skill" data-id="${esc(skill.id)}">${icon('trash')}${t('common.delete')}</button>`
                    : stats.started
                    ? `<button class="sq-btn sq-btn-quiet" type="button" data-act="reset-skill" data-id="${esc(skill.id)}">${icon('repeat')}${t('roadmap.resetSkill')}</button>`
                    : ''
            }
        </div>
    </div>`;
}

/* ---------- achievements ---------- */

export function renderAchievements(state) {
    const unlocked = state.ach || {};
    const total = ACHIEVEMENTS.length;
    const done = countAchievements(state);
    const items = ACHIEVEMENTS.map((entry) => {
        const at = unlocked[entry.id];
        const hidden = entry.secret && !at;
        const name = hidden ? t('secret.name') : t(`ach.items.${entry.id}.name`);
        const desc = hidden ? t('secret.hint') : t(`ach.items.${entry.id}.desc`);
        const cls = at ? 'is-on' : hidden ? 'is-secret' : 'is-off';
        return `<li class="sq-ach ${cls}">
            <div class="sq-ach-icon">${icon(hidden ? 'lock' : entry.icon)}</div>
            <div class="sq-ach-body">
                <div class="sq-ach-name">${esc(name)}${hidden ? `<span class="sq-ach-secret">${t('secret.label')}</span>` : ''}</div>
                <div class="sq-ach-desc">${esc(desc)}</div>
                ${at ? `<div class="sq-ach-date">${t('ach.unlockedAt', { date: formatDate(at) })}</div>` : ''}
            </div>
        </li>`;
    }).join('');

    return `<div class="sq-screen">
        <div class="sq-section-head">
            <h1 class="sq-h1">${t('ach.title')}</h1>
            <p class="sq-sub">${t('ach.sub')}</p>
        </div>
        <div class="sq-ach-count">
            <b>${formatNumber(done)}</b><span>${t('common.of')} ${formatNumber(total)}</span>
            ${bar(total ? done / total : 0)}
        </div>
        <ul class="sq-achs">${items}</ul>
    </div>`;
}

/* ---------- profile ---------- */

function heatmapHtml(state) {
    const grid = activityGrid(state, 16);
    const cells = grid.cells
        .map((cell) => {
            const level = Math.min(4, cell.count);
            const label = `${formatDate(cell.date)} · ${tp('heatmap.count', cell.count)}`;
            return `<span class="sq-heat-cell${cell.future ? ' is-future' : ''}" data-level="${cell.future ? 0 : level}" title="${esc(label)}" aria-label="${esc(label)}"></span>`;
        })
        .join('');
    return `<section class="sq-heat">
        <div class="sq-section-head">
            <h2 class="sq-h2">${t('heatmap.title')}</h2>
            <p class="sq-sub">${t('heatmap.sub')}</p>
        </div>
        <div class="sq-heat-grid" role="img" aria-label="${t('heatmap.title')}">${cells}</div>
        <div class="sq-heat-legend">
            <span>${t('heatmap.less')}</span>
            <span class="sq-heat-cell" data-level="0"></span>
            <span class="sq-heat-cell" data-level="1"></span>
            <span class="sq-heat-cell" data-level="2"></span>
            <span class="sq-heat-cell" data-level="3"></span>
            <span class="sq-heat-cell" data-level="4"></span>
            <span>${t('heatmap.more')}</span>
        </div>
    </section>`;
}

export function renderProfile(state, seeded, streak) {
    const info = levelInfo(state.xp);
    const done = completedChallenges(state, seeded);
    const total = totalChallenges(state, seeded);
    const skills = allSkills(state, seeded);
    const rows = skills
        .map((skill) => {
            const stats = skillStats(state, skill);
            return `<li class="sq-prow" style="${accentStyle(skill.accent)}">
                <span class="sq-prow-glyph">${esc(skill.glyph || '?')}</span>
                <span class="sq-prow-title">${esc(skill.title)}</span>
                <span class="sq-prow-count">${formatNumber(stats.done)}/${formatNumber(stats.total)}</span>
                ${ring(stats.pct, 32)}
            </li>`;
        })
        .join('');

    return `<div class="sq-screen">
        <div class="sq-section-head">
            <h1 class="sq-h1">${t('profile.title')}</h1>
            <p class="sq-sub">${t('profile.sub')}</p>
        </div>
        <ul class="sq-stats">
            <li><b>${formatNumber(info.level)}</b><span>${t('profile.level')}</span></li>
            <li><b>${formatNumber(state.xp)}</b><span>${t('profile.xp')}</span></li>
            <li><b>${formatNumber(streak.count)}</b><span>${t('profile.streak')}</span></li>
            <li><b>${formatNumber(done)}</b><span>${t('profile.done')}</span></li>
        </ul>
        <div class="sq-profile-note">
            ${icon('medal')}
            <span>${tp('ach.count', countAchievements(state))}</span>
            <span class="sq-dot">·</span>
            <span>${state.lastActive ? `${t('profile.lastActive')}: ${formatDate(state.lastActive)}` : t('profile.never')}</span>
        </div>
        ${heatmapHtml(state)}
        <section class="sq-bySkill">
            <h2 class="sq-h2">${t('profile.bySkill')}</h2>
            ${skills.length ? `<ul class="sq-prows">${rows}</ul>` : `<p class="sq-empty">${t('profile.empty')}</p>`}
            <p class="sq-hint">${formatNumber(done)} ${t('common.of')} ${formatNumber(total)}</p>
        </section>
        <div class="sq-actions">
            <button class="sq-btn sq-btn-ghost" type="button" data-act="share">${icon('share')}${t('share.button')}</button>
        </div>
    </div>`;
}

/* ---------- settings ---------- */

/**
 * The account card: sign in, create an account, or show who is signed in and
 * whether the last save reached the server. Hidden when the build has no
 * backend, or when this frame cannot store a session at all.
 */
function accountCard(account) {
    if (!account || !account.available) return '';
    if (account.user) {
        const status =
            account.status === 'saving'
                ? t('auth.busy')
                : account.status === 'error'
                  ? t('auth.errorSaving')
                  : account.status === 'offline'
                    ? t('auth.offline')
                    : t('auth.saved');
        return `<section class="sq-card sq-card-account">
            <h2 class="sq-h2">${t('auth.title')}</h2>
            <p class="sq-sub">${t('auth.signedInAs')} <strong dir="ltr">${esc(account.user.email)}</strong></p>
            <p class="sq-hint">${esc(status)}</p>
            <button class="sq-btn sq-btn-ghost" type="button" data-act="auth-signout">${icon('arrow')}${t('auth.signout')}</button>
        </section>`;
    }
    const mode = account.mode === 'signup' ? 'signup' : 'signin';
    const error = account.error ? `<p class="sq-error">${esc(t(`auth.err.${account.error}`))}</p>` : '';
    const busy = Boolean(account.busy);
    const action = mode === 'signup' ? 'auth-signup' : 'auth-signin';
    const label = busy ? t('auth.busy') : mode === 'signup' ? t('auth.signup') : t('auth.signin');
    return `<section class="sq-card sq-card-account">
        <h2 class="sq-h2">${t('auth.title')}</h2>
        <p class="sq-sub">${t('auth.sub')}</p>
        ${account.google ? `<button class="sq-btn" type="button" data-act="auth-google">${t('auth.google')}</button>
        <p class="sq-hint">${t('auth.or')}</p>` : ''}
        <label class="sq-proof-label" for="sq-auth-email">${t('auth.email')}</label>
        <input class="sq-input" id="sq-auth-email" type="email" inputmode="email" autocomplete="email" spellcheck="false" dir="ltr" data-auth="email" value="${esc(account.email || '')}">
        <label class="sq-proof-label" for="sq-auth-password">${t('auth.password')}</label>
        <input class="sq-input" id="sq-auth-password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" dir="ltr" data-auth="password" value="${esc(account.password || '')}">
        <p class="sq-hint">${t('auth.mergeNote')}</p>
        ${error}
        <button class="sq-btn" type="button" data-act="${action}"${busy ? ' disabled' : ''}>${icon('lock')}${esc(label)}</button>
        <button class="sq-btn sq-btn-ghost" type="button" data-act="auth-mode">${mode === 'signup' ? t('auth.switchToSignin') : t('auth.switchToSignup')}</button>
    </section>`;
}

/** Light, dark, or follow the device. */
function themeCard(state) {
    const current = state.theme || 'system';
    const options = [
        { id: 'light', icon: 'sun', label: t('theme.light') },
        { id: 'dark', icon: 'moon', label: t('theme.dark') },
        { id: 'system', icon: 'gear', label: t('theme.system') },
    ];
    return `<section class="sq-card">
        <h2 class="sq-h2">${t('settings.theme')}</h2>
        <p class="sq-sub">${t('settings.themeHint')}</p>
        <div class="sq-seg" role="radiogroup" aria-label="${t('settings.theme')}">
            ${options
                .map(
                    (option) =>
                        `<button class="sq-seg-btn${option.id === current ? ' is-on' : ''}" type="button" role="radio" aria-checked="${option.id === current}" data-act="set-theme" data-theme="${option.id}">${icon(option.icon)}<span>${option.label}</span></button>`
                )
                .join('')}
        </div>
    </section>`;
}

function storageCard(storage) {
    const mode = (storage && storage.mode) || 'ready';
    // When the viewer itself has something to say about saving, its words are
    // the status: ours would only contradict them.
    const viewerNote = storage && storage.message ? String(storage.message).trim() : '';
    const text = mode === 'blocked' ? t('storage.off') : mode === 'pending' ? t('storage.pending') : t('storage.on');
    const status = viewerNote ? `<p class="sq-sub sq-store-msg">${esc(viewerNote)}</p>` : `<p class="sq-sub">${esc(text)}</p>`;
    const warn = mode === 'blocked' || viewerNote ? ' is-warn' : '';
    const hint = mode === 'ready' && !viewerNote ? '' : `<p class="sq-hint">${esc(t('storage.hint'))}</p>`;
    return `<section class="sq-card sq-card-storage is-${esc(mode)}${warn}">
        <h2 class="sq-h2">${t('storage.title')}</h2>
        ${status}
        ${hint}
    </section>`;
}

function installCard(info) {
    const mode = info && info.mode;
    if (!mode) return '';
    if (mode === 'prompt') {
        return `<section class="sq-card">
            <h2 class="sq-h2">${t('install.title')}</h2>
            <p class="sq-sub">${esc(t('install.sub'))}</p>
            <button class="sq-btn sq-btn-ghost" type="button" data-act="install">${icon('download')}${t('install.button')}</button>
        </section>`;
    }
    if (mode === 'ios') {
        return `<section class="sq-card">
            <h2 class="sq-h2">${t('install.title')}</h2>
            <p class="sq-sub">${esc(t('install.ios'))}</p>
        </section>`;
    }
    return `<section class="sq-card">
        <h2 class="sq-h2">${t('install.title')}</h2>
        <p class="sq-sub">${esc(t('install.done'))}</p>
    </section>`;
}

export function renderSettings(state, locales, storage, installInfo, account) {
    const langs = locales
        .map(
            (loc) =>
                `<button class="sq-lang${loc.code === state.lang ? ' is-on' : ''}" type="button" data-act="set-lang" data-lang="${loc.code}">
                    <span class="sq-lang-native" dir="${loc.dir}">${esc(loc.name)}</span>
                    ${loc.name === loc.english ? '' : `<span class="sq-lang-en">${esc(loc.english)}</span>`}
                    ${loc.code === state.lang ? icon('check') : ''}
                </button>`
        )
        .join('');

    return `<div class="sq-screen">
        ${backRow(t('common.close'), 'tab')}
        <div class="sq-section-head">
            <h1 class="sq-h1">${t('settings.title')}</h1>
        </div>
        ${installCard(installInfo)}
        ${accountCard(account)}
        <section class="sq-card">
            <h2 class="sq-h2">${t('settings.language')}</h2>
            <p class="sq-sub">${t('settings.languageHint')}</p>
            <div class="sq-langs">${langs}</div>
        </section>
        ${themeCard(state)}
        <section class="sq-card">
            <h2 class="sq-h2">${t('settings.sound')}</h2>
            <p class="sq-sub">${t('settings.soundHint')}</p>
            <button class="sq-switch${state.sound ? ' is-on' : ''}" type="button" data-act="toggle-sound" role="switch" aria-checked="${state.sound}">
                <span class="sq-switch-track"><i></i></span>
                <span>${state.sound ? t('settings.soundOn') : t('settings.soundOff')}</span>
                ${icon(state.sound ? 'sound' : 'mute')}
            </button>
        </section>
        ${storageCard(storage)}
        <section class="sq-card">
            <h2 class="sq-h2">${t('io.title')}</h2>
            <p class="sq-sub">${t('io.sub')}</p>
            <button class="sq-btn sq-btn-ghost" type="button" data-act="import">${icon('upload')}${t('io.import')}</button>
            <p class="sq-hint">${t('io.exportHint')}</p>
        </section>
        <section class="sq-card sq-card-danger">
            <h2 class="sq-h2">${t('settings.reset')}</h2>
            <p class="sq-sub">${t('settings.resetHint')}</p>
            <button class="sq-btn sq-btn-danger" type="button" data-act="reset-all">${icon('trash')}${t('settings.reset')}</button>
        </section>
        <section class="sq-card">
            <h2 class="sq-h2">${t('settings.about')}</h2>
            <p class="sq-sub">${t('settings.aboutText')}</p>
        </section>
    </div>`;
}
