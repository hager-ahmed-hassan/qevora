// app.js — the controller: state, storage, routing, events, dialogs.
import { setLocale, locale, localeList, t, tp, dir, guessLocale, content, formatNumber, formatDate, formatPercent } from './i18n.js';
import * as S from './state.js';
import { renderHeader, renderTabs, renderHome, renderRoadmap, renderAchievements, renderProfile, renderSettings } from './ui.js';
import * as D from './dialogs.js';
import { drawShareCard } from './share.js';
import * as sound from './sound.js';
import * as rewards from './rewards.js';
import * as install from './install.js';
import { downloadText, readFile, slug } from './io.js';
import * as sync from './sync.js';

function achIcon(id) {
    const found = S.ACHIEVEMENTS.find((entry) => entry.id === id);
    return found ? found.icon : 'spark';
}

/**
 * Mount the app.
 * options.load()  -> a saved state object (or null)
 * options.save(s) -> persist the state
 */
export function mountApp(root, options) {
    const io = options || {};
    let state = S.normalize(io.load ? io.load() : null);
    let seeded = content();
    let view = { name: 'home', skillId: null };
    let draft = null;
    let pendingConfirm = null;
    let toastTimer = null;

    // The optional account. Anonymous play never touches any of this: with no
    // one signed in, the app is exactly the app it was before.
    const auth = {
        available: false,
        user: sync.user(),
        mode: 'signin',
        busy: false,
        error: '',
        email: '',
        password: '',
        status: '',
        google: sync.googleEnabled(),
    };
    let pushTimer = null;
    let lastPushed = '';

    if (!state.lang) state.lang = guessLocale();
    setLocale(state.lang);
    applyTheme();
    seeded = content();
    sound.setEnabled(state.sound);

    root.innerHTML = '';
    const app = document.createElement('div');
    app.className = 'sq-app';
    const shell = document.createElement('div');
    shell.className = 'sq-shell';
    const host = document.createElement('div');
    host.className = 'sq-dialog-host';
    app.append(shell, host);
    root.append(app);

    // A plain overlay, not <dialog>: a hosted frame can block anything modal,
    // so open/close state, the backdrop and the panel are ordinary DOM.
    const overlay = document.createElement('div');
    overlay.className = 'sq-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
        '<div class="sq-overlay-backdrop" data-act="close-dialog"></div>' +
        '<div class="sq-overlay-panel" role="dialog" aria-modal="true" tabindex="-1"></div>';
    host.append(overlay);
    const panel = overlay.querySelector('.sq-overlay-panel');

    // The celebration layer sits above everything and never takes a tap.
    const fx = document.createElement('div');
    fx.className = 'sq-fx';
    fx.setAttribute('aria-hidden', 'true');
    app.append(fx);

    install.initInstall(() => {
        if (view.name === 'settings') render();
    });

    /** What the host can tell us about saving: ready, pending or blocked. */
    function storageInfo() {
        try {
            const info = io.storage ? io.storage() : null;
            if (info && info.mode) return info;
        } catch (err) {
            /* a host without a storage probe is treated as ready */
        }
        return { mode: 'ready', message: '' };
    }

    function persist() {
        try {
            if (io.save) io.save(state);
        } catch (err) {
            /* storage may be unavailable in a sandboxed viewer */
        }
        queuePush();
    }

    /* ---------- the account ---------- */

    // A frame that cannot store anything cannot hold a session either, so the
    // card is only offered where saving works at all.
    auth.available = Boolean(sync.configured()) && storageInfo().mode !== 'blocked';

    /** Send the progress to the account, a moment after the last change. */
    function queuePush() {
        if (!auth.user) return;
        if (pushTimer) clearTimeout(pushTimer);
        auth.status = 'saving';
        pushTimer = setTimeout(() => {
            pushTimer = null;
            flushPush();
        }, 1200);
    }

    async function flushPush() {
        if (!auth.user) return;
        // Snapshot before the request: anything changed while the request is in
        // flight must still look unsent once it lands.
        const snapshot = JSON.stringify(state);
        if (snapshot === lastPushed) {
            auth.status = 'saved';
            return;
        }
        try {
            await sync.push(JSON.parse(snapshot));
            lastPushed = snapshot;
            auth.status = 'saved';
            if (JSON.stringify(state) !== snapshot) queuePush();
        } catch (err) {
            auth.status = err && err.code === 'offline' ? 'offline' : err && err.code === 'signed-out' ? 'signed-out' : 'error';
            if (auth.status === 'signed-out') auth.user = null;
        }
        if (view.name === 'settings') render();
    }

    /**
     * Pull what the account holds, join it with this device's progress so
     * nothing is lost either way, then push the joined copy.
     */
    async function syncNow() {
        if (!auth.user) return;
        auth.status = 'saving';
        try {
            const remote = await sync.pull();
            if (remote) {
                const merged = S.normalize(sync.merge(state, S.normalize(remote)));
                if (JSON.stringify(merged) !== JSON.stringify(state)) {
                    state = merged;
                    sound.setEnabled(state.sound);
                    if (state.lang) {
                        setLocale(state.lang);
                        seeded = content();
                    }
                    try {
                        if (io.save) io.save(state);
                    } catch (err) {
                        /* the viewer may still refuse */
                    }
                }
            }
            const sent = JSON.stringify(state);
            await sync.push(JSON.parse(sent));
            lastPushed = sent;
            auth.status = 'saved';
            if (JSON.stringify(state) !== sent) queuePush();
        } catch (err) {
            auth.status = err && err.code === 'offline' ? 'offline' : err && err.code === 'signed-out' ? 'signed-out' : 'error';
            if (auth.status === 'signed-out') auth.user = null;
        }
        render();
    }

    async function doAuth(create) {
        const email = String(auth.email || '').trim();
        const password = String(auth.password || '');
        if (!email || !password) {
            auth.error = 'empty';
            render();
            return;
        }
        auth.busy = true;
        auth.error = '';
        render();
        try {
            if (create) {
                const signedIn = await sync.signUp(email, password);
                if (!signedIn) throw new sync.SyncError('confirm');
            } else {
                await sync.signIn(email, password);
            }
            auth.user = sync.user();
            auth.password = '';
        } catch (err) {
            auth.error = (err && err.code) || 'unknown';
            auth.busy = false;
            render();
            return;
        }
        await syncNow();
        auth.busy = false;
        render();
    }

    async function doSignOut() {
        await sync.signOut();
        auth.user = null;
        auth.status = '';
        auth.password = '';
        auth.error = '';
        lastPushed = '';
        render();
    }

    /* ---------- theme ---------- */

    /**
     * Light, dark, or whatever the device says. "system" leaves the attribute
     * off so the prefers-color-scheme rules decide, which also means the theme
     * follows the phone through the evening without a reload.
     */
    function applyTheme() {
        const choice = state.theme || 'system';
        const root = document.documentElement;
        if (choice === 'system') root.removeAttribute('data-theme');
        else root.setAttribute('data-theme', choice);
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            const dark = choice === 'dark' || (choice === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
            meta.setAttribute('content', dark ? '#14100e' : '#fbf6f1');
        }
    }

    /* ---------- rendering ---------- */

    function prepare() {
        let changed = false;
        const beforeDaily = JSON.stringify(state.daily);
        const daily = S.ensureDaily(state, seeded);
        if (JSON.stringify(state.daily) !== beforeDaily) changed = true;
        const rec = S.reconcileFreeze(state);
        if (rec.changed) changed = true;
        if (changed) persist();
        return { streak: rec.info, daily };
    }

    function render() {
        const { streak, daily } = prepare();
        let body;
        if (view.name === 'roadmap') body = renderRoadmap(state, seeded, view.skillId);
        else if (view.name === 'achievements') body = renderAchievements(state);
        else if (view.name === 'profile') body = renderProfile(state, seeded, streak);
        else if (view.name === 'settings') body = renderSettings(state, localeList(), storageInfo(), { mode: install.installMode() }, auth);
        else body = renderHome(state, seeded, streak, daily, storageInfo());
        const tabs = ['home', 'achievements', 'profile'].includes(view.name) ? renderTabs(view) : '';
        shell.innerHTML = `${renderHeader(state)}${tabs}<main class="sq-main">${body}</main>`;
        app.setAttribute('dir', dir());
        app.setAttribute('lang', locale().code);
        document.documentElement.setAttribute('dir', dir());
        document.documentElement.setAttribute('lang', locale().code);
    }

    function go(name, skillId) {
        view = { name, skillId: skillId || null };
        render();
    }

    /* ---------- dialogs + toasts ---------- */

    /**
     * Open a sheet. It is positioned at the element that opened it, because a
     * hosted frame is as tall as the page: a sheet pinned to the frame's top
     * would sit off-screen for anyone scrolled down.
     */
    function openDialog(html, anchor) {
        panel.innerHTML = html;
        overlay.hidden = false;
        panel.scrollTop = 0;
        let top = 12;
        if (anchor && anchor.getBoundingClientRect) {
            const rect = anchor.getBoundingClientRect();
            const base = app.getBoundingClientRect();
            top = rect.top - base.top - 10;
        }
        const limit = Math.max(12, app.offsetHeight - 280);
        panel.style.top = `${Math.max(12, Math.min(top, limit))}px`;
        try {
            panel.focus({ preventScroll: true });
        } catch (err) {
            /* focus is a nicety */
        }
    }

    function closeDialog() {
        pendingConfirm = null;
        overlay.hidden = true;
        panel.innerHTML = '';
    }

    function dialogOpen() {
        return !overlay.hidden;
    }

    function toast(entries) {
        if (!entries || !entries.length) return;
        // Never stack a wall of toasts over the sheet: at most three, with the
        // achievements folded into one line.
        let list = entries;
        if (list.length > 3) {
            const head = list.slice(0, 2);
            const rest = list.slice(2);
            const achievements = rest.filter((entry) => entry.kind === 'ach');
            if (achievements.length > 1) {
                list = head.concat([
                    {
                        kind: 'ach',
                        icon: 'medal',
                        title: tp('toast.achievements', achievements.length),
                        text: achievements.map((entry) => entry.text).filter(Boolean).join(' · '),
                    },
                ]);
            } else {
                list = head.concat(rest);
            }
        }
        entries = list;
        let target = dialogOpen() ? panel.querySelector('.sq-toast-slot') : null;
        if (!target) {
            target = shell.querySelector('.sq-toast-page');
            if (!target) {
                target = document.createElement('div');
                target.className = 'sq-toast-slot sq-toast-page';
                shell.prepend(target);
            }
        }
        target.innerHTML = D.toastHtml(entries);
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            target.innerHTML = '';
        }, 5600);
    }

    function achievementToasts(ids) {
        return (ids || []).map((id) => ({
            kind: 'ach',
            icon: achIcon(id),
            title: t('toast.achievement'),
            text: t(`ach.items.${id}.name`),
        }));
    }

    /** Show the celebration where the user is looking, then move on. */
    function flashAndGo(entries, name, skillId) {
        toast(entries);
        sound.play('level');
        setTimeout(() => {
            closeDialog();
            go(name, skillId);
        }, 1150);
    }

    /* ---------- challenges ---------- */

    function openChallenge(challengeId, anchor) {
        const found = S.findChallenge(state, seeded, challengeId);
        if (!found) return;
        openDialog(D.challengeSheet(state, found.skill, found.challenge, null), anchor);
    }

    function currentSheet() {
        const sheet = panel.querySelector('.sq-sheet');
        if (!sheet || !sheet.dataset.id) return null;
        return { id: sheet.dataset.id, found: S.findChallenge(state, seeded, sheet.dataset.id) };
    }

    function completeCurrent() {
        const current = currentSheet();
        if (!current || !current.found) return;
        const { skill, challenge } = current.found;
        const beforePct = S.levelInfo(state.xp).pct;
        const result = S.completeChallenge(state, skill, challenge, seeded);
        const tier = rewards.tierOf({ levelUp: result.levelUp, isBoss: challenge.isBoss });
        const line = rewards.pickLine(state, tier);
        persist();
        render();
        panel.innerHTML = D.challengeSheet(state, skill, challenge, result, { line, tier });
        const box = panel.querySelector('.sq-celebrate');
        if (box && box.scrollIntoView) {
            try {
                box.scrollIntoView({ block: 'center' });
            } catch (err) {
                /* an old engine: the sheet stays where it is */
            }
        }
        rewards.celebrate(fx, box, { tier, bounds: panel, xp: result.xp ? `+${formatNumber(result.xp)} XP` : '' });
        rewards.animateBar(box ? box.querySelector('.sq-bar i') : null, beforePct, S.levelInfo(state.xp).pct);
        // The celebration already carries the XP and the level, so the only
        // toasts left are the achievements.
        toast(achievementToasts(result.achievements));
        sound.play('complete');
        if (tier === 'boss') sound.play('level');
        else if (result.levelUp) sound.play('level');
        if (result.achievements && result.achievements.length) sound.play('achievement');
    }

    function undoCurrent() {
        const current = currentSheet();
        if (!current || !current.found) return;
        const { skill, challenge } = current.found;
        S.undoChallenge(state, challenge);
        persist();
        render();
        panel.innerHTML = D.challengeSheet(state, skill, challenge, null);
    }

    function saveProof() {
        const current = currentSheet();
        if (!current) return;
        const field = panel.querySelector('#sq-proof-input');
        const status = panel.querySelector('[data-proof-status]');
        S.saveProof(state, current.id, field ? field.value : '');
        const fresh = S.evaluateAchievements(state, seeded);
        persist();
        if (status) status.textContent = field && field.value.trim() ? t('proof.saved') : '';
        render();
        if (fresh.length) {
            toast(achievementToasts(fresh));
            sound.play('achievement');
        }
    }

    /* ---------- create ---------- */

    function startCreate(anchor) {
        draft = { title: '', stages: [{ title: '', challenges: [{ title: '', kind: 'build', xp: 20 }] }] };
        openDialog(D.createSheet(draft, ''), anchor);
    }

    function rerenderCreate(error) {
        openDialog(D.createSheet(draft, error));
    }

    function saveSkill() {
        if (!draft) return;
        if (!draft.title.trim()) return rerenderCreate(t('create.errName'));
        const hasChallenge = draft.stages.some((stage) => stage.challenges.some((c) => c.title.trim()));
        if (!hasChallenge) return rerenderCreate(t('create.errStages'));
        const skill = S.buildSkill(draft);
        state.custom.push(skill);
        const fresh = S.evaluateAchievements(state, seeded);
        persist();
        draft = null;
        flashAndGo(
            [{ kind: 'xp', icon: 'wand', title: t('toast.skillCreated'), text: skill.title }, ...achievementToasts(fresh)],
            'roadmap',
            skill.id
        );
    }

    /* ---------- import / export ---------- */

    function openImport(anchor) {
        openDialog(D.importSheet('', ''), anchor);
    }

    function runImport() {
        const field = panel.querySelector('#sq-import-text');
        const text = field ? field.value : '';
        const result = S.validateImport(text);
        if (!result.ok) {
            panel.innerHTML = D.importSheet(t(result.error), text);
            return;
        }
        state.custom.push(result.skill);
        state.flags.imported = (state.flags.imported || 0) + 1;
        const fresh = S.evaluateAchievements(state, seeded);
        persist();
        flashAndGo(
            [{ kind: 'xp', icon: 'box', title: t('io.ok'), text: result.skill.title }, ...achievementToasts(fresh)],
            'roadmap',
            result.skill.id
        );
    }

    function doExport(skillId, anchor) {
        const skill = S.findSkill(state, seeded, skillId);
        if (!skill) return;
        const json = JSON.stringify(S.exportSkill(skill), null, 2);
        const ok = downloadText(`${slug(skill.title)}.skillquest.json`, json);
        openDialog(D.exportSheet(skill, json, ok), anchor);
    }

    /* ---------- share ---------- */

    async function openShare(anchor) {
        openDialog(D.shareSheet(''), anchor);
        const streak = S.computeStreak(state);
        const info = S.levelInfo(state.xp);
        const started = S.allSkills(state, seeded)
            .map((skill) => ({ skill, stats: S.skillStats(state, skill) }))
            .filter((entry) => entry.stats.started)
            .slice(0, 3);
        const labels = {
            dir: dir(),
            brand: t('app.name'),
            tagline: t('app.tagline'),
            levelValue: formatNumber(info.level),
            levelLabel: t('level.label', { n: formatNumber(info.level) }),
            xpText: t('hero.xpOf', { xp: formatNumber(state.xp), next: formatNumber(info.next) }),
            xpValue: formatNumber(state.xp),
            xpLabel: t('share.xp'),
            streakValue: formatNumber(streak.count),
            streakLabel: t('share.streak'),
            doneValue: formatNumber(S.completedChallenges(state, seeded)),
            doneLabel: t('share.done'),
            skillsTitle: t('share.skills'),
            skills: started.map((entry) => ({
                title: entry.skill.title,
                pct: entry.stats.pct,
                label: formatPercent(entry.stats.pct),
            })),
            pct: info.pct,
            footer: t('share.footer'),
            date: formatDate(new Date()),
        };
        let url = '';
        try {
            url = await drawShareCard(labels);
        } catch (err) {
            url = '';
        }
        if (url) {
            panel.innerHTML = D.shareSheet(url);
            if (!state.flags.shared) {
                state.flags.shared = true;
                const fresh = S.evaluateAchievements(state, seeded);
                persist();
                if (fresh.length) toast(achievementToasts(fresh));
            }
        }
    }

    /* ---------- confirms ---------- */

    function askConfirm(type, skillId, title, body, label, danger, anchor) {
        pendingConfirm = { type, skillId };
        openDialog(D.confirmSheet(title, body, label, danger), anchor);
    }

    function runConfirm() {
        const pending = pendingConfirm;
        pendingConfirm = null;
        if (!pending) return;
        if (pending.type === 'reset-all') {
            const lang = state.lang;
            const soundOn = state.sound;
            state = S.resetAll();
            state.lang = lang;
            state.sound = soundOn;
            persist();
            closeDialog();
            go('home');
            toast([{ kind: 'info', icon: 'trash', title: t('settings.resetDone') }]);
        } else if (pending.type === 'reset-skill') {
            const skill = S.findSkill(state, seeded, pending.skillId);
            if (skill) S.resetSkill(state, skill);
            persist();
            closeDialog();
            render();
        } else if (pending.type === 'delete-skill') {
            S.removeCustomSkill(state, pending.skillId);
            persist();
            closeDialog();
            go('home');
        }
    }

    /* ---------- language ---------- */

    function setLang(code) {
        state.lang = code;
        setLocale(code);
        seeded = content();
        persist();
        closeDialog();
        render();
        sound.play('tap');
    }

    /* ---------- events ---------- */

    function handleAction(act, element) {
        const id = element.dataset.id;
        switch (act) {
            case 'tab':
                go(element.dataset.view);
                break;
            case 'go-settings':
                go('settings');
                break;
            case 'open-skill':
                go('roadmap', id);
                break;
            case 'open-challenge':
                openChallenge(id, element);
                break;
            case 'create':
                startCreate(element);
                break;
            case 'import':
                openImport(element);
                break;
            case 'export-skill':
            case 'do-export':
                doExport(id, element);
                break;
            case 'share':
                openShare(element);
                break;
            case 'delete-skill': {
                const skill = S.findSkill(state, seeded, id);
                if (!skill) break;
                askConfirm('delete-skill', id, t('common.delete'), `${skill.title} — ${t('settings.resetHint')}`, t('common.delete'), true, element);
                break;
            }
            case 'reset-skill': {
                const skill = S.findSkill(state, seeded, id);
                if (!skill) break;
                askConfirm('reset-skill', id, t('roadmap.resetSkill'), t('settings.resetConfirm'), t('roadmap.resetSkill'), true, element);
                break;
            }
            case 'reset-all':
                askConfirm('reset-all', null, t('settings.reset'), t('settings.resetConfirm'), t('settings.resetYes'), true, element);
                break;
            case 'confirm-yes':
                runConfirm();
                break;
            case 'close-dialog':
                closeDialog();
                break;
            case 'complete-challenge':
                completeCurrent();
                break;
            case 'undo-challenge':
                undoCurrent();
                break;
            case 'save-proof':
                saveProof();
                break;
            case 'draft-add-stage':
                draft.stages.push({ title: '', challenges: [{ title: '', kind: 'build', xp: 20 }] });
                rerenderCreate('');
                break;
            case 'draft-del-stage':
                if (draft.stages.length > 1) draft.stages.splice(Number(element.dataset.i), 1);
                rerenderCreate('');
                break;
            case 'draft-add-ch': {
                const stage = draft.stages[Number(element.dataset.i)];
                if (stage) stage.challenges.push({ title: '', kind: 'build', xp: 20 });
                rerenderCreate('');
                break;
            }
            case 'draft-del-ch': {
                const stage = draft.stages[Number(element.dataset.i)];
                if (stage && stage.challenges.length > 1) stage.challenges.splice(Number(element.dataset.j), 1);
                rerenderCreate('');
                break;
            }
            case 'save-skill':
                saveSkill();
                break;
            case 'set-lang':
                setLang(element.dataset.lang);
                break;
            case 'lang':
                openDialog(D.langSheet(state, localeList()), element);
                break;
            case 'auth-signin':
                doAuth(false);
                break;
            case 'auth-signup':
                doAuth(true);
                break;
            case 'auth-signout':
                doSignOut();
                break;
            case 'set-theme':
                state.theme = ['light', 'dark', 'system'].includes(element.dataset.theme) ? element.dataset.theme : 'system';
                applyTheme();
                persist();
                render();
                break;
            case 'auth-google':
                sync.startGoogle();
                break;
            case 'auth-mode':
                auth.mode = auth.mode === 'signup' ? 'signin' : 'signup';
                auth.error = '';
                render();
                break;
            case 'toggle-sound':
                state.sound = !state.sound;
                sound.setEnabled(state.sound);
                persist();
                render();
                if (state.sound) sound.play('tap');
                break;
            case 'do-import':
                runImport();
                break;
            case 'install':
                install.promptInstall();
                render();
                break;
            case 'download-share':
                break;
            default:
                break;
        }
    }

    app.addEventListener('click', (event) => {
        const target = event.target.closest('[data-act]');
        if (!target) return;
        if (target.tagName === 'A' && target.dataset.act === 'download-share') return;
        event.preventDefault();
        handleAction(target.dataset.act, target);
    });

    app.addEventListener('input', (event) => {
        const authField = event.target.closest('[data-auth]');
        if (authField) {
            if (authField.dataset.auth === 'email') auth.email = authField.value;
            else if (authField.dataset.auth === 'password') auth.password = authField.value;
            return;
        }
        const field = event.target.closest('[data-draft]');
        if (!field || !draft) return;
        const kind = field.dataset.draft;
        const i = Number(field.dataset.i);
        const j = Number(field.dataset.j);
        if (kind === 'title') draft.title = field.value;
        else if (kind === 'stage-title') draft.stages[i].title = field.value;
        else if (kind === 'ch-title') draft.stages[i].challenges[j].title = field.value;
        else if (kind === 'ch-kind') draft.stages[i].challenges[j].kind = field.value;
        else if (kind === 'ch-xp') draft.stages[i].challenges[j].xp = Number(field.value) || 0;
    });

    app.addEventListener('change', async (event) => {
        const input = event.target.closest('[data-role="import-file"]');
        if (!input || !input.files || !input.files[0]) return;
        try {
            const text = await readFile(input.files[0]);
            const area = panel.querySelector('#sq-import-text');
            if (area) area.value = text;
        } catch (err) {
            const area = panel.querySelector('.sq-error');
            if (area) area.textContent = t('io.fail');
        }
    });

    app.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        const target = event.target.closest('[role="button"][data-act]');
        if (!target) return;
        event.preventDefault();
        handleAction(target.dataset.act, target);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && dialogOpen()) closeDialog();
    });

    render();

    // Signed in already? Join the account's copy with this device's copy.
    if (auth.user) {
        syncNow();
    } else if (auth.google) {
        // Back from Google: the tokens are in the address bar.
        sync.finishGoogle()
            .then((signedIn) => {
                if (!signedIn) return;
                auth.user = signedIn;
                syncNow();
            })
            .catch((err) => {
                auth.error = (err && err.code) || 'unknown';
                render();
            });
    }

    return {
        destroy() {
            root.innerHTML = '';
        },
        getState() {
            return state;
        },
        /**
         * The viewer's store can answer after the app has mounted. When the
         * saved progress arrives late, put it in place instead of showing an
         * empty app that would overwrite it on the next save.
         */
        replaceState(raw) {
            if (!raw) return false;
            const next = S.normalize(raw);
            if (JSON.stringify(next) === JSON.stringify(state)) return false;
            state = next;
            sound.setEnabled(state.sound);
            if (state.lang) {
                setLocale(state.lang);
                seeded = content();
            }
            if (view.name === 'roadmap' && !S.findSkill(state, seeded, view.skillId)) view = { name: 'home', skillId: null };
            render();
            return true;
        },
    };
}
