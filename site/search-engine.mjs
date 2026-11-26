const words = value => value.toLowerCase().match(/[a-z0-9]+/g) || [];
const searchable = value => words(value).join(' ');

export function searchManual(pages, query) {
  const queryWords = [...new Set(words(query))];
  if (!queryWords.length) return [];

  const phrase = searchable(query);
  const matches = [];
  for (const page of pages) {
    const title = searchable(page.title);
    const headings = page.headings.map(searchable);
    const text = searchable(page.text);
    const content = new Set([...words(page.text), ...headings.flatMap(words)]);
    const chapter = new Set(words(page.title));
    if (!queryWords.every(word => content.has(word) || chapter.has(word))) continue;
    if (page.page !== 1 && !queryWords.some(word => content.has(word))) continue;

    const headingIndex = headings.findIndex(heading => ` ${heading} `.includes(` ${phrase} `));
    const score = (headingIndex >= 0 ? 12 : 0)
      + (title === phrase && page.page === 1 ? 24 : 0)
      + (` ${text} `.includes(` ${phrase} `) ? 5 : 0)
      + queryWords.filter(word => content.has(word)).length;
    matches.push({ page, score, heading: page.headings[headingIndex] });
  }
  return matches.sort((first, second) => second.score - first.score);
}

export function excerptAroundMatch(text, query) {
  const sample = text.replace(/\s+/g, ' ').trim();
  const terms = new Set(words(query));
  const match = [...sample.matchAll(/[a-z0-9]+/gi)].find(word => terms.has(word[0].toLowerCase()));
  const lower = Math.max(0, (match?.index ?? 0) - 65);
  const start = lower ? Math.max(0, sample.lastIndexOf(' ', lower) + 1) : 0;
  const upper = start + 215;
  const end = upper < sample.length ? sample.lastIndexOf(' ', upper) : sample.length;
  return (start ? '…' : '') + sample.slice(start, Math.max(start, end)) + (end < sample.length ? '…' : '');
}
