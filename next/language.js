(() => {
    const supported = new Set(['en', 'zh', 'ja', 'ko', 'es', 'ar']);
    const key = 'trimly-language';
    const normalize = value => (value || '').toLowerCase().split('-')[0];

    document.addEventListener('click', event => {
        const link = event.target.closest('a[data-language]');
        if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const language = link.dataset.language;
        if (!supported.has(language)) return;
        event.preventDefault();
        try {
            localStorage.setItem(key, language);
            try { sessionStorage.removeItem(key); } catch (ignored) {}
        } catch (error) {
            // Session storage still allows switching when persistent storage is unavailable.
            try { sessionStorage.setItem(key, language); } catch (ignored) { return; }
        }
        location.reload();
    });

    if (document.documentElement.dataset.localized) return;

    let saved;
    try { saved = sessionStorage.getItem(key); } catch (error) {}
    if (!saved) {
        try { saved = localStorage.getItem(key); } catch (error) {}
    }
    const languages = [saved, ...(navigator.languages || []), navigator.language];
    const language = languages.map(normalize).find(value => supported.has(value)) || 'en';
    if (language === 'en') return;

    const page = location.pathname.split('/').pop() || 'index.html';
    if (!['index.html', 'support.html', 'changelog.html', 'privacy.html', 'trademarks.html'].includes(page)) return;

    document.documentElement.style.visibility = 'hidden';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    fetch(`next/i18n/${language}/${page}`, { cache: 'no-cache', signal: controller.signal })
        .then(response => {
            if (!response.ok) throw new Error('Translation unavailable');
            return response.text();
        })
        .then(pageHTML => {
            clearTimeout(timeout);
            document.open();
            document.write(pageHTML);
            document.close();
        })
        .catch(() => {
            clearTimeout(timeout);
            document.documentElement.style.visibility = '';
        });
})();
