import { excerptAroundMatch, searchManual } from './search-engine.mjs';

const input = document.getElementById('manual-query');
const form = document.getElementById('search-form');
const status = document.getElementById('search-status');
const results = document.getElementById('matches');
const more = document.getElementById('show-more');
const batchSize = 25;
let indexRequest;
let currentSearch = 0;
let resultsShown = 0;
let matches = [];
let activeQuery = '';

function addMarkedText(element, excerpt, query) {
  const terms = new Set(query.toLowerCase().match(/[a-z0-9]+/g));
  let offset = 0;
  for (const word of excerpt.matchAll(/[a-z0-9]+/gi)) {
    if (!terms.has(word[0].toLowerCase())) continue;
    element.append(excerpt.slice(offset, word.index));
    const mark = document.createElement('mark');
    mark.textContent = word[0];
    element.append(mark);
    offset = word.index + word[0].length;
  }
  element.append(excerpt.slice(offset));
}

function renderBatch() {
  const end = Math.min(resultsShown + batchSize, matches.length);
  for (const { page, heading } of matches.slice(resultsShown, end)) {
    const result = document.createElement('li');
    const source = document.createElement('p');
    source.className = 'match-location';
    source.textContent = `${page.title} · PDF page ${page.page}`;
    const link = document.createElement('a');
    link.className = 'match-link';
    link.href = `chapters/${page.slug}/#page-${page.page}`;
    link.textContent = heading || `Open ${page.title}, page ${page.page}`;
    const excerpt = document.createElement('p');
    excerpt.className = 'match-excerpt';
    addMarkedText(excerpt, excerptAroundMatch(page.text, activeQuery), activeQuery);
    result.append(source, link, excerpt);
    results.append(result);
  }
  resultsShown = end;
  more.hidden = resultsShown >= matches.length;
}

function loadIndex() {
  indexRequest ??= fetch('manual/search-index.json').then(response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }).catch(error => {
    indexRequest = undefined;
    throw error;
  });
  return indexRequest;
}

async function searchFromUrl() {
  const id = ++currentSearch;
  const query = (new URL(location.href).searchParams.get('q') || '').slice(0, 120).trim();
  activeQuery = query;
  input.value = query;
  results.replaceChildren();
  resultsShown = 0;
  more.hidden = true;
  status.textContent = 'Search across all 13 chapters.';
  if (!query) return;
  status.textContent = 'Searching the manual…';
  try {
    const index = await loadIndex();
    if (id !== currentSearch) return;
    matches = searchManual(index, query);
    status.textContent = matches.length === 1 ? '1 matching page' : `${matches.length} matching pages`;
    if (!matches.length) status.textContent = 'No matching pages. Try a shorter part or system name.';
    renderBatch();
  } catch (error) {
    if (id !== currentSearch) return;
    status.textContent = 'Search could not load. Try again or browse the chapters from the overview.';
    console.error(error);
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const url = new URL(location.href);
  url.searchParams.set('q', input.value.trim());
  if (url.href !== location.href) history.pushState(null, '', url);
  searchFromUrl();
});
more.addEventListener('click', () => {
  const firstNewResult = resultsShown;
  renderBatch();
  results.children[firstNewResult]?.querySelector('a')?.focus();
});
window.addEventListener('popstate', searchFromUrl);
searchFromUrl();
