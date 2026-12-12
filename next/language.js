(() => {
    const translations = JSON.parse(document.getElementById('page-languages').textContent);
    const key = 'trimly-language';
    const normalize = value => (value || '').toLowerCase().split('-')[0];
    let current = 'en';

    let saved;
    try { saved = sessionStorage.getItem(key); } catch (error) {}
    if (!saved) {
        try { saved = localStorage.getItem(key); } catch (error) {}
    }
    const languages = [saved, ...(navigator.languages || []), navigator.language];
    const initial = languages.map(normalize).find(value => translations[value]) || 'en';
    if (initial !== current) document.documentElement.style.visibility = 'hidden';

    const apply = language => {
        const translation = translations[language];
        if (!translation || language === current) return;
        document.dispatchEvent(new Event('trimly:before-language-change'));
        document.documentElement.lang = translation.lang;
        document.documentElement.dir = translation.dir;
        document.title = translation.title;
        document.querySelector('meta[name="description"]').content = translation.description;
        document.body.innerHTML = translation.body;
        current = language;
        document.dispatchEvent(new Event('trimly:language-change'));
    };

    document.addEventListener('DOMContentLoaded', () => {
        apply(initial);
        document.documentElement.style.visibility = '';
    });

    document.addEventListener('click', event => {
        const link = event.target.closest('a[data-language]');
        if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const language = link.dataset.language;
        if (!translations[language]) return;
        event.preventDefault();
        try {
            localStorage.setItem(key, language);
            try { sessionStorage.removeItem(key); } catch (ignored) {}
        } catch (error) {
            try { sessionStorage.setItem(key, language); } catch (ignored) {}
        }
        if (language === current) link.closest('details')?.removeAttribute('open');
        else apply(language);
    });
})();
