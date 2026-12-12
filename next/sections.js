// Shared site chrome + structure-draft demos below the hero.

(() => {
let cleanup = () => {};
const init = () => {
    const controller = new AbortController();
    const cleanups = [() => controller.abort()];
    cleanup = () => cleanups.forEach(fn => fn());

(() => {
    // Language menu: close when clicking outside or pressing Escape.
    const menus = () => document.querySelectorAll("details.lang-menu[open]");
    document.addEventListener("click", e => {
        for (const menu of menus()) {
            if (!menu.contains(e.target)) {
                menu.removeAttribute("open");
            }
        }
    }, { signal: controller.signal });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") {
            return;
        }
        for (const menu of menus()) {
            menu.removeAttribute("open");
        }
    }, { signal: controller.signal });
})();

(() => {
    const library = document.querySelector('[data-grade]');
    if (!library) {
        return;
    }
    const toggle = library.querySelector('[data-grade-toggle]');
    const setGrade = graded => {
        library.classList.toggle('is-graded', graded);
        toggle.setAttribute('aria-pressed', String(graded));
    };
    const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) {
            io.disconnect();
            setGrade(true);
        }
    }, { threshold: 0.5 });
    toggle.addEventListener('click', () => {
        io.disconnect();
        setGrade(toggle.getAttribute('aria-pressed') === 'false');
    });
    io.observe(library);
    cleanups.push(() => io.disconnect());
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
        const behavior = () => reduced.matches ? 'auto' : 'smooth';
        let direction = 1;
        let positions = [];
        let current = -1;
        let requested = -1;

        const updateTabEdges = () => {
            if (!tabsBox || !tabs.length) return;
            const box = tabsBox.getBoundingClientRect();
            const bounds = tabs.map(tab => tab.getBoundingClientRect());
            tabsBox.classList.toggle('has-overflow-left', bounds.some(tab => tab.left < box.left - tolerance));
            tabsBox.classList.toggle('has-overflow-right', bounds.some(tab => tab.right > box.right + tolerance));
        };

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
                const shift = tab.left < box.left + 20 ? tab.left - box.left - 20 :
                    tab.right > box.right - 20 ? tab.right - box.right + 20 : 0;
                if (shift) tabsBox.scrollBy({ left: shift, behavior: behavior() });
            }
        };
        const update = () => {
            const left = direction * track.scrollLeft;
            // Several cards can share the last reachable position. Keep the one the user selected.
            if (requested >= 0 && Math.abs(positions[requested] - left) <= tolerance) {
                setCurrent(requested);
                requested = -1;
            } else {
                let best = Math.max(0, current);
                positions.forEach((position, i) => {
                    if (Math.abs(position - left) < Math.abs(positions[best] - left)) best = i;
                });
                setCurrent(best);
            }
            const selected = requested >= 0 ? requested : current;
            if (prev) prev.disabled = !positions.at(-1) || selected <= 0;
            if (next) next.disabled = !positions.at(-1) || selected >= slides.length - 1;
        };
        const refresh = () => {
            updateTabEdges();
            direction = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
            const bounds = slides.map(slide => slide.getBoundingClientRect());
            const start = direction === 1 ? bounds[0].left : bounds[0].right;
            const end = direction === 1 ? bounds.at(-1).right : bounds.at(-1).left;
            // Measure the cards themselves, excluding the page gutter.
            const contentWidth = direction * (end - start);
            const startPadding = parseFloat(getComputedStyle(track).paddingInlineStart) || 0;
            const fits = contentWidth <= track.clientWidth - startPadding + tolerance;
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
            const selected = requested >= 0 ? requested : current;
            const i = selected + (forward ? 1 : -1);
            if (i >= 0 && i < slides.length) go(i);
        };
        prev?.addEventListener('click', () => step(false));
        next?.addEventListener('click', () => step(true));
        track.addEventListener('click', e => {
            if (track.classList.contains('is-dragging') || e.target.closest('a, button, input, select, textarea')) return;
            const caption = e.target.closest('.gal-cap');
            const slide = caption?.closest('.gal-slide');
            const index = slides.indexOf(slide);
            if (index >= 0 && index !== current) go(index);
        });
        track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
        track.addEventListener('wheel', () => { requested = -1; }, { passive: true });
        const resizeObserver = new ResizeObserver(refresh);
        cleanups.push(() => resizeObserver.disconnect());
        resizeObserver.observe(track);
        if (tabsBox) {
            resizeObserver.observe(tabsBox);
            tabsBox.addEventListener('scroll', updateTabEdges, { passive: true });
        }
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
            if (!positions.at(-1) || e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('pre, button:not(.shot-open), a')) {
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
        }, { signal: controller.signal });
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
        }, { signal: controller.signal });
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
    const dialog = document.getElementById('shot-preview');
    if (!dialog) {
        return;
    }
    let image = dialog.querySelector('img');
    const nav = dialog.querySelector('[data-preview-nav]');
    const position = dialog.querySelector('[data-preview-position]');
    const darkMode = matchMedia('(prefers-color-scheme: dark)');
    let shots = [];
    let current = 0;
    let opener;

    const show = index => {
        current = (index + shots.length) % shots.length;
        const shot = shots[current];
        const darkSource = shot.closest('picture')?.querySelector('source[data-full-src]');
        const detail = new Image();
        detail.alt = shot.alt;
        detail.draggable = false;
        detail.src = (darkMode.matches && darkSource?.dataset.fullSrc) || shot.dataset.fullSrc;
        image.replaceWith(detail);
        image = detail;
        position.textContent = `${current + 1} / ${shots.length}`;
    };

    const selector = '.shot img[data-full-src]';
    for (const shot of document.querySelectorAll(selector)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shot-open';
        button.title = dialog.getAttribute('aria-label');
        button.setAttribute('aria-haspopup', 'dialog');
        shot.draggable = false;
        const preview = shot.closest('picture') || shot;
        preview.replaceWith(button);
        button.append(preview);
        button.addEventListener('click', e => {
            if (e.defaultPrevented) {
                return;
            }
            const track = shot.closest('[data-gal-track]');
            shots = track ? [...track.querySelectorAll(selector)] : [shot];
            opener = button;
            nav.hidden = shots.length < 2;
            dialog.showModal();
            show(shots.indexOf(shot));
        });
    }

    darkMode.addEventListener('change', () => {
        if (dialog.open) show(current);
    }, { signal: controller.signal });
    dialog.querySelector('[data-preview-prev]').addEventListener('click', () => show(current - 1));
    dialog.querySelector('[data-preview-next]').addEventListener('click', () => show(current + 1));
    dialog.querySelector('[data-preview-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', e => {
        if (shots.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            return;
        }
        e.preventDefault();
        const rtl = getComputedStyle(dialog).direction === 'rtl';
        show(current + ((e.key === 'ArrowRight') !== rtl ? 1 : -1));
    });
    dialog.addEventListener('click', e => {
        if (e.target === dialog) {
            dialog.close();
        }
    });
    dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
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

};
document.addEventListener('trimly:before-language-change', () => cleanup());
document.addEventListener('trimly:language-change', init);
init();
})();
