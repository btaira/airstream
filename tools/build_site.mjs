import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'site');
const output = join(root, 'dist');
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const saveJson = (path, data) => writeFile(path, JSON.stringify(data) + '\n');
const { chapters } = await readJson(join(root, 'metadata', 'airstream-source-manifest.json'));
const template = await readFile(join(source, 'chapter-template.html'), 'utf8');
const overview = await readFile(join(source, 'index.html'), 'utf8');
const navigation = [];
const search = [];

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

async function copy(sourcePath, outputPath) {
  await mkdir(dirname(outputPath), { recursive: true });
  await copyFile(sourcePath, outputPath);
}

async function copyScan(directory, destination, name) {
  requireCondition(/^\d{3}(?:-figure-\d+)?\.webp$/.test(name), `Invalid scan filename: ${name}`);
  const file = join(directory, name);
  const bytes = await readFile(file);
  requireCondition(bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP', `Invalid WebP: ${file}`);
  await copy(file, join(destination, name));
}

for (const [index, chapter] of chapters.entries()) {
  requireCondition(chapter.chapter === index + 1, `Unexpected chapter order: ${chapter.title}`);
  const slug = chapter.title.toLowerCase().replaceAll('.', '').replaceAll(' ', '-');
  requireCondition(/^[a-z0-9-]+$/.test(slug), `Invalid chapter slug: ${slug}`);
  const directory = join(source, 'manual', slug);
  const destination = join(output, 'manual', slug);
  const data = await readJson(join(directory, 'index.json'));
  const number = String(chapter.chapter).padStart(2, '0');
  const pdf = join(root, chapter.local_path);
  const digest = createHash('sha256').update(await readFile(pdf)).digest('hex');
  requireCondition(digest === chapter.sha256, `Source PDF changed: ${chapter.filename}`);
  requireCondition(data.pages.length === chapter.pages, `Page count mismatch in ${slug}`);
  requireCondition(overview.includes(`href="chapters/${slug}/"`), `No overview link for ${slug}`);
  requireCondition((data.contents || []).every(item =>
    item.title && Number.isInteger(item.page) && item.page >= 1 && item.page <= chapter.pages
  ), `Invalid contents link in ${slug}`);

  for (const [pageIndex, page] of data.pages.entries()) {
    requireCondition(page.number === pageIndex + 1, `Page order mismatch in ${slug}`);
    requireCondition(typeof page.text === 'string' && page.width > 0 && page.height > 0,
      `Invalid page data for ${slug} page ${page.number}`);
    await copyScan(directory, destination, page.image);
    for (const figure of page.figures || []) {
      await copyScan(directory, destination, figure.image);
    }
    const headings = (data.contents || []).filter(item => item.page === page.number).map(item => item.title);
    search.push({ slug, title: chapter.title, page: page.number, headings, text: page.text });
  }

  await saveJson(join(destination, 'index.json'), data);
  await copy(pdf, join(destination, 'original.pdf'));

  const pageDirectory = join(output, 'chapters', slug);
  await mkdir(pageDirectory, { recursive: true });
  const values = { TITLE: chapter.title, SLUG: slug, NUMBER: number, COUNT: chapters.length, PAGES: chapter.pages };
  const html = template.replaceAll(/\{\{(\w+)\}\}/g, (_, key) => {
    requireCondition(Object.hasOwn(values, key), `Unknown template field ${key}`);
    return values[key];
  });
  await writeFile(join(pageDirectory, 'index.html'), html);
  navigation.push({ chapter: chapter.chapter, title: chapter.title, slug, pages: chapter.pages, filename: chapter.filename });
}

for (const name of [
  'index.html', 'base.css', 'overview.css', 'overview.js', 'search.html', 'search.css', 'search.mjs',
  'search-engine.mjs', 'chapter.css', 'chapter.js',
]) {
  await copy(join(source, name), join(output, name));
}
await saveJson(join(output, 'manual', 'chapters.json'), { chapters: navigation });
await saveJson(join(output, 'manual', 'search-index.json'), search);
await writeFile(join(output, '.nojekyll'), '');
console.log(`Built dist/ with ${navigation.length} chapters, ${search.length} scans, and all original chapter PDFs.`);
