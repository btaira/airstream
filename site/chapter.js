(() => {
  const root = document.body;
  const slug = root.dataset.slug;
  const number = Number(root.dataset.number);
  const dir = `../../manual/${encodeURIComponent(slug)}/`;
  const pagesNode = document.getElementById('pages');
  const contentsNode = document.getElementById('contents');
  const status = document.getElementById('reader-status');
  const dialog = document.getElementById('scan-dialog');
  const dialogImage = document.getElementById('scan-dialog-image');
  const dialogLabel = document.getElementById('scan-dialog-label');
  const contentsPanel = document.getElementById('contents-panel');
  if (matchMedia('(max-width: 850px)').matches && location.hash !== '#chapter-contents') {
    contentsPanel.open = false;
  }
  document.getElementById('contents-link').addEventListener('click', () => { contentsPanel.open = true; });
  let previousFocus;

  function el(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }
  function imageUrl(path) { return dir + String(path).split('/').map(encodeURIComponent).join('/'); }
  function imageButton(path, alt, dimensions, eager = false) {
    const button = el('button', 'scan-button');
    button.type = 'button';
    button.setAttribute('aria-label', `Enlarge ${alt}`);
    const image = el('img');
    image.src = imageUrl(path);
    image.alt = alt;
    image.loading = eager ? 'eager' : 'lazy';
    image.decoding = 'async';
    if (dimensions) {
      image.width = dimensions.width;
      image.height = dimensions.height;
    }
    button.append(image);
    button.addEventListener('click', () => {
      previousFocus = button;
      dialogImage.src = image.src;
      dialogImage.alt = alt;
      dialogLabel.textContent = alt.toUpperCase();
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else window.open(image.src, '_blank', 'noopener');
    });
    return button;
  }
  function addFigure(parent, figure, pageNumber) {
    if (!figure.image) return;
    const wrapper = el('figure', 'inline-figure');
    wrapper.append(imageButton(figure.image, figure.caption || `Illustration from page ${pageNumber}`));
    if (figure.caption) wrapper.append(el('figcaption', 'figure-caption', figure.caption));
    parent.append(wrapper);
  }
  function makePage(page, headings, initialPage) {
    const article = el('article', 'manual-page');
    article.id = `page-${page.number}`;
    const header = el('div', 'page-header');
    header.append(el('strong', '', `ORIGINAL PAGE ${String(page.number).padStart(2, '0')}`));
    const anchor = el('a', '', 'Open PDF page');
    anchor.href = `${dir}original.pdf#page=${page.number}`;
    header.append(anchor);
    article.append(header);
    if (headings.length) {
      const titles = el('ul', 'page-headings');
      headings.forEach(title => titles.append(el('li', '', title)));
      article.append(titles);
    }
    const body = el('div', 'page-body');
    const text = el('div', 'page-text');
    text.append(el('p', 'ocr-label', 'MACHINE-READ TEXT / VERIFY AGAINST SCAN'));
    const paragraphs = String(page.text || '').trim().split(/\n\s*\n/).filter(Boolean);
    const figures = Array.isArray(page.figures) ? page.figures : [];
    if (!paragraphs.length) text.append(el('p', 'page-fallback', 'Text is unavailable for this page. Please use the original scan.'));
    paragraphs.forEach((paragraph, index) => {
      text.append(el('p', '', paragraph));
      figures.filter(figure => figure.after === index).forEach(figure => addFigure(text, figure, page.number));
    });
    figures.filter(figure => !Number.isInteger(figure.after) || figure.after < 0 || figure.after >= paragraphs.length)
      .forEach(figure => addFigure(text, figure, page.number));
    const scan = el('figure', 'scan-figure page-scan');
    if (page.image) scan.append(imageButton(page.image, `Original scan, page ${page.number}`, page, article.id === initialPage));
    const caption = el('figcaption', 'scan-label');
    caption.append(el('span', '', 'THE ORIGINAL SCAN'), el('span', '', `PAGE ${String(page.number).padStart(2, '0')}`));
    scan.append(caption);
    body.append(text, scan);
    article.append(body);
    return article;
  }
  function makeContents(data) {
    contentsNode.replaceChildren();
    const items = Array.isArray(data.contents) ? data.contents : [];
    function contentsLink(item) {
      const link = el('a');
      link.href = `#page-${item.page}`;
      link.append(el('span', 'sidebar-page', String(item.page).padStart(2, '0')), el('span', '', item.title));
      return link;
    }
    items.forEach(item => contentsNode.append(contentsLink(item)));
    const pageIndex = el('details', 'page-index');
    pageIndex.open = items.length === 0;
    pageIndex.append(el('summary', '', 'All source pages'));
    data.pages.forEach(page => pageIndex.append(contentsLink({ title: `Page ${page.number}`, page: page.number })));
    contentsNode.append(pageIndex);
    contentsNode.addEventListener('click', event => {
      if (event.target.closest('a') && matchMedia('(max-width: 850px)').matches) contentsPanel.open = false;
    });
  }
  async function loadPages() {
    try {
      const response = await fetch(`${dir}index.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.pages) || !data.pages.length) throw new Error('No pages found');
      makeContents(data);
      const fragment = document.createDocumentFragment();
      const target = /^#page-\d+$/.test(location.hash) ? location.hash.slice(1) : '';
      data.pages.forEach(page => {
        const headings = (data.contents || []).filter(item => item.page === page.number).map(item => item.title);
        fragment.append(makePage(page, headings, target || 'page-1'));
      });
      pagesNode.append(fragment);
      status.textContent = '';
      if (target) document.getElementById(target)?.scrollIntoView({ behavior: 'instant' });
    } catch (error) {
      status.textContent = 'The page archive could not be loaded. You can still read the original PDF using the link above.';
      contentsNode.replaceChildren(el('p', 'reader-muted', 'Contents unavailable.'));
      console.error('Could not load manual pages:', error);
    }
  }
  async function loadNavigation() {
    try {
      const response = await fetch('../../manual/chapters.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { chapters } = await response.json();
      const index = chapters.findIndex(chapter => chapter.slug === slug || chapter.chapter === number);
      if (index < 0) return;
      const nav = document.getElementById('chapter-pagination');
      [chapters[index - 1], chapters[index + 1]].forEach((chapter, i) => {
        if (!chapter) { nav.append(el('span', 'empty')); return; }
        const link = el('a');
        link.href = `../${encodeURIComponent(chapter.slug)}/`;
        link.append(el('span', 'pagination-label', i ? 'NEXT SECTION →' : '← PREVIOUS SECTION'), el('span', 'pagination-title', chapter.title));
        nav.append(link);
      });
    } catch (error) { console.error('Could not load chapter navigation:', error); }
  }
  document.getElementById('close-scan').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => previousFocus?.focus());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  loadPages();
  loadNavigation();
})();
