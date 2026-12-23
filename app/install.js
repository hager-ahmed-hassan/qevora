// install.js — add to home screen, when the browser offers it.
// Inside a hosted File frame the app cannot be installed, so it stays quiet.

let deferred = null;
let onChange = null;

export function initInstall(listener) {
    onChange = listener || null;
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferred = event;
        if (onChange) onChange();
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        if (onChange) onChange();
    });
}

function embedded() {
    try {
        return window.top !== window.self;
    } catch (err) {
        return true; // cross-origin parent: we are in someone else's frame
    }
}

/** 'prompt' | 'ios' | 'done' | '' */
export function installMode() {
    if (typeof window === 'undefined') return '';
    try {
        if (window.matchMedia('(display-mode: standalone)').matches) return 'done';
    } catch (err) {
        /* matchMedia is optional */
    }
    if (typeof navigator !== 'undefined' && navigator.standalone) return 'done';
    if (embedded()) return '';
    if (deferred) return 'prompt';
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) return 'ios';
    return '';
}

export function promptInstall() {
    if (!deferred) return false;
    try {
        deferred.prompt();
        deferred = null;
        return true;
    } catch (err) {
        deferred = null;
        return false;
    }
}
