// dialogs.js — the sheets: challenge, create, language, share, import, confirm.
import { t, tp, formatNumber, formatDate } from './i18n.js';
import { icon, esc, bar, accentStyle } from './dom.js';
import { challengeXp, levelInfo, KINDS } from './state.js';

export function sheetHead(title, extra) {
    return `<header class="sq-sheet-head">
        <div class="sq-sheet-titles">${extra || ''}<h2 class="sq-sheet-title">${esc(title)}</h2></div>
        <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
    </header>`;
}

export function toastHtml(entries) {
    if (!entries || !entries.length) return '';
    return entries
        .map(
            (entry) => `<div class="sq-toast sq-toast-${entry.kind || 'info'}">
                <span class="sq-toast-icon">${icon(entry.icon || 'spark')}</span>
                <span class="sq-toast-body"><b>${esc(entry.title)}</b>${entry.text ? `<span>${esc(entry.text)}</span>` : ''}</span>
            </div>`
        )
        .join('');
}

/**
 * The challenge sheet. `result` is the completion result when there is one,
 * `extra` the reward moment that goes with it: the tier and its line.
 */
export function challengeSheet(state, skill, challenge, result, extra) {
    const done = Boolean(state.done[challenge.id]);
    const xp = challengeXp(challenge, challenge.isBoss);
    const proof = state.proof[challenge.id];
    const info = levelInfo(state.xp);
    const tier = (extra && extra.tier) || 'normal';
    const line = (extra && extra.line) || t('challenge.completedSub');

    const celebration = result
        ? `<div class="sq-celebrate${tier === 'normal' ? '' : ` is-${esc(tier)}`}">
            <div class="sq-celebrate-xp">${t('challenge.completed', { n: formatNumber(result.xp || 0) })}</div>
            <div class="sq-celebrate-sub">${esc(line)}</div>
            ${tier === 'boss' ? `<div class="sq-celebrate-badge">${icon('skull')}${t('boss.label')}</div>` : ''}
            ${result.levelUp ? `<div class="sq-celebrate-level">${icon('crown')}${t('toast.levelUp', { n: formatNumber(result.level) })}</div>` : ''}
            ${bar(info.pct, 'sq-bar-sm')}
        </div>`
        : '';

    return `<div class="sq-sheet" data-skill="${esc(skill.id)}" data-id="${esc(challenge.id)}">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles">
                <div class="sq-sheet-tags">
                    <span class="sq-kind sq-kind-${esc(challenge.kind)}">${t(`kind.${challenge.kind}`)}</span>
                    ${challenge.isBoss ? `<span class="sq-boss-tag">${t('boss.label')}</span>` : ''}
                </div>
                <h2 class="sq-sheet-title">${esc(challenge.title)}</h2>
            </div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <div class="sq-toast-slot" aria-live="polite"></div>
        ${challenge.desc ? `<p class="sq-sheet-desc">${esc(challenge.desc)}</p>` : ''}
        <div class="sq-xp-line">
            <span class="sq-xp-pill">${t('challenge.xp', { n: formatNumber(xp) })}</span>
            <span class="sq-sheet-skill">${t('challenge.from', { skill: skill.title })}</span>
        </div>
        ${challenge.isBoss ? `<p class="sq-boss-hint">${icon('shield')}${t('boss.hint')}</p>` : ''}
        ${celebration}
        <div class="sq-proof">
            <label class="sq-proof-label" for="sq-proof-input">${t('proof.label')}</label>
            <p class="sq-hint">${t('proof.hint')}</p>
            <textarea class="sq-textarea" id="sq-proof-input" rows="2" placeholder="${t('proof.placeholder')}">${esc(proof ? proof.text : '')}</textarea>
            <div class="sq-proof-actions">
                <button class="sq-btn sq-btn-quiet sq-btn-sm" type="button" data-act="save-proof">${icon('pin')}${t('proof.save')}</button>
                <span class="sq-proof-status" role="status" data-proof-status></span>
            </div>
        </div>
        <div class="sq-sheet-foot">
            ${
                done
                    ? `<button class="sq-btn sq-btn-quiet" type="button" data-act="undo-challenge">${icon('repeat')}${t('challenge.undo')}</button>
                       <button class="sq-btn" type="button" data-act="close-dialog">${t('challenge.close')}</button>`
                    : `<button class="sq-btn" type="button" data-act="complete-challenge">${icon('check')}${t('challenge.markDone')}</button>`
            }
        </div>
    </div>`;
}

