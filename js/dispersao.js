// Dispersão: cada ponto é um município. Pontos em canvas (5.570 em SVG pesam
// no hover), eixos e seleção em SVG por cima. Hover pelo vizinho mais próximo
// num quadtree em coordenadas de tela.

import { D, fmt, fmtCurto, ehNum, escala, CATEG } from './dados.js';
import { estado, on, definir } from './estado.js';

const $ = (id) => document.getElementById(id);
const M = { t: 16, r: 24, b: 48, l: 64 };
let pts = [], qt = null, ocultas = new Set(), escalas = null;

export function iniciarDispersao() {
  const num = (sel, val) => {
    $(sel).innerHTML = D.temas.map((t) => {
      const ops = t.indicadores.filter((m) => ehNum(m.id))
        .map((m) => `<option value="${m.id}">${m.rotulo}</option>`).join('');
      return ops ? `<optgroup label="${t.tema}">${ops}</optgroup>` : '';
    }).join('');
    $(sel).value = val;
  };
  num('sc-x', estado.scX);
  num('sc-y', estado.scY);
  $('sc-cor').innerHTML = '<option value="nenhuma">uma cor só</option>'
    + D.temas.map((t) => {
      const ops = t.indicadores.filter((m) => !ehNum(m.id) && (m.categorias?.length ?? 0) <= 10)
        .map((m) => `<option value="${m.id}">${m.rotulo}</option>`).join('');
      return ops ? `<optgroup label="${t.tema}">${ops}</optgroup>` : '';
    }).join('') + '<optgroup label="Território"><option value="regiao">Região</option></optgroup>';
  $('sc-cor').value = estado.scCor;

  $('sc-x').addEventListener('change', (e) => definir('scX', e.target.value));
  $('sc-y').addEventListener('change', (e) => definir('scY', e.target.value));
  $('sc-cor').addEventListener('change', (e) => { ocultas = new Set(); definir('scCor', e.target.value); });
  ['sc-logx', 'sc-logy', 'sc-tam'].forEach((i) => $(i).addEventListener('change', desenhar));

  on('scX', (v) => { $('sc-x').value = v; desenhar(); });
  on('scY', (v) => { $('sc-y').value = v; desenhar(); });
  on('scCor', desenhar);
  on('municipio', () => { if (estado.vista === 'dispersao') desenharSelecao(); });
  on('destaque', () => { if (estado.vista === 'dispersao') pedirDestaque(); });
  $('sc-chip').querySelector('button').addEventListener('click', () => definir('destaque', null));
  on('vista', (v) => { if (v === 'dispersao') desenhar(); });
  on('layout', () => { if (estado.vista === 'dispersao') setTimeout(desenhar, 200); });
  on('tema-visual', () => { if (estado.vista === 'dispersao') desenhar(); });
  new ResizeObserver(() => { if (estado.vista === 'dispersao') desenhar(); }).observe($('sc-area'));

  const area = $('sc-area'), dica = $('sc-dica');
  area.addEventListener('mousemove', (ev) => {
    if (!qt) return;
    const r = area.getBoundingClientRect();
    const p = qt.find(ev.clientX - r.left, ev.clientY - r.top, 10);
    if (!p) { dica.hidden = true; area.style.cursor = ''; return; }
    area.style.cursor = 'pointer';
    const l = p.l;
    dica.innerHTML = `<b>${l.municipio} (${l.uf})</b>`
      + `${D.ind.get(estado.scX).rotulo}: <span class="v">${fmt(estado.scX, l[estado.scX])}</span><br>`
      + `${D.ind.get(estado.scY).rotulo}: <span class="v">${fmt(estado.scY, l[estado.scY])}</span>`
      + (estado.scCor !== 'nenhuma' ? `<br>${rotuloCor()}: ${l[estado.scCor] ?? '—'}` : '');
    dica.hidden = false;
    dica.style.left = Math.min(p.sx + 12, r.width - dica.offsetWidth - 6) + 'px';
    dica.style.top = Math.max(p.sy - dica.offsetHeight - 10, 4) + 'px';
  });
  area.addEventListener('mouseleave', () => { dica.hidden = true; });
  area.addEventListener('click', (ev) => {
    if (!qt) return;
    const r = area.getBoundingClientRect();
    const p = qt.find(ev.clientX - r.left, ev.clientY - r.top, 10);
    if (p) definir('municipio', p.l.cod_ibge);
  });
}

const rotuloCor = () => (estado.scCor === 'regiao' ? 'Região' : D.ind.get(estado.scCor)?.rotulo);

function corDe() {
  const id = estado.scCor;
  if (id === 'nenhuma') return { cor: () => '#257de0', classes: [] };
  if (id === 'regiao') {
    const regs = ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'];
    const mapa = new Map(regs.map((r, i) => [r, CATEG[i]]));
    return { cor: (v) => mapa.get(v) ?? '#9a9a94',
             classes: regs.map((r) => ({ rotulo: r, valor: r, cor: mapa.get(r) })) };
  }
  return escala(id);
}

