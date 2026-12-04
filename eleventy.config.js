import { mkdir, copyFile, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { markdown, readCatalog } from './catalog-loader.mjs';

const output = 'public';
const manifest = '.site-build.json';
const generatedPath = /^(?:index\.html|about\.html|assets\/(?:style\.css|reader\.js|favicon\.svg|ogp\.png)|[a-z0-9-]+\/(?:index\.html|s\d+\/ep\d+\.html|images\/.+\.(?:jpe?g|png|webp)))$/i;

export default function (config) {
  let catalog;
  config.addWatchTarget('./raw/');
  config.addWatchTarget('./about.md');
  config.addPassthroughCopy({ 'src/assets': 'assets' });
  config.addFilter('plainText', (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120));
  config.addPlugin(HtmlBasePlugin);

  config.on('eleventy.before', async () => {
    catalog = await readCatalog('raw');
  });
  config.addGlobalData('works', () => catalog.works);
  config.addGlobalData('episodes', () => catalog.episodes);
  config.addGlobalData('aboutBody', async () => markdown.render(await readFile('about.md', 'utf8')));

  config.on('eleventy.after', async ({ results, outputMode }) => {
    if (outputMode !== 'fs') return;
    const current = new Set(['assets/style.css', 'assets/reader.js', 'assets/favicon.svg', 'assets/ogp.png']);
    for (const result of results) {
      if (result.outputPath) current.add(path.relative(output, result.outputPath).split(path.sep).join('/'));
    }
    for (const [file, source] of catalog.copies) {
      const destination = path.join(output, file);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(source, destination);
      current.add(file);
    }

    // 公開対象から外れた原稿や画像だけを、前回のビルド記録をもとに取り除きます。
    let previous;
    try {
      previous = JSON.parse(await readFile(manifest, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      previous = [];
    }
    for (const file of previous) {
      if (current.has(file) || !generatedPath.test(file) || file.split('/').some(part => part === '..' || part.includes('\\'))) continue;
      try {
        await unlink(path.join(output, file));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    await writeFile(manifest, JSON.stringify([...current], null, 2) + '\n');
  });

  return { dir: { input: 'src', output }, templateFormats: ['njk'] };
}
