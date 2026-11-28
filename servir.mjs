// Servidor local para testar o explorador, sem dependências (só Node).
// Atende requisições com Range, que o PMTiles exige para ler a malha por partes.
//
//   node servir.mjs          # http://localhost:8000
//   node servir.mjs 8080     # outra porta

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.argv[2] ?? 8000);
const TIPO = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.pmtiles': 'application/octet-stream', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png',
};

http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]).replace(/^\/+/, '') || 'index.html';
  const arq = path.join(RAIZ, rel);
  if (!arq.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
  let st;
  try { st = fs.statSync(arq); } catch { res.writeHead(404).end('não encontrado'); return; }
  if (st.isDirectory()) { res.writeHead(302, { Location: '/' + path.posix.join(rel, 'index.html') }).end(); return; }
  const tipo = TIPO[path.extname(arq).toLowerCase()] ?? 'application/octet-stream';
  const faixa = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
  if (faixa) {
    const ini = faixa[1] ? Number(faixa[1]) : st.size - Number(faixa[2]);
    const fim = faixa[1] && faixa[2] ? Math.min(Number(faixa[2]), st.size - 1) : st.size - 1;
    res.writeHead(206, { 'Content-Type': tipo, 'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${ini}-${fim}/${st.size}`, 'Content-Length': fim - ini + 1 });
    fs.createReadStream(arq, { start: ini, end: fim }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
    fs.createReadStream(arq).pipe(res);
  }
}).listen(PORTA, () => console.log(`Explorador em http://localhost:${PORTA}  (Ctrl+C para parar)`));