/* ---------- create ---------- */

function kindOptions(selected) {
    return KINDS.map((kind) => `<option value="${kind}"${kind === selected ? ' selected' : ''}>${t(`kind.${kind}`)}</option>`).join('');
}

export function createSheet(draft, error) {
    const stages = draft.stages
        .map(
            (stage, i) => `<li class="sq-draft-stage" data-stage="${i}">
                <div class="sq-draft-head">
                    <span class="sq-draft-kicker">${t('create.stageN', { n: formatNumber(i + 1) })}</span>
                    ${draft.stages.length > 1 ? `<button class="sq-icon-btn sq-icon-sm" type="button" data-act="draft-del-stage" data-i="${i}" aria-label="${t('create.remove')}">${icon('trash')}</button>` : ''}
                </div>
                <input class="sq-input" data-draft="stage-title" data-i="${i}" value="${esc(stage.title)}" placeholder="${t('create.stagePlaceholder')}" aria-label="${t('create.stageName')}">
                <ul class="sq-draft-chals">
                    ${stage.challenges
                        .map(
                            (challenge, j) => `<li class="sq-draft-chal">
                                <input class="sq-input sq-input-sm" data-draft="ch-title" data-i="${i}" data-j="${j}" value="${esc(challenge.title)}" placeholder="${t('create.challengePlaceholder')}" aria-label="${t('create.challengeTitle')}">
                                <div class="sq-draft-chal-row">
                                    <select class="sq-select" data-draft="ch-kind" data-i="${i}" data-j="${j}" aria-label="${t('create.kind')}">${kindOptions(challenge.kind)}</select>
                                    <input class="sq-input sq-input-xp" type="number" min="5" max="200" step="5" data-draft="ch-xp" data-i="${i}" data-j="${j}" value="${esc(challenge.xp)}" aria-label="${t('create.xp')}">
                                    <span class="sq-draft-xp-label">${t('common.xp')}</span>
                                    ${stage.challenges.length > 1 ? `<button class="sq-icon-btn sq-icon-sm" type="button" data-act="draft-del-ch" data-i="${i}" data-j="${j}" aria-label="${t('create.remove')}">${icon('trash')}</button>` : ''}
                                </div>
                            </li>`
                        )
                        .join('')}
                </ul>
                <button class="sq-btn sq-btn-quiet sq-btn-sm" type="button" data-act="draft-add-ch" data-i="${i}">${icon('plus')}${t('create.addChallenge')}</button>
            </li>`
        )
        .join('');

    return `<div class="sq-sheet sq-sheet-tall">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${t('create.title')}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <div class="sq-toast-slot" aria-live="polite"></div>
        <p class="sq-sheet-desc">${t('create.sub')}</p>
        <label class="sq-proof-label" for="sq-skill-name">${t('create.nameLabel')}</label>
        <input class="sq-input" id="sq-skill-name" data-draft="title" value="${esc(draft.title)}" placeholder="${t('create.namePlaceholder')}">
        <ol class="sq-draft-stages">${stages}</ol>
        <button class="sq-btn sq-btn-ghost sq-btn-sm" type="button" data-act="draft-add-stage">${icon('plus')}${t('create.addStage')}</button>
        <p class="sq-error" role="alert">${error ? esc(error) : ''}</p>
        <div class="sq-sheet-foot">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="close-dialog">${t('create.cancel')}</button>
            <button class="sq-btn" type="button" data-act="save-skill">${t('create.save')}</button>
        </div>
    </div>`;
}

/* ---------- language ---------- */

