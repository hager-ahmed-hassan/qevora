// dom.js — small helpers: escaping, icons, bars and rings.
// No framework, no dependency: everything is a string of HTML.

export const ACCENT = {
    terracotta: ['#c95f5b', '#963c39'],
    ochre: ['#d8b76a', '#83651c'],
    seafoam: ['#7f9c7d', '#4b6749'],
    purple: ['#987fa0', '#674f70'],
    blue: ['#5c76ad', '#3b5282'],
    orange: ['#e36d42', '#a2451e'],
};

export function accentStyle(accent) {
    const pair = ACCENT[accent] || ACCENT.blue;
    return `--sq-accent:${pair[0]};--sq-accent-deep:${pair[1]};--sq-accent-soft:${pair[0]}26`;
}

const PATHS = {
    book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5zM19 18v3H6.5',
    hammer: 'M13.5 3.5l7 7-2.5 2.5-7-7zM11 6L4 13l3 3 7-7M4 20l4-4',
    repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
    target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 3v2',
    spark: 'M12 2.5l2.3 6.2 6.2 2.3-6.2 2.3L12 19.5l-2.3-6.2L3.5 11l6.2-2.3z',
    flag: 'M6 21V3M6 4h11l-2.2 3.5L17 11H6',
    medal: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8 13l-2 8 6-3 6 3-2-8',
    flame: 'M12 2c3 4 6 6 6 10a6 6 0 1 1-12 0c0-2 1-3.6 2-5 .5 2 1.4 3 2.4 3.5C10.6 8 11 5 12 2z',
    star: 'M12 3l2.8 6 6.2.7-4.6 4.2 1.3 6.1L12 17l-5.7 3 1.3-6.1L3 9.7 9.2 9z',
    wand: 'M4 20L15 9M14 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
    pin: 'M12 21s6-5.7 6-10a6 6 0 1 0-12 0c0 4.3 6 10 6 10zm0-8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
    layers: 'M12 3l8 4.5-8 4.5-8-4.5zM4 12l8 4.5 8-4.5M4 16.5L12 21l8-4.5',
    sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
    bolt: 'M13 2L4 14h6l-1 8 9-12h-6z',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8',
    crown: 'M3 8l4 3 5-6 5 6 4-3-2 11H5z',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm3.5 5.5l-2 5.5-5.5 2 2-5.5z',
    palette: 'M12 3a9 9 0 0 0 0 18c1.6 0 2-1.2 1.4-2.2-.7-1.2.2-2.3 1.5-2.3H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5zM8 9v.01M12 7v.01M16 9v.01M7 13v.01',
    skull: 'M6 11a6 6 0 1 1 12 0v3l-2 2v3H8v-3l-2-2zM10 11v.01M14 11v.01M11 17h2',
    moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
    box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
    send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
    lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
    check: 'M4 12.5l5 5L20 6.5',
    chevron: 'M15 5l-7 7 7 7',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3H9.8l-.4 2.5a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.5h4.4l.4-2.5a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
    plus: 'M12 5v14M5 12h14',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
    upload: 'M12 16V4M7 9l5-5 5 5M4 21h16',
    share: 'M12 16V3M8 7l4-4 4 4M5 13v7h14v-7',
    arrow: 'M19 12H5M11 6l-6 6 6 6',
    sound: 'M4 9h4l5-4v14l-5-4H4zM17 8a6 6 0 0 1 0 8',
    mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    hourglass: 'M7 3h10v4l-5 5 5 5v4H7v-4l5-5-5-5z',
};

export function icon(name, cls) {
    const path = PATHS[name] || PATHS.spark;
    const klass = cls ? ` ${cls}` : '';
    return `<svg class="sq-i${klass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
}

export function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** A horizontal progress bar. `pct` is 0..1. */
export function bar(pct, cls) {
    const value = Math.max(0, Math.min(1, Number(pct) || 0));
    return `<div class="sq-bar${cls ? ` ${cls}` : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(value * 100)}"><i style="--sq-p:${(value * 100).toFixed(1)}%"></i></div>`;
}

/** A small progress ring, used on skill cards and the profile. */
export function ring(pct, size) {
    const value = Math.max(0, Math.min(1, Number(pct) || 0));
    const r = 15.5;
    const c = 2 * Math.PI * r;
    const dash = (value * c).toFixed(2);
    const s = size || 40;
    const fill =
        value > 0.004
            ? `<circle class="sq-ring-fill" cx="20" cy="20" r="${r}" fill="none" stroke-width="3" stroke-linecap="round"
            stroke-dasharray="${dash} ${c.toFixed(2)}" transform="rotate(-90 20 20)"/>`
            : '';
    return `<svg class="sq-ring" viewBox="0 0 40 40" width="${s}" height="${s}" aria-hidden="true" focusable="false">
        <circle class="sq-ring-track" cx="20" cy="20" r="${r}" fill="none" stroke-width="3"/>${fill}
    </svg>`;
}

export function isLink(text) {
    return /^https?:\/\//i.test(String(text || '').trim());
}

/** Render a proof value: a link becomes an anchor, anything else plain text. */
export function proofHtml(text) {
    const value = String(text || '').trim();
    if (!value) return '';
    if (isLink(value)) {
        const safe = esc(value);
        return `<a class="sq-link" href="${safe}" target="_blank" rel="noreferrer noopener">${safe}</a>`;
    }
    return esc(value);
}
