import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import sharp from 'sharp';
import { chromium } from 'playwright';

const ARTICLE_URL = 'https://newsletter.semianalysis.com/p/gdpx-measuring-frontier-model-capabilities';
const ARCHIVE_URL = 'https://raw.githubusercontent.com/bayesiansapien/cere-bro/main/raw/rss/2026-11-02-semianalysis-gdpx-measuring-frontier-model-capabilities-across-the-m.md';
const TITLE = 'GDPx: Measuring Frontier Model Capabilities Across the Most Valuable Domains';
const SUBTITLE = 'A comprehensive benchmark spanning RSI, hardware design, cyber, bio, finance, legal, quant trading, chip design, software engineering, materials science, and alignment';
const AUTHORS = 'Max Kan, Andrew Megalaa, and Dylan Patel';
const PUBLISHED = 'November 2, 2026';

const repoRoot = path.resolve(process.cwd(), '../..');
const outputDir = path.join(repoRoot, 'reports', 'gdpx');
const pdfPath = path.join(outputDir, 'GDPx_Measuring_Frontier_Model_Capabilities_Illustrated_Reader.pdf');
const htmlPath = path.join(outputDir, 'GDPx_Illustrated_Reader.html');
const manifestPath = path.join(outputDir, 'figure-manifest.json');
const qaPath = path.join(outputDir, 'qa.txt');

await fs.rm(outputDir, { recursive: true, force: true });
await fs.mkdir(outputDir, { recursive: true });

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90) || 'section';
}

function originalImageUrl(src) {
  const marker = '/https%3A%2F%2F';
  const index = src.indexOf(marker);
  if (index >= 0) {
    try {
      return decodeURIComponent(src.slice(index + 1));
    } catch {
      return src;
    }
  }
  return src;
}

async function fetchText(url, attempts = 5) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36',
          Accept: 'text/plain,text/html;q=0.9,*/*;q=0.8'
        }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
    }
  }
  throw new Error(`Failed to fetch ${url}: ${lastError}`);
}

async function fetchBuffer(url, attempts = 5) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36',
          Referer: ARTICLE_URL,
          Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
        }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1024) throw new Error(`Response too small: ${buffer.length} bytes`);
      return { buffer, contentType: response.headers.get('content-type') || '' };
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
    }
  }
  throw new Error(`Failed to fetch ${url}: ${lastError}`);
}

const raw = await fetchText(ARCHIVE_URL);
const bodyStart = raw.indexOf('<p>');
if (bodyStart < 0) throw new Error('Could not locate article HTML in the archive');
let articleHtml = raw.slice(bodyStart).trim();
articleHtml = articleHtml.replace(/<p>\s*<a href="https:\/\/newsletter\.semianalysis\.com\/p\/gdpx-measuring-frontier-model-capabilities">\s*Read more\s*<\/a>\s*<\/p>\s*$/s, '');

const $ = cheerio.load(`<main id="article">${articleHtml}</main>`, { decodeEntities: false });
const article = $('#article');

article.find('script, style, svg, button, source, form, noscript, .image-link-expand, .subscription-widget-wrap, .subscribe-widget, .post-footer, .footer-wrap').remove();
article.find('*').removeAttr('style');
article.find('img').removeAttr('srcset loading decoding sizes width height class');
article.find('a').removeAttr('target rel tabindex class');
article.find('div').removeAttr('class');

const imageNodes = article.find('img').toArray();
if (imageNodes.length < 40) throw new Error(`Expected a long illustrated article, but found only ${imageNodes.length} images`);

const manifest = {
  title: TITLE,
  sourceArticle: ARTICLE_URL,
  archiveSource: ARCHIVE_URL,
  generatedAt: new Date().toISOString(),
  sourceFigureCount: imageNodes.length,
  figures: []
};

