(() => {
  'use strict';
  const script = document.currentScript;
  const base = new URL('../', script.src);

  // Resolve internal navigation links and highlight the active tab.
  const here = location.pathname.replace(/\/$/, '/index.html');
  document.querySelectorAll('[data-site-link]').forEach(a => {
    a.href = new URL(a.dataset.siteLink, base).href;
    if (!a.closest('.site-nav')) return;
    const target = a.dataset.siteLink;
    const targetPath = new URL(a.href).pathname;
    const isFoundationPost = here.includes('/posts/foundations/');
    const isRegulatoryPost =
      here.includes('/posts/regulatory/') ||
      here.includes('/posts/regulatory-communications-practical-guide/');
    const isBiostatPost = here.includes('/posts/') && !isFoundationPost && !isRegulatoryPost;
    const active =
      targetPath === here ||
      (target === 'foundations.html' && isFoundationPost) ||
      (target === 'regulatory.html' && isRegulatoryPost) ||
      (target === 'biostatistics.html' && isBiostatPost);
    if (active) a.setAttribute('aria-current', 'page');
  });

  // Wrap Quarto-generated TOC inside a collapsible <details> block.
  const toc = document.querySelector('#TOC');
  const title = document.querySelector('#title-block-header');
  if (toc && title && !toc.closest('.article-toc')) {
    const old = toc.parentElement;
    const details = document.createElement('details');
    details.className = 'article-toc';
    const summary = document.createElement('summary');
    summary.textContent = 'Table of contents';
    details.append(summary, toc);
    title.after(details);
    if (old && !old.children.length) old.remove();
  } else if (toc) {
    const summary = toc.closest('.article-toc')?.querySelector('summary');
    if (summary) summary.textContent = 'Table of contents';
  }

  // Ensure every table inside article content can scroll horizontally on narrow screens.
  document.querySelectorAll('main.content table').forEach(table => {
    if (table.closest('.article-table, .cell-output-display')) return;
    const wrap = document.createElement('div');
    wrap.className = 'article-table';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', table.querySelector('caption')?.textContent.trim() || 'Scrollable table');
    wrap.setAttribute('tabindex', '0');
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // Topic filters with empty-state message.
  document.querySelectorAll('.filters').forEach(group => {
    const buttons = group.querySelectorAll('.filter');
    const container = group.closest('.site-main') || document;
    const rows = container.querySelectorAll('.post-row[data-categories]');
    if (!rows.length) return;
    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'filter-empty';
    emptyMsg.hidden = true;
    emptyMsg.textContent = 'No articles in this topic yet — more coming soon.';
    const listTarget = container.querySelector('#articles') || rows[rows.length - 1].parentElement;
    if (listTarget) listTarget.appendChild(emptyMsg);

    buttons.forEach(button => button.addEventListener('click', () => {
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      const selected = button.dataset.filter;
      let visible = 0;
      rows.forEach(row => {
        const show = selected === 'all' || row.dataset.categories.split('|').includes(selected);
        row.hidden = !show;
        if (show) visible += 1;
      });
      emptyMsg.hidden = visible > 0;
    }));
  });

  // Code copy buttons.
  document.querySelectorAll('.code-copy-button').forEach(button => button.addEventListener('click', async () => {
    const code = button.closest('.sourceCode, pre')?.querySelector('code');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.innerText);
      const label = button.getAttribute('title') || 'Copy to Clipboard';
      button.setAttribute('title', 'Copied');
      setTimeout(() => button.setAttribute('title', label), 1200);
    } catch (_) { /* Clipboard access is optional. */ }
  }));

  // Search modal with Escape-key and backdrop dismissal.
  const dialog = document.querySelector('.search-dialog');
  if (!dialog) return;
  const input = dialog.querySelector('input');
  const results = dialog.querySelector('.search-results');
  const status = dialog.querySelector('.search-status');
  let entries = null, loading = null;

  async function search() {
    const q = input.value.trim().toLowerCase();
    results.replaceChildren();
    if (!q) {
      status.textContent = 'Search articles by topic, method, or keyword.';
      return;
    }
    status.textContent = 'Searching…';
    try {
      if (!loading) {
        loading = fetch(new URL('search-data.json', base)).then(r => {
          if (!r.ok) throw Error('unavailable');
          return r.json();
        });
      }
      entries = await loading;
      if (q !== input.value.trim().toLowerCase()) return;
      const words = q.split(/\s+/);
      const matches = entries.filter(e => words.every(w => (e.title + ' ' + e.text).toLowerCase().includes(w)));
      status.textContent = matches.length
        ? `${matches.length} article${matches.length === 1 ? '' : 's'} found`
        : 'No articles found. Try another keyword.';
      for (const e of matches.slice(0, 20)) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        const p = document.createElement('p');
        a.href = new URL(e.href, base).href;
        a.textContent = e.title;
        const lower = e.text.toLowerCase();
        const idx = lower.indexOf(words[0]);
        const start = idx > 40 ? idx - 40 : 0;
        const snippet = e.text.slice(start, start + 180).trim();
        p.textContent = (start ? '…' : '') + snippet + (start + 180 < e.text.length ? '…' : '');
        li.append(a, p);
        results.append(li);
      }
    } catch (_) {
      loading = null;
      status.textContent = 'Search could not load. Please try again, or browse Biostatistics.';
    }
  }

  document.querySelector('.search-button')?.addEventListener('click', () => {
    dialog.showModal();
    input.focus();
    search();
  });
  dialog.querySelector('.search-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        dialog.close();
      }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
  input.addEventListener('input', search);
})();
