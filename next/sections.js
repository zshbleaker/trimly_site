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
    const tolerance = 1;
    for (const gal of document.querySelectorAll('[data-gallery]')) {
        const track = gal.querySelector('[data-gal-track]');
        const slides = [...track.children];
        const prev = gal.querySelector('[data-gal-prev]');
        const next = gal.querySelector('[data-gal-next]');
        const dotsBox = gal.querySelector('[data-gal-dots]');
        const tabsBox = gal.querySelector('[data-gal-tabs]');
        const tabs = [...gal.querySelectorAll('[data-gal-tabs] button')];
        const collabLayout = gal.closest('#devices') ? document.querySelector('#collab .collab-layout') : null;
        const behavior = () => reduced.matches ? 'auto' : 'smooth';
        let direction = 1;
        let positions = [];
        let current = -1;
        let requested = -1;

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
            if (!positions.at(-1)) {
                return;
            }
            requested = Math.max(0, Math.min(slides.length - 1, i));
            track.scrollTo({ left: direction * positions[requested], behavior: behavior() });
            update();
        };
        const setCurrent = best => {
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
                if (shift) tabsBox.scrollBy({ left: shift, behavior: behavior() });
            }
        };
        const update = () => {
            const left = direction * track.scrollLeft;
            if (prev) prev.disabled = left <= tolerance;
            if (next) next.disabled = left >= positions.at(-1) - tolerance;

            // Several cards can share the last reachable position. Keep the one the user selected.
            if (requested >= 0 && Math.abs(positions[requested] - left) <= tolerance) {
                setCurrent(requested);
                requested = -1;
                return;
            }
            let best = Math.max(0, current);
            positions.forEach((position, i) => {
                if (Math.abs(position - left) < Math.abs(positions[best] - left)) best = i;
            });
            setCurrent(best);
        };
        const refresh = () => {
            direction = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
            const bounds = slides.map(slide => slide.getBoundingClientRect());
            const start = direction === 1 ? bounds[0].left : bounds[0].right;
            const end = direction === 1 ? bounds.at(-1).right : bounds.at(-1).left;
            // Measure the cards themselves, excluding the page gutter.
            const contentWidth = direction * (end - start);
            const fits = contentWidth <= track.clientWidth + tolerance;
            collabLayout?.style.setProperty('--devices-gallery-width', `${contentWidth}px`);
            gal.classList.toggle('is-static', fits);
            dots.forEach(dot => { dot.disabled = fits; });
            tabs.forEach(tab => { tab.disabled = fits; });

            const max = fits ? 0 : track.scrollWidth - track.clientWidth;
            positions = bounds.map(rect => {
                const leading = direction === 1 ? rect.left : rect.right;
                return Math.min(max, direction * (leading - start));
            });
            requested = -1;
            if (fits) setCurrent(0);
            update();
        };
        const step = forward => {
            const left = direction * track.scrollLeft;
            const i = forward
                ? positions.findIndex(position => position > left + tolerance)
                : positions.findLastIndex(position => position < left - tolerance);
            if (i < 0) {
                return;
            }
            // The final arrow lands on the last card when several cards share the end position.
            go(forward && positions[i] === positions.at(-1) ? slides.length - 1 : i);
        };
        prev?.addEventListener('click', () => step(false));
        next?.addEventListener('click', () => step(true));
        track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
        track.addEventListener('wheel', () => { requested = -1; }, { passive: true });
        const resizeObserver = new ResizeObserver(refresh);
        resizeObserver.observe(track);
        slides.forEach(slide => resizeObserver.observe(slide));

        // Arrow keys while focus is inside the gallery.
        gal.addEventListener('keydown', e => {
            if (!positions.at(-1) || e.target.closest('pre') || !['ArrowRight', 'ArrowLeft'].includes(e.key)) {
                return;
            }
            e.preventDefault();
            step((e.key === 'ArrowRight') === (direction === 1));
        });

        // Mouse drag (touch and trackpads already scroll natively).
        let drag = null;
        track.addEventListener('pointerdown', e => {
            requested = -1;
            if (!positions.at(-1) || e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('pre, button, a')) {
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
            const dx = (e.clientX - x) * direction;
            const to = dx < -60 ? start + 1 : dx > 60 ? start - 1 : start;
            requestAnimationFrame(() => go(to));
        });
        // Swallow the click that ends a drag.
        track.addEventListener('click', e => {
            if (track.classList.contains('is-dragging')) {
                e.preventDefault();
            }
        }, true);

        refresh();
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
