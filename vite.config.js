import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { template } from 'lodash-es';
import YAML from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const localeFiles = {
  'index.html': path.resolve(__dirname, 'publish/i18n/index.en.yaml'),
  'index.zh.html': path.resolve(__dirname, 'publish/i18n/index.zh-CN.yaml'),
};
localeFiles['ongoing.html'] = localeFiles['index.html'];
localeFiles['ongoing.zh.html'] = localeFiles['index.zh.html'];

const ongoingTemplateFile = path.resolve(__dirname, 'publish/ongoing.html');
const templateFile = path.resolve(__dirname, 'publish/index.html');
const analyticsFile = path.resolve(__dirname, 'publish/common/analytics.html');
const homepageFiles = new Set([templateFile, ongoingTemplateFile, analyticsFile, ...Object.values(localeFiles)]);

const i18nHtmlPlugin = {
  name: 'i18n-html',
  configureServer(server) {
    server.watcher.add([...homepageFiles]);
    server.watcher.on('change', (file) => {
      if (homepageFiles.has(file)) server.ws.send({ type: 'full-reload', path: '*' });
    });
  },
  transformIndexHtml: {
    order: 'pre',
    handler(_html, ctx) {
      const name = ctx.path.replace(/^\//, '').replace(/\?.*$/, '') || 'index.html';
      if (!Object.hasOwn(localeFiles, name)) return _html;

      const data = YAML.parse(readFileSync(localeFiles[name], 'utf8'));
      const pageTemplate = name.startsWith('ongoing') ? ongoingTemplateFile : templateFile;
      const templateHtml = readFileSync(pageTemplate, 'utf8').replace(
        /<%=\s*require\(['"]!!raw-loader!\.\/common\/analytics\.html['"]\)\.default\s*%>/,
        () => readFileSync(analyticsFile, 'utf8'),
      );
      return template(templateHtml)({
        htmlWebpackPlugin: { options: { zi18n: data } },
      });
    },
  },
};

// Dev server falls back to the root index.html for directory URLs, so serve
// the static pages under public/ (e.g. /acg/) explicitly.
const publicDirIndexPlugin = {
  name: 'public-dir-index',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const m = req.url && req.url.match(/^(\/acg(?:\/recommend)?)(\/)?(\?.*)?$/);
      if (m) {
        if (!m[2]) {
          res.statusCode = 302;
          res.setHeader('Location', `${m[1]}/${m[3] || ''}`);
          res.end();
          return;
        }
        req.url = `${m[1]}/index.html${m[3] || ''}`;
      }
      next();
    });
  },
};

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  plugins: [publicDirIndexPlugin, i18nHtmlPlugin],
  css: {
    preprocessorOptions: {
      scss: { api: 'modern-compiler' },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        en: path.resolve(__dirname, 'index.html'),
        zh: path.resolve(__dirname, 'index.zh.html'),
        ongoing: path.resolve(__dirname, 'ongoing.html'),
        ongoingZh: path.resolve(__dirname, 'ongoing.zh.html'),
        aboutSuicide: path.resolve(__dirname, 'about-suicide.html'),
        death: path.resolve(__dirname, 'death.html'),
        freedom: path.resolve(__dirname, 'freedom.html'),
        loneliness: path.resolve(__dirname, 'loneliness.html'),
        meaning: path.resolve(__dirname, 'meaning.html'),
        'fight-club': path.resolve(__dirname, 'books/fight-club.html'),
        'siddhartha': path.resolve(__dirname, 'books/siddhartha.html'),
        love: path.resolve(__dirname, 'love.html'),
        all: path.resolve(__dirname, 'all.html'),
        psychology: path.resolve(__dirname, 'psychology.html'),
        'escape-from-freedom': path.resolve(__dirname, 'books/escape-from-freedom.html'),
        'the-art-of-loving': path.resolve(__dirname, 'books/the-art-of-loving.html'),
        'the-agony-of-eros': path.resolve(__dirname, 'books/the-agony-of-eros.html'),
        'why-love-hurts': path.resolve(__dirname, 'books/why-love-hurts.html'),
        'the-love-trap': path.resolve(__dirname, 'books/the-love-trap.html'),
        'the-end-of-love': path.resolve(__dirname, 'books/the-end-of-love.html'),
        'madame-bovary': path.resolve(__dirname, 'books/madame-bovary.html'),
        'the-evolution-of-love': path.resolve(__dirname, 'books/the-evolution-of-love.html'),
        'reinventing-your-life': path.resolve(__dirname, 'books/reinventing-your-life.html'),
        'the-power-of-self-compassion': path.resolve(__dirname, 'books/the-power-of-self-compassion.html'),
      },
    },
  },
});