export function langSheet(state, locales) {
    const items = locales
        .map(
            (loc) => `<button class="sq-lang${loc.code === state.lang ? ' is-on' : ''}" type="button" data-act="set-lang" data-lang="${loc.code}">
                <span class="sq-lang-native" dir="${loc.dir}">${esc(loc.name)}</span>
                ${loc.name === loc.english ? '' : `<span class="sq-lang-en">${esc(loc.english)}</span>`}
                ${loc.code === state.lang ? icon('check') : ''}
            </button>`
        )
        .join('');
    return `<div class="sq-sheet">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${t('settings.language')}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <p class="sq-sheet-desc">${t('settings.languageHint')}</p>
        <div class="sq-langs">${items}</div>
    </div>`;
}

/* ---------- share ---------- */

export function shareSheet(imageUrl) {
    return `<div class="sq-sheet">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${t('share.title')}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <div class="sq-toast-slot" aria-live="polite"></div>
        <p class="sq-sheet-desc">${t('share.sub')}</p>
        <div class="sq-share-stage">${imageUrl ? `<img class="sq-share-img" src="${imageUrl}" alt="${t('share.title')}">` : ''}</div>
        <div class="sq-sheet-foot">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="close-dialog">${t('common.close')}</button>
            ${imageUrl ? `<a class="sq-btn" href="${imageUrl}" download="skillquest.png" data-act="download-share">${icon('download')}${t('share.save')}</a>` : ''}
        </div>
        <p class="sq-hint">${t('share.hint')}</p>
    </div>`;
}

/* ---------- import / export ---------- */

export function importSheet(error, value) {
    return `<div class="sq-sheet">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${t('io.import')}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <div class="sq-toast-slot" aria-live="polite"></div>
        <p class="sq-sheet-desc">${t('io.importHint')}</p>
        <input class="sq-input" type="file" accept="application/json,.json" data-role="import-file" aria-label="${t('io.import')}">
        <textarea class="sq-textarea" id="sq-import-text" rows="6" placeholder="${t('io.importPlaceholder')}">${esc(value || '')}</textarea>
        <p class="sq-error" role="alert">${error ? esc(error) : ''}</p>
        <div class="sq-sheet-foot">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="close-dialog">${t('common.cancel')}</button>
            <button class="sq-btn" type="button" data-act="do-import">${t('io.importButton')}</button>
        </div>
    </div>`;
}

export function exportSheet(skill, json, downloaded) {
    return `<div class="sq-sheet">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${t('io.export')}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <div class="sq-toast-slot" aria-live="polite"></div>
        <p class="sq-sheet-desc">${t('io.exportHint')}</p>
        <p class="sq-hint">${t('io.exportFallback')}<br>${t('io.copyHint')}</p>
        <textarea class="sq-textarea" id="sq-export-text" rows="8" readonly>${esc(json)}</textarea>
        <div class="sq-sheet-foot">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="close-dialog">${t('common.close')}</button>
            <button class="sq-btn" type="button" data-act="do-export" data-id="${esc(skill.id)}">${icon('download')}${t('io.export')}</button>
        </div>
    </div>`;
}

/* ---------- confirm ---------- */

export function confirmSheet(title, body, confirmLabel, danger) {
    return `<div class="sq-sheet sq-sheet-narrow">
        <header class="sq-sheet-head">
            <div class="sq-sheet-titles"><h2 class="sq-sheet-title">${esc(title)}</h2></div>
            <button class="sq-icon-btn sq-sheet-close" type="button" data-act="close-dialog" aria-label="${t('common.close')}">✕</button>
        </header>
        <p class="sq-sheet-desc">${esc(body)}</p>
        <div class="sq-sheet-foot">
            <button class="sq-btn sq-btn-quiet" type="button" data-act="close-dialog">${t('common.cancel')}</button>
            <button class="sq-btn ${danger ? 'sq-btn-danger' : ''}" type="button" data-act="confirm-yes">${esc(confirmLabel)}</button>
        </div>
    </div>`;
}
