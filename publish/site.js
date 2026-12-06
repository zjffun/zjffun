import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { template } from 'lodash-es';
import YAML from 'yaml';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(path.join(root, file), 'utf8');
const render = (view, data) => template(read('publish/' + view + '.html'))(data);
const catalogFile = 'public/acg/recommend/items.json';

function routesFor(zh) {
  const localized = key => '/pages/' + key + (zh ? '' : '.en') + '.html';
  return {
    home: zh ? '/index.zh.html' : '/index.html',
    all: localized('all'), topics: localized('topics'), projects: localized('projects'),
    ongoing: '/pages/ongoing' + (zh ? '.zh' : '') + '.html',
    gallery: '/acg/recommend/' + (zh ? '' : 'index.en.html'),
  };
}

// Dates and local times in content comments use the author's Shanghai timezone.
function updateInfo(source, file) {
  const match = source.match(/^\s*<!--\s*updated:\s*(.*?)\s*-->/);
  if (!match) return {};
  const value = match[1];
  const parts = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?)(Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!parts) throw new Error('Invalid updated comment in ' + file + ': ' + value);
  const [, day, time, zone] = parts;
  const instant = day + 'T' + (time || '00:00') + (zone || '+08:00');
  const stamp = Date.parse(instant);
  const midnight = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(stamp) || midnight.toISOString().slice(0, 10) !== day) {
    throw new Error('Invalid updated comment in ' + file + ': ' + value);
  }
  return { updated: time ? instant : day, stamp, date: day.replaceAll('-', '.') };
}

function loadLibrary(zh, t, items) {
  const images = new Map(items.filter(i => i.page).map(i => [path.basename(i.page, '.html'), '/acg/recommend/' + i.image]));
  return libraryEntries().map(item => {
    const href = '/pages/' + item.slug + '.html';
    const source = read(href.slice(1));
    return {
      ...item, ...updateInfo(source, href), href, topics: item.topics || [],
      title: zh ? item.zh : item.en, summary: item.intro?.[zh ? 0 : 1] || '',
      image: item.image || item.cover?.src || images.get(item.slug),
      poster: !item.image && !item.cover && images.has(item.slug),
      category: item.kinds.map(k => t.kinds[k]).join(' · '),
    };
  }).sort((a,b) => (b.stamp ?? 0) - (a.stamp ?? 0));
}

function libraryEntries() {
  return YAML.parse(read('publish/library.yaml'));
}

export function isLibraryPage(file) {
  return libraryEntries().some(({ slug }) => file === 'pages/' + slug + '.html');
}

function galleryRows(items, entries) {
  return items.map(item => ({
    ...item, image: '/acg/recommend/' + item.image,
    entry: entries.find(e => item.page?.endsWith('/' + e.slug + '.html')),
    sources: Object.entries(item.links || {}).flatMap(([key, links]) => {
      const list = Array.isArray(links) ? links : [links];
      return list.filter(Boolean).map((link, i) => ({
        url: link.url || link,
        label: link.label || (key === 'bangumi' ? 'Bangumi' : 'Mikan') + (list.length > 1 ? ' ' + (i + 1) : ''),
      }));
    }),
  }));
}

export function renderPage(html, pathname, dev = false) {
  let name = pathname.split('?')[0];
  if (name === '/') name = '/index.html';
  if (name === '/acg/recommend/index.html') name = '/acg/recommend/';
  const zh = name !== '/index.html' && name !== '/pages/ongoing.html' && !name.endsWith('.en.html');
  const t = YAML.parse(read('publish/i18n/index.' + (zh ? 'zh-CN' : 'en') + '.yaml'));
  const routes = routesFor(zh), otherRoutes = routesFor(!zh);
  const topics = Object.entries(t.topicTitles);
  const topicUrl = slug => '/pages/' + slug + (zh ? '' : '.en') + '.html';
  const slug = path.basename(name).split('.')[0];
  let page = Object.keys(routes).find(key => routes[key] === name);
  const isTopic = !page && topics.some(([key]) => slug === key) && name === topicUrl(slug);
  if (!page && !isTopic && !name.startsWith('/pages/')) return html;
  const items = JSON.parse(read(catalogFile));
  const entries = loadLibrary(zh, t, items);
  const recent = entries.filter(e => e.updated);
  let title = t[page], description = t.description, active = page, alternate = otherRoutes[page];
  let detail = {};
  if (page === 'ongoing') title = t.ongoingTitle;
  if (page === 'gallery') {
    active = 'all';
    detail.gallery = galleryRows(items, entries);
  } else if (isTopic) {
    page = 'topic'; active = 'topics'; title = t.topicTitles[slug];
    alternate = '/pages/' + slug + (zh ? '.en' : '') + '.html';
    detail.children = entries.filter(e => e.topics.includes(slug));
  } else if (!page) {
    const entry = entries.find(e => e.href === name);
    if (!entry) return html;
    page = 'entry'; active = 'all'; title = entry.title; description = entry.summary || title;
    const topic = entry.topics[0];
    const parent = topic ? { href: topicUrl(topic), title: t.topicTitles[topic] }
      : entry.kinds.includes('anime') ? { href: routes.gallery, title: t.gallery } : { href: routes.all, title: t.all };
    const related = recent.filter(e => e !== entry && (
      e.topics.some(k => entry.topics.includes(k)) || e.kinds.some(k => entry.kinds.includes(k))
    )).slice(0, 2);
    const body = html.replace(/^\s*<!--[\s\S]*?-->\s*/, '');
    detail = { entry, parent, related, body, dev };
  }
  const ctx = { zh, t, title, description, page, active, alternate, routes, topics, topicUrl, entries, recent, ...detail };
  return render('layout', {
    ...ctx, content: render(page === 'home' ? 'index' : page, ctx),
    social: render('common/social', ctx), analytics: page === 'home' ? read('publish/common/analytics.html') : '',
  });
}

export const pageInputs = [
  'index.html', 'index.zh.html', 'acg/recommend/index.html', 'acg/recommend/index.en.html',
  ...readdirSync(path.join(root, 'pages')).filter(x => x.endsWith('.html')).map(x => 'pages/' + x),
];
