// sound.js — tiny WebAudio blips. No files, no dependency, and it stays quiet
// when the user turned sound off or the browser blocks audio.
let ctx = null;
let enabled = true;

export function setEnabled(value) {
    enabled = value !== false;
}

function audio() {
    if (!enabled) return null;
    try {
        if (!ctx) {
            const Ctor = window.AudioContext || window.webkitAudioContext;
            if (!Ctor) return null;
            ctx = new Ctor();
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    } catch (err) {
        return null;
    }
}

function note(ac, freq, startAt, duration, gain) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, startAt);
    amp.gain.exponentialRampToValueAtTime(gain || 0.09, startAt + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(amp).connect(ac.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.02);
}

export function play(name) {
    const ac = audio();
    if (!ac) return;
    try {
        const now = ac.currentTime;
        if (name === 'complete') {
            note(ac, 523.25, now, 0.16);
            note(ac, 659.25, now + 0.09, 0.2);
        } else if (name === 'level') {
            note(ac, 523.25, now, 0.14);
            note(ac, 659.25, now + 0.1, 0.14);
            note(ac, 783.99, now + 0.2, 0.24);
        } else if (name === 'achievement') {
            note(ac, 880, now + 0.02, 0.14, 0.07);
            note(ac, 1174.66, now + 0.12, 0.2, 0.07);
        } else {
            note(ac, 392, now, 0.08, 0.05);
        }
    } catch (err) {
        /* audio is a nicety; never break the app over it */
    }
}
