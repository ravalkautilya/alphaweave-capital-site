'use strict';
(() => {
  const form = document.getElementById('site-search');
  const input = document.getElementById('query');
  const status = document.getElementById('search-status');
  const results = document.getElementById('search-results');
  let index;
  let request = 0;
  async function search() {
    const current = ++request;
    const query = input.value.trim().slice(0, 200);
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    results.replaceChildren();
    if (!words.length) { status.textContent = 'Enter words to search the site.'; return; }
    const url = new URL(location.href);
    url.searchParams.set('q', query);
    history.replaceState(null, '', url);
    status.textContent = 'Loading search…';
    try {
      if (!index) {
        const response = await fetch('search-index.json');
        if (!response.ok) throw new Error('Search index unavailable');
        index = await response.json();
      }
      if (current !== request) return;
      const matches = index.map(page => {
        const title = page.title.toLocaleLowerCase();
        const description = page.description.toLocaleLowerCase();
        const text = `${title} ${description} ${page.text}`.toLocaleLowerCase();
        return { page, score: words.every(word => text.includes(word))
          ? 1 + words.reduce((sum, word) => sum + (title.includes(word) ? 10 : 0) + (description.includes(word) ? 3 : 0), 0) : 0 };
      }).filter(result => result.score).sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title));
      for (const {page} of matches) {
        const target = new URL(page.url);
        if (target.origin !== 'https://alphaweavecapital.com') continue;
        const item = document.createElement('li');
        const heading = document.createElement('h2');
        const link = document.createElement('a');
        link.href = target.pathname + target.hash;
        link.textContent = page.title;
        heading.append(link);
        const description = document.createElement('p');
        description.textContent = page.description;
        item.append(heading, description);
        results.append(item);
      }
      status.textContent = `${results.children.length} result${results.children.length === 1 ? '' : 's'} for “${query}”.`;
    } catch {
      if (current === request) status.textContent = 'Search could not load. Please try again, or browse Skills and Notes using the navigation.';
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); search(); });
  input.value = (new URLSearchParams(location.search).get('q') || '').slice(0, 200);
  if (input.value.trim()) search();
})();
