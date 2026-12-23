// rewards.js — the moment after a completion: a rotating line, sparkles, an
// XP burst and a bar that fills. Plain DOM, no dependency, and it never sits
// over a tap: the layer is pointer-events none and clears itself.
import { tList } from './i18n.js';

/** normal < level up < boss */
export function tierOf(result) {
    if (!result) return 'normal';
    if (result.isBoss) return 'boss';
    if (result.levelUp) return 'level';
    return 'normal';
}

/**
 * One encouraging line for this completion. A different line than the last
 * one is guaranteed whenever the locale has more than one, so the same words
 * never land twice in a row.
 */
export function pickLine(state, tier) {
    const key = tier === 'boss' ? 'cheer.boss' : tier === 'level' ? 'cheer.level' : 'cheer.lines';
    const list = tList(key).filter((line) => typeof line === 'string' && line.trim());
    if (!list.length) return '';
    const flags = state.flags || (state.flags = {});
    const last = flags.cheerLast || '';
    let pick = list[0];
    for (let i = 0; i < 12; i += 1) {
        pick = list[Math.floor(Math.random() * list.length)];
        if (list.length === 1 || pick !== last) break;
    }
    flags.cheerLast = pick;
    return pick;
}

const COLORS = ['#73a89a', '#d8b76a', '#c95f5b', '#987fa0', '#5c76ad', '#e36d42'];

/**
 * Sparkles around `element` plus a rising XP chip.
 * layer: the absolutely positioned, pointer-events:none element covering the app.
 */
export function celebrate(layer, element, options) {
    if (!layer || !element || !element.getBoundingClientRect) return;
    const opts = options || {};
    const tier = opts.tier || 'normal';
    const rect = element.getBoundingClientRect();
    const base = layer.getBoundingClientRect();
    let cx = rect.left - base.left + rect.width / 2;
    let cy = rect.top - base.top + Math.min(rect.height * 0.35, 80);

    // The sheet scrolls inside the overlay: keep the burst where the eye is,
    // inside the visible part of the sheet rather than wherever the box sits.
    const bounds = opts.bounds && opts.bounds.getBoundingClientRect ? opts.bounds.getBoundingClientRect() : null;
    if (bounds && bounds.height > 0) {
        const margin = 56;
        const minX = bounds.left - base.left + margin;
        const maxX = bounds.right - base.left - margin;
        const minY = bounds.top - base.top + margin;
        const maxY = bounds.bottom - base.top - margin;
        if (cy < minY || cy > maxY) cy = minY + (maxY - minY) * 0.32;
        cx = Math.max(minX, Math.min(maxX, cx));
    }
    const count = tier === 'boss' ? 40 : tier === 'level' ? 28 : 16;
    const reach = tier === 'boss' ? 150 : tier === 'level' ? 120 : 88;

    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
        const dot = document.createElement('i');
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
        const distance = reach * 0.6 + Math.random() * reach * 0.7;
        dot.className = 'sq-fx-dot';
        dot.style.left = `${cx.toFixed(0)}px`;
        dot.style.top = `${cy.toFixed(0)}px`;
        dot.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(0)}px`);
        dot.style.setProperty('--dy', `${(Math.sin(angle) * distance - reach * 0.25).toFixed(0)}px`);
        dot.style.setProperty('--rot', `${(Math.random() * 540 - 270).toFixed(0)}deg`);
        dot.style.setProperty('--dur', `${(680 + Math.random() * 520).toFixed(0)}ms`);
        dot.style.setProperty('--delay', `${(Math.random() * 140).toFixed(0)}ms`);
        dot.style.setProperty('--size', `${(tier === 'normal' ? 6 : 7) + Math.random() * 5}px`);
        dot.style.setProperty('--c', COLORS[i % COLORS.length]);
        frag.append(dot);
    }

    if (opts.xp) {
        const chip = document.createElement('span');
        chip.className = `sq-fx-xp sq-fx-xp-${tier}`;
        chip.textContent = opts.xp;
        chip.style.left = `${cx.toFixed(0)}px`;
        chip.style.top = `${cy.toFixed(0)}px`;
        frag.append(chip);
    }

    layer.append(frag);
    setTimeout(() => {
        layer.textContent = '';
    }, 1600);
}

/** Fill the celebration bar from where it was to where it is now. */
export function animateBar(element, before, after) {
    if (!element) return;
    const from = `${(Math.max(0, Math.min(1, before)) * 100).toFixed(1)}%`;
    const to = `${(Math.max(0, Math.min(1, after)) * 100).toFixed(1)}%`;
    element.style.transition = 'none';
    element.style.width = from;
    void element.offsetWidth;
    element.style.transition = '';
    requestAnimationFrame(() => {
        element.style.width = to;
    });
}
