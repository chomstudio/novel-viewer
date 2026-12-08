import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import { load, JSON_SCHEMA } from 'js-yaml';

export const markdown = new MarkdownIt({ html: false }).disable('image');

const statuses = new Map([
  ['preparing', '準備中'],
  ['serializing', '連載中'],
  ['irregular', '不定期'],
  ['completed', '完結'],
]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const seasonPattern = /^s(0[1-9]|[1-9]\d+)$/;
const episodePattern = /^ep(0[1-9]|[1-9]\d+)\.md$/;

function fail(file, message) {
  throw new Error(file + ': ' + message);
}

async function readManuscript(file) {
  const text = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
  if (!/^---\r?\n/.test(text)) return { metadata: {}, body: text };
  // 本文とフロントマターを分離し、改行と区切り線を本文側に残します。
  const match = text.match(/^---\r?\n([\s\S]*?)^---[\t ]*(?:\r?\n|$)/m);
  if (!match || match.index !== 0) fail(file, 'フロントマターを --- で閉じてください。');
  let metadata;
  try {
    metadata = load(match[1], { schema: JSON_SCHEMA }) ?? {};
  } catch (error) {
    fail(file, 'YAML の形式が不正です。' + error.message);
  }
  if (typeof metadata !== 'object' || Array.isArray(metadata)) fail(file, 'フロントマターはキーと値で記述してください。');
  return { metadata, body: text.slice(match[0].length) };
}

function stringField(metadata, key, file, required = false, allowEmpty = false) {
  const exists = Object.hasOwn(metadata, key);
  if (!exists && !required) return undefined;
  const value = exists ? metadata[key] : undefined;
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
    fail(file, key + ' に文字列を指定してください。');
  }
  return value.trim();
}

async function entries(folder) {
  return (await readdir(folder, { withFileTypes: true })).filter(entry => !entry.name.startsWith('.'));
}

async function imageFiles(folder, prefix = 'images') {
  const files = new Set();
  for (const entry of await entries(folder)) {
    const name = prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      for (const child of await imageFiles(path.join(folder, entry.name), name)) files.add(child);
    } else if (entry.isFile() && /\.(?:jpe?g|png|webp)$/i.test(name)) {
      files.add(name);
    }
  }
  return files;
}

function resolveImage(relative, alt, file, workFolder, slug, files, copies) {
  if (!relative) return undefined;
  // 列挙した実ファイルと照合して、大文字・小文字違いとフォルダ外参照を防ぎます。
  if (relative.includes('\\') || !files.has(relative)) {
    fail(file, '作品フォルダ内に画像が見つかりません。 ' + relative);
  }
  const outputPath = slug + '/' + relative;
  copies.set(outputPath, path.join(workFolder, ...relative.split('/')));
  return { url: '/' + outputPath.split('/').map(encodeURIComponent).join('/'), alt };
}

function numberOf(value, file) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) fail(file, '番号が大きすぎます。');
  return number;
}