for (let index = 0; index < imageNodes.length; index += 1) {
  const imageNode = $(imageNodes[index]);
  const figure = imageNode.closest('figure');
  if (!figure.length) throw new Error(`Image ${index + 1} is not inside a figure`);

  const href = figure.find('a[href]').first().attr('href');
  const displayedSrc = imageNode.attr('src');
  if (!displayedSrc) throw new Error(`Figure ${index + 1} has no image URL`);

  const preferredUrl = originalImageUrl(href || displayedSrc);
  let fetched;
  let fetchedFrom = preferredUrl;
  try {
    fetched = await fetchBuffer(preferredUrl);
  } catch {
    fetchedFrom = displayedSrc;
    fetched = await fetchBuffer(displayedSrc);
  }

  const sourceMetadata = await sharp(fetched.buffer, { limitInputPixels: false }).metadata();
  const optimized = await sharp(fetched.buffer, { limitInputPixels: false })
    .rotate()
    .flatten({ background: '#ffffff' })
    .resize({ width: 1900, height: 2200, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 92, mozjpeg: true, progressive: true, chromaSubsampling: '4:4:4' })
    .toBuffer();
  const embeddedMetadata = await sharp(optimized).metadata();

  const captionHtml = figure.find('figcaption').first().html() || '';
  const captionText = figure.find('figcaption').first().text().replace(/\s+/g, ' ').trim();
  const dataUri = `data:image/jpeg;base64,${optimized.toString('base64')}`;

  figure.empty();
  figure.attr('id', `figure-${index + 1}`);
  figure.attr('class', 'article-figure');
  figure.append(`<div class="figure-label">FIGURE ${index + 1} OF ${imageNodes.length}</div>`);
  figure.append(`<img src="${dataUri}" alt="Figure ${index + 1}">`);
  figure.append(`<figcaption><strong>Figure ${index + 1}.</strong>${captionHtml ? ` ${captionHtml}` : ''}</figcaption>`);

  manifest.figures.push({
    number: index + 1,
    sourceUrl: preferredUrl,
    fetchedFrom,
    sourceBytes: fetched.buffer.length,
    embeddedBytes: optimized.length,
    sourceWidth: sourceMetadata.width || null,
    sourceHeight: sourceMetadata.height || null,
    embeddedWidth: embeddedMetadata.width || null,
    embeddedHeight: embeddedMetadata.height || null,
    sha256: sha256(optimized),
    caption: captionText
  });

  console.log(`Embedded figure ${index + 1}/${imageNodes.length}: ${embeddedMetadata.width}x${embeddedMetadata.height}`);
}

const headingIds = new Set();
const tocItems = [];
article.find('h1, h2, h3').each((_, heading) => {
  const node = $(heading);
  const text = node.text().replace(/\s+/g, ' ').trim();
  if (!text) return;
  let id = slugify(text);
  let suffix = 2;
  while (headingIds.has(id)) id = `${slugify(text)}-${suffix++}`;
  headingIds.add(id);
  node.attr('id', id);
  tocItems.push({ level: Number(heading.tagName.slice(1)), id, text });
});

const tocHtml = tocItems
  .filter(item => item.level <= 2)
  .map(item => `<li class="toc-level-${item.level}"><a href="#${item.id}">${item.text}</a></li>`)
  .join('');

const figureIndexHtml = manifest.figures
  .map(figure => `<li><a href="#figure-${figure.number}"><strong>Figure ${figure.number}</strong> - ${figure.caption || 'Original article illustration'}</a></li>`)
  .join('');

const css = `
  @page { size: Letter; margin: 0.64in 0.68in 0.78in; }
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html { background: #fff; color: #18202a; font-family: Georgia, 'Times New Roman', serif; }
  body { margin: 0; font-size: 10.7pt; line-height: 1.52; }
  a { color: #0b5ca8; text-decoration: none; }
  p { margin: 0 0 0.74em; orphans: 3; widows: 3; }
  ul, ol { margin: 0.25em 0 0.9em 1.35em; padding: 0; }
  li { margin: 0.2em 0; }
  strong { color: #102a43; }
  h1, h2, h3, h4 { font-family: Arial, Helvetica, sans-serif; line-height: 1.18; break-after: avoid-page; color: #15324c; }
  h1 { font-size: 22pt; margin: 1.1em 0 0.45em; border-top: 2px solid #dd6b20; padding-top: 0.38em; break-before: page; }
  h2 { font-size: 17pt; margin: 1.05em 0 0.4em; color: #174f78; }
  h3 { font-size: 13.5pt; margin: 0.95em 0 0.35em; }
  h4 { font-size: 11.5pt; margin: 0.85em 0 0.3em; color: #315a76; }
  .cover { min-height: 9.1in; display: flex; flex-direction: column; justify-content: center; break-after: page; }
  .cover-kicker { font: 700 9.5pt/1 Arial, sans-serif; letter-spacing: 0.17em; color: #dd6b20; margin-bottom: 0.45in; }
  .cover h1 { border: 0; padding: 0; margin: 0; break-before: auto; color: #102a43; font-size: 30pt; line-height: 1.06; }
  .cover-subtitle { font: 15pt/1.38 Arial, sans-serif; color: #5b6f7f; margin: 0.27in 0 0.35in; }
  .cover-meta { font: 11.3pt/1.55 Arial, sans-serif; color: #334e68; }
  .edition-note { margin-top: 0.58in; border-left: 5px solid #dd6b20; background: #f2f6f8; padding: 0.2in 0.24in; font: 10.2pt/1.5 Arial, sans-serif; }
  .source-note { margin-top: 0.38in; color: #6b7c89; font: 8.7pt/1.4 Arial, sans-serif; overflow-wrap: anywhere; }
  .frontmatter { break-after: page; }
  .front-title { font: 700 23pt/1.15 Arial, sans-serif; color: #102a43; margin: 0 0 0.24in; border-bottom: 2px solid #dd6b20; padding-bottom: 0.11in; }
  .toc-list, .figure-list { list-style: none; margin: 0; padding: 0; }
  .toc-list li { border-bottom: 1px solid #dde5ea; padding: 0.06in 0; break-inside: avoid; font-family: Arial, sans-serif; }
  .toc-level-1 { font-weight: 700; margin-top: 0.05in; }
  .toc-level-2 { padding-left: 0.22in !important; font-size: 9.5pt; }
  .figure-list { columns: 2; column-gap: 0.34in; font: 8.1pt/1.3 Arial, sans-serif; }
  .figure-list li { break-inside: avoid; margin: 0 0 0.08in; }
  .article-figure { margin: 0.28in 0 0.34in; text-align: center; break-inside: avoid-page; page-break-inside: avoid; }
  .figure-label { margin: 0 0 0.07in; text-align: left; font: 700 8.1pt/1 Arial, sans-serif; letter-spacing: 0.1em; color: #dd6b20; }
  .article-figure img { display: block; max-width: 100%; width: auto; height: auto; max-height: 6.75in; margin: 0 auto; object-fit: contain; background: #fff; border: 1px solid #d8e0e5; }
  figcaption { margin-top: 0.08in; text-align: left; font: italic 8.7pt/1.35 Arial, sans-serif; color: #586b79; }
  blockquote { margin: 0.25in 0; padding: 0.06in 0.22in; border-left: 4px solid #9fb3c8; color: #334e68; }
`;

const finalHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${TITLE} - Illustrated Reader Edition</title>
  <style>${css}</style>
</head>
<body>
  <section class="cover">
    <div class="cover-kicker">SEMIANALYSIS / OFFLINE READER EDITION</div>
    <h1>${TITLE}</h1>
    <div class="cover-subtitle">${SUBTITLE}</div>
    <div class="cover-meta">${AUTHORS}<br>${PUBLISHED}</div>
    <div class="edition-note"><strong>Illustrated edition</strong><br>Every chart, screenshot, diagram, and illustration found in the archived webpage is embedded directly in this PDF at reader resolution. The text remains searchable and selectable, and all figures are numbered in webpage order.</div>
    <div class="source-note">Original article: <a href="${ARTICLE_URL}">${ARTICLE_URL}</a><br>Prepared for personal offline reading. Copyright and source attributions remain with the original authors and figure owners.</div>
  </section>
  <section class="frontmatter">
    <div class="front-title">Contents</div>
    <ul class="toc-list">${tocHtml}</ul>
  </section>
  <section class="frontmatter">
    <div class="front-title">Figure Index</div>
    <ul class="figure-list">${figureIndexHtml}</ul>
  </section>
  ${article.html()}
</body>
</html>`;

await fs.writeFile(htmlPath, finalHtml, 'utf8');
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(finalHtml, { waitUntil: 'load', timeout: 120000 });
  await page.emulateMedia({ media: 'print' });
  await page.waitForFunction(expected => {
    const images = [...document.images];
    return images.length === expected && images.every(image => image.complete && image.naturalWidth > 0 && image.naturalHeight > 0);
  }, imageNodes.length, { timeout: 120000 });

  manifest.browserAudit = await page.evaluate(() => [...document.images].map((image, index) => ({
    number: index + 1,
    width: image.naturalWidth,
    height: image.naturalHeight,
    complete: image.complete
  })));
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  await page.pdf({
    path: pdfPath,
    format: 'Letter',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;font-family:Arial,sans-serif;font-size:8px;color:#6b7c89;text-align:center;padding:0 0.4in;">GDPx Illustrated Reader Edition &nbsp;|&nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>'
  });
} finally {
  await browser.close();
}

const pdfBuffer = await fs.readFile(pdfPath);
manifest.output = {
  file: path.basename(pdfPath),
  bytes: pdfBuffer.length,
  sha256: sha256(pdfBuffer)
};
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

const failures = [];
if (manifest.figures.length !== imageNodes.length) failures.push('Manifest figure count does not match source');
if (!manifest.browserAudit || manifest.browserAudit.length !== imageNodes.length) failures.push('Browser image count does not match source');
if (manifest.browserAudit?.some(item => !item.complete || item.width <= 0 || item.height <= 0)) failures.push('One or more figures failed to load in the browser');
if (pdfBuffer.length < 2_000_000) failures.push('PDF file size is unexpectedly small');

await fs.writeFile(qaPath, [
  `Source figures: ${imageNodes.length}`,
  `Embedded figures: ${manifest.figures.length}`,
  `Browser-loaded figures: ${manifest.browserAudit?.length || 0}`,
  `PDF bytes: ${pdfBuffer.length}`,
  `PDF SHA-256: ${manifest.output.sha256}`,
  `Status: ${failures.length ? 'FAIL' : 'PASS'}`,
  ...failures.map(failure => `Failure: ${failure}`)
].join('\n') + '\n', 'utf8');

if (failures.length) throw new Error(failures.join('; '));
console.log(JSON.stringify(manifest.output, null, 2));
