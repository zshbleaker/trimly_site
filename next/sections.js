// Shared site chrome + structure-draft demos below the hero.

(() => {
    // Language menu: close when clicking outside or pressing Escape.
    const menus = () => document.querySelectorAll("details.lang-menu[open]");
    document.addEventListener("click", e => {
        for (const menu of menus()) {
            if (!menu.contains(e.target)) {
                menu.removeAttribute("open");
            }
        }
    });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") {
            return;
        }
        for (const menu of menus()) {
            menu.removeAttribute("open");
        }
    });
})();

(() => {
    // 06 Shoot Log: grade the Photos grid once it scrolls into view.
    const library = document.querySelector('[data-grade]');
    if (!library) {
        return;
    }
    const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
            io.disconnect();
            library.classList.add('is-graded');
        }
    }, { threshold: 0.5 });
    io.observe(library);
})();

(() => {
    // Galleries: one slide at a time, swiped, dragged, or stepped with the arrows, dots or chips.
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    for (const gal of document.querySelectorAll('[data-gallery]')) {
        const track = gal.querySelector('[data-gal-track]');
        const slides = [...track.children];
        const prev = gal.querySelector('[data-gal-prev]');
        const next = gal.querySelector('[data-gal-next]');
        const dotsBox = gal.querySelector('[data-gal-dots]');
        const tabsBox = gal.querySelector('[data-gal-tabs]');
        const tabs = [...gal.querySelectorAll('[data-gal-tabs] button')];
        const rtl = () => getComputedStyle(track).direction === 'rtl';
        // Distance from the track's leading edge to a slide's leading edge, in reading direction.
        const offset = slide => {
            const t = track.getBoundingClientRect();
            const r = slide.getBoundingClientRect();
            return rtl() ? t.right - r.right : r.left - t.left;
        };
        const atEnd = () => Math.abs(track.scrollLeft) >= track.scrollWidth - track.clientWidth - 2;
        let current = -1;

        const dots = slides.map((slide, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.setAttribute('aria-label', `${i + 1} / ${slides.length}`);
            b.addEventListener('click', () => go(i));
            dotsBox?.append(b);
            return b;
        });
        tabs.forEach((tab, i) => tab.addEventListener('click', () => go(i)));

        const go = i => {
            i = Math.max(0, Math.min(slides.length - 1, i));
            const by = offset(slides[i]);
            track.scrollBy({ left: rtl() ? -by : by, behavior: reduced.matches ? 'auto' : 'smooth' });
        };
        const update = () => {
            let best = 0;
            if (atEnd()) {
                best = slides.length - 1;
            } else {
                let min = Infinity;
                slides.forEach((s, i) => {
                    const d = Math.abs(offset(s));
                    if (d < min) { min = d; best = i; }
                });
            }
            if (best === current) {
                return;
            }
            current = best;
            slides.forEach((s, i) => s.classList.toggle('is-current', i === best));
            dots.forEach((d, i) => d.setAttribute('aria-current', String(i === best)));
            tabs.forEach((t, i) => t.setAttribute('aria-current', String(i === best)));
            if (tabsBox && tabs[best]) {
                const box = tabsBox.getBoundingClientRect();
                const tab = tabs[best].getBoundingClientRect();
                const shift = tab.left < box.left ? tab.left - box.left :
                    tab.right > box.right ? tab.right - box.right : 0;
                if (shift) tabsBox.scrollBy({ left: shift, behavior: reduced.matches ? 'auto' : 'smooth' });
            }
            if (prev) prev.disabled = best === 0;
            if (next) next.disabled = best === slides.length - 1;
        };
        prev?.addEventListener('click', () => go(current - 1));
        next?.addEventListener('click', () => go(current + 1));
        track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
        addEventListener('resize', () => { current = -1; update(); });

        // Arrow keys while focus is inside the gallery.
        gal.addEventListener('keydown', e => {
            if (e.target.closest('pre')) {
                return;
            }
            const step = { ArrowRight: rtl() ? -1 : 1, ArrowLeft: rtl() ? 1 : -1 }[e.key];
            if (step) {
                e.preventDefault();
                go(current + step);
            }
        });

        // Mouse drag (touch and trackpads already scroll natively).
        let drag = null;
        track.addEventListener('pointerdown', e => {
            if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('pre, button, a')) {
                return;
            }
            drag = { x: e.clientX, left: track.scrollLeft, start: current, moved: false };
        });
        addEventListener('pointermove', e => {
            if (!drag) {
                return;
            }
            const dx = e.clientX - drag.x;
            if (!drag.moved && Math.abs(dx) > 4) {
                drag.moved = true;
                track.classList.add('is-dragging');
            }
            if (drag.moved) {
                track.scrollLeft = drag.left - dx;
            }
        });
        addEventListener('pointerup', e => {
            if (!drag) {
                return;
            }
            const { moved, x, start } = drag;
            drag = null;
            if (!moved) {
                return;
            }
            // Keep the class until the click that ends the drag has been swallowed.
            setTimeout(() => track.classList.remove('is-dragging'));
            // A flick of 60px is enough to move one slide in that direction.
            const dx = (e.clientX - x) * (rtl() ? -1 : 1);
            const to = dx < -60 ? start + 1 : dx > 60 ? start - 1 : start;
            requestAnimationFrame(() => go(to));
        });
        // Swallow the click that ends a drag.
        track.addEventListener('click', e => {
            if (track.classList.contains('is-dragging')) {
                e.preventDefault();
            }
        }, true);

        update();
        gal.classList.add('is-ready');
    }
})();

(() => {
    // "Learn more": long explanations live in a modal sheet.
    for (const btn of document.querySelectorAll('[data-more]')) {
        const dialog = document.getElementById(btn.dataset.more);
        if (!dialog) {
            continue;
        }
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.addEventListener('click', () => dialog.showModal());
        dialog.querySelector('[data-more-close]')?.addEventListener('click', () => dialog.close());
        // Click on the backdrop (the dialog box itself, outside the sheet) closes it.
        dialog.addEventListener('click', e => {
            if (e.target === dialog) {
                dialog.close();
            }
        });
    }
})();
