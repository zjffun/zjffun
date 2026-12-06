import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { pageInputs, renderPage } from './publish/site.js';
import { registerPageEditor } from './publish/dev-page-editor.js';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [{
    name: 'site-pages',
    transformIndexHtml: { order: 'pre', handler: (html, ctx) => renderPage(html, ctx.path, Boolean(ctx.server)) },
    configureServer(server) {
      registerPageEditor(server);
      server.watcher.on('change', file => {
        if (file.includes('/publish/') || file.includes('/pages/') || file.endsWith('/recommend/items.json')) {
          server.ws.send({ type: 'full-reload', path: '*' });
        }
      });
      server.middlewares.use((req, res, next) => {
        const m = req.url?.match(/^(\/acg(?:\/recommend)?)(\/)?(\?.*)?$/);
        if (m && !m[2]) {
          res.writeHead(302, { Location: m[1] + '/' + (m[3] || '') });
          return res.end();
        }
        if (m) req.url = m[1] + '/index.html' + (m[3] || '');
        next();
      });
    },
  }],
  build: { rollupOptions: { input: pageInputs } },
});
