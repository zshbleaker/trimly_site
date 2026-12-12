// Hero: a playhead scrubs one long recording, marks three clips, and each clip
// lifts off the timeline and lands on the desk as a print. On the way it also
// grabs one Live Photo: a short pause, a flash on the film, a LIVE badge.

(() => {
let cleanup = () => {};
const init = () => {
    const hero = document.querySelector('.hero');
    if (!hero) {
        return;
    }

    const DURATION_S = 4368; // 1:12:48
    const STRIP_FRAMES = 18;
    const WAVE_BARS = 150;
    const END_P = 0.965;
    const SPEED_IDLE = 0.85; // timeline fraction per second outside a clip
    const SPEED_MARKING = 0.22; // slower while a clip is being marked
    const HOLD_AFTER_MARK_MS = 140;
    const HOLD_FOR_STILL_MS = 320; // the shutter press

    const recorder = hero.querySelector('.recorder');
    const strip = hero.querySelector('[data-strip]');
    const wave = hero.querySelector('[data-wave]');
    const playhead = hero.querySelector('[data-playhead]');
    const tc = hero.querySelector('[data-tc]');
    const pill = hero.querySelector('[data-pill]');
    const count = hero.querySelector('[data-count]');
    const replay = hero.querySelector('[data-replay]');
    const live = hero.querySelector('[data-live]');
    const still = hero.querySelector('[data-still]');
    const stillP = still ? parseFloat(still.style.getPropertyValue('--p')) : 2;
    const ranges = [...hero.querySelectorAll('[data-range]')].map(el => ({
        el,
        a: parseFloat(el.style.getPropertyValue('--a')),
        b: parseFloat(el.style.getPropertyValue('--b')),
    }));
    const prints = [...hero.querySelectorAll('.print')];

    // Pill labels come from the page so each language can supply its own.
    const label = {
        scrubbing: recorder.dataset.tScrubbing,
        markStart: recorder.dataset.tMarkStart,
        markEnd: recorder.dataset.tMarkEnd,
        saved: recorder.dataset.tSaved,
        live: recorder.dataset.tLive,
    };

    prints.forEach(p => p.style.setProperty('--r', p.dataset.r || '0'));

    // Film strip
    for (let i = 1; i <= STRIP_FRAMES; i++) {
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.fetchPriority = 'low';
        img.src = `${strip.dataset.base || 'img/'}strip-${String(i).padStart(2, '0')}.webp`;
        img.alt = '';
        img.decoding = 'async';
        strip.appendChild(img);
    }

    // Waveform: quiet room tone, louder where the moments are
    let seed = 7;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    const centers = [...ranges.map(r => (r.a + r.b) / 2), ...(still ? [stillP] : [])];
    for (let i = 0; i < WAVE_BARS; i++) {
        const x = i / (WAVE_BARS - 1);
        let h = 0.12 + rand() * 0.28;
        for (const c of centers) {
            h += 0.7 * Math.exp(-((x - c) ** 2) / 0.0012) * (0.75 + rand() * 0.25);
        }
        const bar = document.createElement('i');
        bar.style.setProperty('--h', Math.min(1, h).toFixed(3));
        wave.appendChild(bar);
    }

    const formatTimecode = p => {
        const total = p * DURATION_S;
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = Math.floor(total % 60);
        const cs = Math.floor((total * 100) % 100);
        const pad = n => String(n).padStart(2, '0');
        return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
    };

    let playheadPosition;
    const setPlayhead = p => {
        if (p === playheadPosition) return;
        playheadPosition = p;
        playhead.style.setProperty('--p', p.toFixed(4));
        tc.textContent = formatTimecode(p);
    };

    const setPill = (text, state) => {
        pill.textContent = text;
        pill.classList.toggle('is-marking', state === 'marking');
        pill.classList.toggle('is-saved', state === 'saved');
    };

    const showFinalState = () => {
        ranges.forEach(r => {
            r.el.style.setProperty('--e', r.b);
            r.el.classList.remove('is-marking');
            r.el.classList.add('is-marked');
        });
        prints.forEach(p => p.classList.add('is-landed'));
        still?.classList.remove('is-flash');
        still?.classList.add('is-taken');
        setPlayhead(END_P);
        count.textContent = String(ranges.length);
        if (live) {
            live.textContent = still ? '1' : '0';
        }
        setPill(label.saved, 'saved');
    };

    // Lift a print from the film above its clip band to its slot on the desk (FLIP).
    const land = index => {
        const print = prints[index];
        const band = ranges[index].el.getBoundingClientRect();
        const film = strip.getBoundingClientRect();
        const from = { left: band.left, width: band.width, top: film.top, height: film.height };
        print.style.transform = 'none';
        const to = print.getBoundingClientRect();
        print.style.transform = '';
        const dx = from.left + from.width / 2 - (to.left + to.width / 2);
        const dy = from.top + from.height / 2 - (to.top + to.height / 2);
        const s = Math.max(0.12, from.width / to.width);
        const r = `${print.dataset.r || 0}deg`;

        print.classList.add('is-landed');
        print.animate(
            [
                { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)`, opacity: 0.4 },
                { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 40}px) scale(1.04) rotate(${r})`, opacity: 1, offset: 0.62 },
                { transform: `translate(0, 0) scale(1) rotate(${r})`, opacity: 1 },
            ],
            { duration: 780, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) {
        showFinalState();
        return;
    }

    let raf = 0;
    let startTimer = 0;
    let started = false;
    const stop = () => {
        clearTimeout(startTimer);
        startTimer = 0;
        cancelAnimationFrame(raf);
        raf = 0;
        hero.classList.remove('is-playing');
    };
    const cancelPrintAnimations = () => {
        prints.forEach(print => print.getAnimations().forEach(animation => animation.cancel()));
    };
    const run = () => {
        stop();
        started = true;
        hero.classList.add('is-playing');
        replay.hidden = true;
        ranges.forEach(r => {
            r.el.classList.remove('is-marking', 'is-marked');
            r.el.style.removeProperty('--e');
        });
        cancelPrintAnimations();
        prints.forEach(p => p.classList.remove('is-landed'));
        count.textContent = '0';
        if (live) {
            live.textContent = '0';
        }
        still?.classList.remove('is-taken', 'is-flash');
        setPill(label.scrubbing, null);

        let p = 0;
        let last = performance.now();
        let holdUntil = 0;
        let flashUntil = 0;
        let pillResetAt = 0;
        let landed = 0;
        let stillTaken = !still;

        const tick = now => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;

            if (now >= holdUntil) {
                const active = ranges.find(r => p >= r.a && p < r.b);
                p = Math.min(END_P, p + dt * (active ? SPEED_MARKING : SPEED_IDLE));
            }
            setPlayhead(p);

            if (flashUntil && now >= flashUntil) {
                still.classList.remove('is-flash');
                flashUntil = 0;
            }
            if (pillResetAt && now >= pillResetAt) {
                setPill(label.scrubbing, null);
                pillResetAt = 0;
            }
            if (!stillTaken && p >= stillP) {
                stillTaken = true;
                still.classList.add('is-taken', 'is-flash');
                flashUntil = now + 700;
                if (live) {
                    live.textContent = '1';
                }
                setPill(label.live, 'marking');
                holdUntil = now + HOLD_FOR_STILL_MS;
                pillResetAt = now + 1100;
            }

            ranges.forEach((r, i) => {
                if (p >= r.a && !r.el.classList.contains('is-marking') && !r.el.classList.contains('is-marked')) {
                    r.el.classList.add('is-marking');
                    setPill(label.markStart, 'marking');
                    pillResetAt = 0;
                }
                if (r.el.classList.contains('is-marking')) {
                    r.el.style.setProperty('--e', Math.min(p, r.b).toFixed(4));
                }
                if (p >= r.b && i === landed) {
                    r.el.classList.remove('is-marking');
                    r.el.classList.add('is-marked');
                    landed += 1;
                    count.textContent = String(landed);
                    setPill(label.markEnd, 'marking');
                    holdUntil = now + HOLD_AFTER_MARK_MS;
                    pillResetAt = now + 700;
                    land(i);
                }
            });

            if (p < END_P) {
                raf = requestAnimationFrame(tick);
            } else {
                stop();
                setPill(label.saved, 'saved');
                replay.hidden = false;
            }
        };
        raf = requestAnimationFrame(tick);
    };

    replay.addEventListener('click', run);
    hero.classList.add('hero-armed');
    setPlayhead(0);

    const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
            if (!started && !startTimer) startTimer = setTimeout(run, 80);
            return;
        }
        // Keep the finished desk visible on return, with replay available.
        if (raf) {
            showFinalState();
            replay.hidden = false;
        }
        stop();
        cancelPrintAnimations();
    });
    io.observe(recorder);
    cleanup = () => {
        io.disconnect();
        stop();
        cancelPrintAnimations();
    };
};
document.addEventListener('trimly:before-language-change', () => cleanup());
document.addEventListener('trimly:language-change', init);
init();
})();
