import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['/display/', ['index.html', 'text/html']],
  ['/display/style.css', ['style.css', 'text/css']],
  ['/display/board.mjs', ['board.mjs', 'text/javascript']],
  ['/display/client.mjs', ['client.mjs', 'text/javascript']]
]);

export function createDisplay(pool, token, reserved) {
  if (!token) return null;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token) || reserved.includes(token)) {
    throw Error('Use a distinct random 32–128 character display token');
  }
  const expected = Buffer.from('Bearer ' + token);
  return async (req, res, url) => {
    if (req.method !== 'GET' || url.search) return false;
    const asset = assets.get(url.pathname);
    if (!asset && url.pathname !== '/v1/display/counts') return false;
    const headers = {
      'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
    };
    if (asset) {
      const source = await readFile(new URL('./display/' + asset[0], import.meta.url));
      res.writeHead(200, { ...headers, 'content-type': asset[1] + '; charset=utf-8' });
      res.end(source);
      return true;
    }
    const auth = Buffer.from(req.headers.authorization || '');
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
      res.writeHead(401, headers);
      res.end();
      return true;
    }
    const { rows } = await pool.query(`
      SELECT COUNT(*) FILTER (WHERE status='running')::int AS running,
             COUNT(*) FILTER (WHERE status='awaiting_hitl')::int AS waiting,
             COUNT(*) FILTER (WHERE status='completed')::int AS completed,
             COUNT(*) FILTER (WHERE status='failed')::int AS failed,
             COUNT(*) FILTER (WHERE status='cancelled')::int AS cancelled
        FROM runs`);
    const { running, waiting, completed, failed, cancelled } = rows[0];
    res.writeHead(200, { ...headers, 'content-type': 'application/json' });
    res.end(JSON.stringify({ running, waiting, completed, failed, cancelled }));
    return true;
  };
}
