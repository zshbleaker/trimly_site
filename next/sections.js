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
    // 06 Find Clips: each chip is one analysis; it swaps the track, the note and the screenshot below.
    for (const root of document.querySelectorAll('[data-tabs]')) {
        const tabs = [...root.querySelectorAll('[role="tab"]')];
        const select = (tab, focus) => {
            for (const t of tabs) {
                const on = t === tab;
                t.setAttribute('aria-selected', String(on));
                t.tabIndex = on ? 0 : -1;
                document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
            }
            if (focus) {
                tab.focus();
            }
        };
        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => select(tab, false));
            tab.addEventListener('keydown', e => {
                const rtl = getComputedStyle(root).direction === 'rtl';
                const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
                const to = step ? tabs[(i + step + tabs.length) % tabs.length]
                    : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
                if (to) {
                    e.preventDefault();
                    select(to, true);
                }
            });
        });
    }
})();