function desenhar() {
  const area = $('sc-area');
  const W = area.clientWidth, H = area.clientHeight;
  if (!W || !H) return;
  const canvas = $('sc-canvas'), svg = d3.select('#sc-svg');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const X = estado.scX, Y = estado.scY, C = estado.scCor;
  const cd = corDe();
  const visivel = (l) => C === 'nenhuma' || !ocultas.has(l[C]);
  const dados = D.linhas.filter((l) => l[X] != null && l[Y] != null && Number.isFinite(l[X]) && Number.isFinite(l[Y]));

  // Log como symlog: aceita zero (contagens, valores de PVL), que log puro não aceita.
  const mk = (log, dom, range) => (log ? d3.scaleSymlog().constant(Math.max(1e-3, Math.abs(dom[1] - dom[0]) / 1000)) : d3.scaleLinear())
    .domain(dom).range(range).nice();
  const ext = (id) => { const e = d3.extent(dados, (l) => l[id]); return e[0] === e[1] ? [e[0] - 1, e[1] + 1] : e; };
  const sx = mk($('sc-logx').checked, ext(X), [M.l, W - M.r]);
  const sy = mk($('sc-logy').checked, ext(Y), [H - M.b, M.t]);
  const tam = $('sc-tam').checked
    ? d3.scaleSqrt().domain([0, d3.max(D.linhas, (l) => l.populacao)]).range([1.2, 22]) : null;
  escalas = { sx, sy };

  // Eixos e grade.
  svg.selectAll('*').remove();
  const nTx = Math.max(2, Math.floor((W - M.l - M.r) / 90)), nTy = Math.max(2, Math.floor((H - M.t - M.b) / 50));
  svg.append('g').attr('class', 'grade').attr('transform', `translate(0,${H - M.b})`)
    .call(d3.axisBottom(sx).ticks(nTx).tickSize(-(H - M.t - M.b)).tickFormat(''));
  svg.append('g').attr('class', 'grade').attr('transform', `translate(${M.l},0)`)
    .call(d3.axisLeft(sy).ticks(nTy).tickSize(-(W - M.l - M.r)).tickFormat(''));
  svg.append('g').attr('class', 'eixo').attr('transform', `translate(0,${H - M.b})`)
    .call(d3.axisBottom(sx).ticks(nTx).tickFormat((v) => fmtCurto(X, v)));
  svg.append('g').attr('class', 'eixo').attr('transform', `translate(${M.l},0)`)
    .call(d3.axisLeft(sy).ticks(nTy).tickFormat((v) => fmtCurto(Y, v)));
  svg.append('text').attr('class', 'titulo-eixo').attr('x', W - M.r).attr('y', H - 10).attr('text-anchor', 'end')
    .text(D.ind.get(X).rotulo + ' →');
  svg.append('text').attr('class', 'titulo-eixo').attr('transform', `translate(14,${M.t}) rotate(-90)`)
    .attr('text-anchor', 'end').text(D.ind.get(Y).rotulo + ' →');

  // Medianas dos dois eixos (de todos os municípios com dado): com os dois índices
  // nos eixos, são exatamente os cortes dos quatro tipos.
  const cor2 = getComputedStyle(document.documentElement).getPropertyValue('--texto-3');
  const mx = d3.median(dados, (l) => l[X]), my = d3.median(dados, (l) => l[Y]);
  const gm = svg.append('g').attr('class', 'medianas');
  gm.append('line').attr('x1', sx(mx)).attr('x2', sx(mx)).attr('y1', M.t).attr('y2', H - M.b)
    .attr('stroke', cor2).attr('stroke-dasharray', '4 3');
  gm.append('line').attr('x1', M.l).attr('x2', W - M.r).attr('y1', sy(my)).attr('y2', sy(my))
    .attr('stroke', cor2).attr('stroke-dasharray', '4 3');
  gm.append('text').attr('x', sx(mx) + 4).attr('y', M.t + 10).attr('fill', cor2).attr('font-size', 11)
    .text('mediana ' + fmtCurto(X, mx));
  gm.append('text').attr('x', W - M.r - 4).attr('y', sy(my) - 5).attr('text-anchor', 'end').attr('fill', cor2)
    .attr('font-size', 11).text('mediana ' + fmtCurto(Y, my));

  // Pontos: maiores primeiro, para os pequenos não sumirem embaixo.
  pts = dados.filter(visivel).map((l) => ({ l, sx: sx(l[X]), sy: sy(l[Y]), r: tam ? tam(l.populacao ?? 0) : 2.3 }));
  if (tam) pts.sort((a, b) => b.r - a.r);
  ctx.globalAlpha = tam ? 0.55 : 0.7;
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, p.r, 0, 2 * Math.PI);
    ctx.fillStyle = C === 'nenhuma' ? '#257de0' : cd.cor(p.l[C]);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  qt = d3.quadtree().x((p) => p.sx).y((p) => p.sy).addAll(pts);

  // Informação: n e correlação de postos (Spearman), que não depende de escala.
  const rho = spearman(pts.map((p) => p.l[X]), pts.map((p) => p.l[Y]));
  $('sc-info').textContent = `${pts.length.toLocaleString('pt-BR')} municípios · correlação de Spearman ${rho == null ? '—' : rho.toFixed(2).replace('.', ',')}`;

  // Legenda clicável: liga e desliga categorias.
  const leg = $('sc-legenda');
  leg.innerHTML = C === 'nenhuma' ? '' : `<span>${rotuloCor()}:</span>` + cd.classes.map((c) =>
    `<span class="item${ocultas.has(c.valor) ? ' off' : ''}" data-v="${encodeURIComponent(c.valor)}">`
    + `<span class="cx" style="background:${c.cor}"></span>${c.rotulo}</span>`).join('')
    + (cd.classes.length ? '<span class="nota">(clique para ocultar ou mostrar)</span>' : '');
  leg.querySelectorAll('.item').forEach((it) => it.addEventListener('click', () => {
    const v = decodeURIComponent(it.dataset.v);
    ocultas.has(v) ? ocultas.delete(v) : ocultas.add(v);
    desenhar();
  }));
  corPonto = (l) => (C === 'nenhuma' ? '#257de0' : cd.cor(l[C]));
  desenharSelecao();
  desenharDestaque();
}