async function readWork(root, slug, copies) {
  const workFolder = path.join(root, slug);
  const contents = await entries(workFolder);
  const detail = path.join(workFolder, 'detail.md');
  if (!contents.some(entry => entry.name === 'detail.md' && entry.isFile())) fail(detail, '作品情報が必要です。');
  const { metadata, body } = await readManuscript(detail);
  const title = stringField(metadata, 'title', detail, true);
  const status = stringField(metadata, 'status', detail, true);
  if (!statuses.has(status)) fail(detail, 'status は preparing、serializing、irregular、completed のいずれかを指定してください。');
  if (Object.hasOwn(metadata, 'provisional') && typeof metadata.provisional !== 'boolean') {
    fail(detail, 'provisional は true または false を指定してください。');
  }
  if (Object.hasOwn(metadata, 'order') && (!Number.isSafeInteger(metadata.order) || metadata.order < 1)) {
    fail(detail, 'order は 1 以上の整数を指定してください。');
  }
  const images = contents.find(entry => entry.name === 'images');
  if (images && !images.isDirectory()) fail(path.join(workFolder, 'images'), 'フォルダを指定してください。');
  const files = images ? await imageFiles(path.join(workFolder, 'images')) : new Set();
  const cover = resolveImage(stringField(metadata, 'cover', detail), stringField(metadata, 'coverAlt', detail, false, true) ?? '',
    detail, workFolder, slug, files, copies);
  const work = {
    slug, url: '/' + slug + '/', title: title + (metadata.provisional ? '（仮）' : ''),
    status, statusLabel: statuses.get(status), order: metadata.order ?? null, cover, description: markdown.render(body), seasons: [], episodeCount: 0,
  };
  for (const entry of contents) {
    if (entry.name === 'detail.md' || entry.name === 'images') continue;
    const seasonFolder = path.join(workFolder, entry.name);
    const seasonMatch = entry.name.match(seasonPattern);
    if (!entry.isDirectory() || !seasonMatch) fail(seasonFolder, 'シーズンは s01、s02 の形式で配置してください。');
    const number = numberOf(seasonMatch[1], seasonFolder);
    const episodes = [];
    for (const chapter of await entries(seasonFolder)) {
      const file = path.join(seasonFolder, chapter.name);
      const episodeMatch = chapter.name.match(episodePattern);
      if (!chapter.isFile() || !episodeMatch) fail(file, '各話は ep01.md、ep02.md の形式で配置してください。');
      const episodeNumber = numberOf(episodeMatch[1], file);
      const { metadata: front, body: text } = await readManuscript(file);
      const episodeTitle = stringField(front, 'title', file) ?? '第' + episodeNumber + '話';
      if (Object.hasOwn(front, 'reviewed') && typeof front.reviewed !== 'boolean') {
        fail(file, 'reviewed は true または false を指定してください。');
      }
      let image = stringField(front, 'illustration', file);
      let alt = stringField(front, 'illustrationAlt', file, Boolean(image));
      if (!image) {
        // フロントマターで指定がなければ、命名規則（images/s02-ep01.webp など）に合う画像を自動で挿絵にします。
        const base = 'images/' + entry.name + '-' + chapter.name.replace(/\.md$/, '');
        image = ['webp', 'jpg', 'jpeg', 'png', 'WEBP', 'JPG', 'JPEG', 'PNG']
          .map(extension => base + '.' + extension)
          .find(candidate => files.has(candidate));
        if (image && alt === undefined) alt = '「' + episodeTitle + '」の挿絵';
      }
      episodes.push({
        number: episodeNumber, seasonNumber: number, title: episodeTitle,
        reviewed: Object.hasOwn(front, 'reviewed') ? front.reviewed : undefined,
        url: work.url + entry.name + '/' + chapter.name.replace(/\.md$/, '.html'),
        illustration: resolveImage(image, alt, file, workFolder, slug, files, copies),
        body: markdown.render(text), workTitle: work.title, workUrl: work.url,
      });
    }
    episodes.sort((a, b) => a.number - b.number);
    for (const [index, episode] of episodes.entries()) {
      episode.previous = episodes[index - 1]?.url;
      episode.next = episodes[index + 1]?.url;
    }
    if (episodes.length) work.seasons.push({ number, episodes });
    work.episodeCount += episodes.length;
  }
  if ((status === 'preparing') !== (work.episodeCount === 0)) {
    fail(detail, '公開話が 0 話なら preparing、1 話以上なら掲載状況に対応する値を指定してください。');
  }
  work.seasons.sort((a, b) => b.number - a.number);
  [work.latestSeason, ...work.olderSeasons] = work.seasons;
  return work;
}

/** 公開対象の作品と、検証済みの画像コピー元を組み立てます。 */
export async function readCatalog(root) {
  const works = [];
  const copies = new Map();
  for (const entry of (await entries(root)).sort((a, b) => a.name < b.name ? -1 : Number(a.name > b.name))) {
    if (!entry.isDirectory() || !slugPattern.test(entry.name) || entry.name === 'assets') {
      fail(path.join(root, entry.name), '作品フォルダ名は半角小文字・数字・ハイフンで指定してください。assets は予約名です。');
    }
    works.push(await readWork(root, entry.name, copies));
  }
  // 作品一覧の並びは detail.md の order（小さい順）を優先し、未指定はフォルダ名順のまま後ろに置きます。
  works.sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
  const episodes = works.flatMap(work => work.seasons.flatMap(season => season.episodes));
  return { works, episodes, copies };
}
