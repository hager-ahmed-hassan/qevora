// i18n.js — the translation layer.
// Every visible string in the app goes through t() / tp(). A locale is one
// self-contained file: UI strings plus the seeded skill content, so adding a
// language means adding one file and one line to LOCALES.

import ar from './locales/ar.js';
import en from './locales/en.js';
import fr from './locales/fr.js';
import es from './locales/es.js';
import { PRODUCT } from './config.js';

export const LOCALES = { ar, en, fr, es };

// The product's name and its tagline come from config.js, never from a locale
// file, so renaming the product is one edit there. Each language keeps its own
// tagline, and every place that shows the name reads it from here.
function brandLocales() {
    Object.keys(LOCALES).forEach((code) => {
        const strings = LOCALES[code] && LOCALES[code].strings;
        if (!strings) return;
        strings.app = {
            name: PRODUCT.name,
            tagline: PRODUCT.taglines[code] || PRODUCT.taglines.en,
        };
        if (strings.share && typeof strings.share.footer === 'string') {
            strings.share.footer = strings.share.footer.replace(/\{name\}/g, PRODUCT.name);
        }
    });
}
brandLocales();
export const FALLBACK = 'en';
export const LANG_KEY = 'skillquest.lang.v1';

let current = LOCALES[FALLBACK];

/** Pick a locale, falling back to English for unknown codes. */
export function setLocale(code) {
    current = LOCALES[code] || LOCALES[FALLBACK];
    return current;
}

export function locale() {
    return current;
}

export function localeList() {
    return Object.keys(LOCALES).map((code) => ({
        code,
        name: LOCALES[code].name,
        english: LOCALES[code].english,
        dir: LOCALES[code].dir,
    }));
}

export function dir() {
    return current.dir;
}

export function isRTL() {
    return current.dir === 'rtl';
}

/** The best locale for the browser, when the user has not chosen one yet. */
export function guessLocale(candidates) {
    const list = candidates || (typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : []);
    for (const tag of list) {
        const base = String(tag || '').toLowerCase().split('-')[0];
        if (LOCALES[base]) return base;
    }
    return FALLBACK;
}

function walk(dict, key) {
    if (!dict) return undefined;
    let node = dict;
    for (const part of String(key).split('.')) {
        if (node == null || typeof node !== 'object') return undefined;
        node = node[part];
    }
    return node;
}

function interpolate(text, vars) {
    if (!vars) return text;
    return String(text).replace(/\{(\w+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
    );
}

function resolve(key) {
    const own = walk(current.strings, key);
    if (own !== undefined) return own;
    return walk(LOCALES[FALLBACK].strings, key);
}

/**
 * Translate a UI string. Missing keys fall back to English, then to the key
 * itself, so a half-translated locale never shows a blank.
 */
export function t(key, vars) {
    const value = resolve(key);
    if (typeof value === 'string') return interpolate(value, vars);
    if (value === undefined) return key;
    return String(value);
}

/**
 * A list of strings (encouragement lines and the like). Falls back to English
 * when the locale has no list of its own.
 */
export function tList(key) {
    const own = walk(current.strings, key);
    if (Array.isArray(own)) return own.slice();
    const fallback = walk(LOCALES[FALLBACK].strings, key);
    return Array.isArray(fallback) ? fallback.slice() : [];
}

/**
 * Translate a plural string. The locale entry is an object keyed by CLDR plural
 * category (zero, one, two, few, many, other); we pick the right one with
 * Intl.PluralRules and fall back to `other`.
 */
export function tp(key, count, vars) {
    const value = resolve(key);
    const n = Number(count) || 0;
    if (value && typeof value === 'object') {
        let category = 'other';
        try {
            category = new Intl.PluralRules(current.code).select(n);
        } catch (err) {
            category = n === 1 ? 'one' : 'other';
        }
        const text = value[category] !== undefined ? value[category] : value.other !== undefined ? value.other : '';
        return interpolate(text, Object.assign({ n: formatNumber(n) }, vars));
    }
    return t(key, Object.assign({ n: formatNumber(n) }, vars));
}

/** True when a plural key exists in this locale. */
export function hasPlural(key) {
    const value = resolve(key);
    return Boolean(value && typeof value === 'object');
}

// Arabic uses its own digits; the other locales use Latin ones. Kept on the
// locale record so a new language only has to name its numbering system.
export function numberLocale() {
    return current.numberLocale || current.code;
}

export function formatNumber(value, options) {
    try {
        return new Intl.NumberFormat(numberLocale(), options || {}).format(value);
    } catch (err) {
        return String(value);
    }
}

export function formatPercent(fraction, options) {
    const opts = Object.assign({ style: 'percent', maximumFractionDigits: 0 }, options || {});
    return formatNumber(fraction, opts);
}

export function formatDate(value, options) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const opts = Object.assign({ day: 'numeric', month: 'short', year: 'numeric' }, options || {});
    try {
        return new Intl.DateTimeFormat(numberLocale(), opts).format(date);
    } catch (err) {
        return date.toDateString();
    }
}

/** The seeded skills, in the current locale. */
export function content() {
    return current.skills || LOCALES[FALLBACK].skills || [];
}

/** Apply language + direction to an element, and to the document when asked. */
export function applyDirection(element, code, document_el) {
    const loc = LOCALES[code] || LOCALES[FALLBACK];
    if (element) {
        element.setAttribute('lang', loc.code);
        element.setAttribute('dir', loc.dir);
    }
    if (document_el) {
        document_el.setAttribute('lang', loc.code);
        document_el.setAttribute('dir', loc.dir);
    }
}