// ---------------------------------------------------------------- destaque
// Camada própria por cima dos pontos: um véu na cor do fundo apaga os demais e
// os destacados são redesenhados com contorno. Não toca nos 5.559 pontos de
// baixo, então custa menos de 1 ms. No máximo uma vez por quadro.
let corPonto = () => '#257de0';
let quadroPedido = false;
function pedirDestaque() {
  if (quadroPedido) return;
  quadroPedido = true;
  requestAnimationFrame(() => { quadroPedido = false; desenharDestaque(); });
}

function desenharDestaque() {
  const area = $('sc-area'), cv = $('sc-dest'), chip = $('sc-chip');
  const W = area.clientWidth, H = area.clientHeight, dpr = window.devicePixelRatio || 1;
  if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const d = estado.destaque;
  if (!d) { chip.hidden = true; return; }
  const alvo = pts.filter((p) => d.teste(p.l));
  const css = getComputedStyle(document.documentElement);
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = css.getPropertyValue('--fundo').trim() || '#fff';
  ctx.fillRect(M.l, M.t, W - M.l - M.r, H - M.t - M.b);
  ctx.globalAlpha = 1;
  for (const p of alvo) {
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(p.r, 2.5), 0, 2 * Math.PI);
    ctx.fillStyle = corPonto(p.l);
    ctx.fill();
  }
  ctx.beginPath();
  for (const p of alvo) { const r = Math.max(p.r, 2.5) + 1; ctx.moveTo(p.sx + r, p.sy); ctx.arc(p.sx, p.sy, r, 0, 2 * Math.PI); }
  ctx.lineWidth = 1; ctx.strokeStyle = css.getPropertyValue('--selecao').trim() || '#000';
  ctx.stroke();
  // Quantos estão no gráfico: municípios sem um dos eixos não aparecem.
  const total = D.linhas.filter(d.teste).length;
  chip.querySelector('span').textContent = `${d.fixo ? 'Fixo · ' : ''}${d.rotulo} — ${alvo.length.toLocaleString('pt-BR')}`
    + `${total !== alvo.length ? ` de ${total.toLocaleString('pt-BR')}` : ''} município${total === 1 ? '' : 's'}`;
  chip.hidden = false;
}

function desenharSelecao() {
  const svg = d3.select('#sc-svg');
  svg.selectAll('.sel').remove();
  const l = D.porCod.get(estado.municipio);
  if (!l || !escalas || l[estado.scX] == null || l[estado.scY] == null) return;
  const x = escalas.sx(l[estado.scX]), y = escalas.sy(l[estado.scY]);
  const g = svg.append('g').attr('class', 'sel');
  g.append('circle').attr('cx', x).attr('cy', y).attr('r', 7).attr('fill', 'none')
    .attr('stroke', getComputedStyle(document.documentElement).getPropertyValue('--selecao')).attr('stroke-width', 2.5);
  const W = $('sc-area').clientWidth;
  g.append('text').attr('class', 'sel-rotulo').attr('x', x + (x > W - 160 ? -11 : 11)).attr('y', y - 9)
    .attr('text-anchor', x > W - 160 ? 'end' : 'start').text(`${l.municipio} (${l.uf})`);
}

function spearman(a, b) {
  const n = a.length;
  if (n < 3) return null;
  const rank = (v) => {
    const idx = d3.range(n).sort((i, j) => v[i] - v[j]);
    const r = new Array(n);
    for (let i = 0; i < n;) {
      let j = i;
      while (j + 1 < n && v[idx[j + 1]] === v[idx[i]]) j++;
      for (let k = i; k <= j; k++) r[idx[k]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  };
  const ra = rank(a), rb = rank(b);
  const ma = d3.mean(ra), mb = d3.mean(rb);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return da && db ? num / Math.sqrt(da * db) : null;
}
