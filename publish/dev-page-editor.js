import { readFileSync, writeFileSync, renameSync, unlinkSync, lstatSync, mkdtempSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLibraryPage } from './site.js';

const updated = /^\s*<!--\s*updated:[^\n]*?-->\r?\n?/;
const toBody = source => source.replace(updated, '').replaceAll('\r\n', '\n');
const timestamp = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'short',
});

function mergeDraft(draft, base, latest) {
  const directory = mkdtempSync(join(tmpdir(), 'zjffun-page-'));
  try {
    const files = [draft, base, latest].map((body, index) => {
      const file = join(directory, String(index));
      writeFileSync(file, body);
      return file;
    });
    const result = spawnSync('git', [
      'merge-file', '--stdout', '--diff3',
      '-L', 'Draft', '-L', 'Original', '-L', 'Disk', ...files,
    ], { encoding: 'utf8', timeout: 5000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error || result.status === null || result.status > 127) {
      throw new Error('Could not merge the page draft');
    }
    return { body: result.stdout, conflicts: result.status };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function registerPageEditor(server) {
  server.middlewares.use('/__page-editor', async (req, res) => {
    const send = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    const host = req.headers.host ?? '';
    const address = req.socket.remoteAddress;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host) ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) return send(403, {});
    try {
      const url = new URL(req.url, 'http://' + host);
      if (req.headers.origin && req.headers.origin !== url.origin) return send(403, {});
      const name = url.searchParams.get('file') ?? '';
      if (!/^pages\/[a-z0-9-]+\.html$/.test(name) || !isLibraryPage(name)) return send(404, {});
      const file = fileURLToPath(new URL('../' + name, import.meta.url));
      if (!lstatSync(file).isFile()) return send(404, {});
      if (req.method === 'GET') return send(200, { source: readFileSync(file, 'utf8') });
      if (req.method !== 'POST') return send(405, {});
      if (req.headers.origin !== url.origin || req.headers['content-type'] !== 'application/json') {
        return send(403, {});
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4 * 1024 * 1024) {
          req.resume();
          return send(413, {});
        }
        chunks.push(chunk);
      }
      const { original, body } = JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {};
      if (typeof original !== 'string' || typeof body !== 'string') return send(400, {});
      if (/^(?:<{7} Draft|\|{7} Original|={7}|>{7} Disk)\r?$/m.test(body)) return send(422, {});
      const latest = readFileSync(file, 'utf8');
      const draft = toBody(body);
      if (draft.trimEnd() === toBody(latest).trimEnd()) return send(200, { source: latest });
      if (toBody(latest) !== toBody(original)) {
        return send(409, { source: latest, ...mergeDraft(draft, toBody(original), toBody(latest)) });
      }
      const eol = latest.includes('\r\n') && !/(^|[^\r])\n/.test(latest) ? '\r\n' : '\n';
      const source = ('<!-- updated: ' + timestamp.format(new Date()) + ' -->\n' +
        draft + (draft.endsWith('\n') ? '' : '\n')).replaceAll('\n', eol);
      const temporary = file + '.' + randomUUID() + '.tmp';
      try {
        writeFileSync(temporary, source, { flag: 'wx', mode: lstatSync(file).mode & 0o777 });
        const current = readFileSync(file, 'utf8');
        if (current !== latest) {
          return send(409, { source: current, ...mergeDraft(draft, toBody(original), toBody(current)) });
        }
        renameSync(temporary, file);
      } finally {
        try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      }
      return send(200, { source });
    } catch (error) {
      return send(error instanceof SyntaxError ? 400 : error.code === 'ENOENT' ? 404 : 500, {});
    }
  });
}
