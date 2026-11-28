// Painel do município: valores do tema escolhido, cada um com a distribuição
// de todos os municípios (Brasil, UF ou mesmo porte) e a posição do selecionado.

import { D, fmt, ehNum, escala, distribuicao, percentil, ROTULO_REF } from './dados.js';
import { estado, on, definir } from './estado.js';

const $ = (id) => document.getElementById(id);
const NBINS = 28;

export function iniciarPainel() {
  const sel = $('pn-tema');
  sel.innerHTML = D.temas.map((t) => `<option>${t.tema}</option>`).join('');
  sel.addEventListener('change', () => { estado.temaPainel = sel.value; render(); });
  document.querySelectorAll('#pn-conteudo .seg button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#pn-conteudo .seg button').forEach((x) => x.classList.toggle('ativo', x === b));
    estado.ref = b.dataset.ref;
    render();
  }));
  $('pn-limpar').addEventListener('click', () => definir('municipio', null));
  on('municipio', render);
  on('indicador', (id) => {
    // O tema do painel acompanha o indicador ativo.
    estado.temaPainel = D.ind.get(id).tema;
    render();
  });
  estado.temaPainel = D.ind.get(estado.indicador).tema;
  render();
}

function render() {
  // O destaque vale para as barras desenhadas agora; redesenhar (outro município,
  // tema ou comparação) muda as barras, então o destaque antigo sai.
  if (estado.destaque) definir('destaque', null);
  const l = D.porCod.get(estado.municipio);
  $('pn-vazio').hidden = !!l;
  $('pn-conteudo').hidden = !l;
  if (!l) return;
  $('pn-nome').textContent = l.municipio;
  $('pn-sub').textContent = [l.uf, l.regiao, l.porte,
    l.populacao != null ? l.populacao.toLocaleString('pt-BR') + ' hab.' : null].filter(Boolean).join(' · ');

  // Chaves: tipo da matriz e os dois índices, sempre visíveis.
  const et = escala('matriz_tipo');
  const tipo = l.matriz_tipo;
  const chave = (id, rank) => {
    const r = l[rank];
    return `<div class="chave"><div class="r">${D.ind.get(id).rotulo}</div>`
      + `<div class="v">${fmt(id, l[id])}</div>`
      + `<div class="p">${r != null ? r.toLocaleString('pt-BR') + 'º de ' + D.linhas.length.toLocaleString('pt-BR') : ''}</div></div>`;
  };
  $('pn-chaves').innerHTML =
    `<div class="chave larga"><span class="selo" style="background:${tipo ? et.cor(tipo) : '#d9d9d5'}"></span>`
    + `<div><div class="r">Tipo na matriz demanda × capacidade</div><div><b>${tipo ?? 'sem classificação'}</b></div>`
    + `${l.preselecionado === 'Sim' ? '<div class="p">Pré-selecionado para o Diagnóstico 2</div>' : ''}</div></div>`
    + chave('indice_demanda', 'rank_demanda') + chave('indice_capacidade', 'rank_capacidade');

  $('pn-tema').value = estado.temaPainel;
  const tema = D.temas.find((t) => t.tema === estado.temaPainel) ?? D.temas[0];
  $('pn-lista').innerHTML = tema.indicadores.map((m) => itemHTML(m, l)).join('');
  $('pn-lista').querySelectorAll('.nome').forEach((n) =>
    n.addEventListener('click', () => definir('indicador', n.dataset.id)));
  ligarDestaque(l);
}

// ---------------------------------------------------------------- destaque
// Passar o mouse numa barra acende os municípios dela na dispersão; clicar
// fixa (e acende também no mapa); clicar de novo solta. O grupo respeita a
// comparação escolhida: com "UF", só os municípios da UF daquela barra.
function grupo(l) {
  if (estado.ref === 'uf') return (x) => x.uf === l.uf;
  if (estado.ref === 'porte') return (x) => x.porte === l.porte;
  return () => true;
}

function destaqueDe(alvo, l) {
  const id = alvo.dataset.id;
  const m = D.ind.get(id);
  const g = grupo(l);
  const sufixo = estado.ref === 'br' ? '' : ` · ${estado.ref === 'uf' ? l.uf : l.porte}`;
  if (alvo.classList.contains('hit')) {
    const a = Number(alvo.dataset.a);
    const b = alvo.dataset.b === 'inf' ? Infinity : Number(alvo.dataset.b);
    return { id, chave: `${id}|${a}`, teste: (x) => g(x) && x[id] != null && x[id] >= a && x[id] < b,
             rotulo: `${m.rotulo}: ${fmt(id, a)} a ${b === Infinity ? 'mais' : fmt(id, b)}${sufixo}` };
  }
  const v = decodeURIComponent(alvo.dataset.v);
  return { id, chave: `${id}|${v}`, teste: (x) => g(x) && x[id] === v, rotulo: `${m.rotulo}: ${v}${sufixo}` };
}

function ligarDestaque(l) {
  const lista = $('pn-lista');
  const alvos = lista.querySelectorAll('rect.hit, .cats .cat');
  alvos.forEach((alvo) => {
    alvo.addEventListener('mouseenter', () => {
      if (estado.destaque?.fixo) return;               // fixo manda até ser solto
      definir('destaque', { ...destaqueDe(alvo, l), fixo: false });
    });
    alvo.addEventListener('mouseleave', () => {
      if (estado.destaque && !estado.destaque.fixo) definir('destaque', null);
    });
    alvo.addEventListener('click', () => {
      const d = destaqueDe(alvo, l);
      if (estado.destaque?.fixo && estado.destaque.chave === d.chave) definir('destaque', null);
      else definir('destaque', { ...d, fixo: true });
      marcarFixa();
    });
  });
}

// Marca a barra fixada sem redesenhar o painel (o hover continua funcionando).
function marcarFixa() {
  const d = estado.destaque;
  $('pn-lista').querySelectorAll('rect.b.fixa, .cats .cat.fixa').forEach((e) => e.classList.remove('fixa'));
  if (!d?.fixo) return;
  $('pn-lista').querySelectorAll('rect.hit').forEach((h) => {
    if (`${h.dataset.id}|${h.dataset.a}` === d.chave) h.previousElementSibling.classList.add('fixa');
  });
  $('pn-lista').querySelectorAll('.cats .cat').forEach((c) => {
    if (`${c.dataset.id}|${decodeURIComponent(c.dataset.v)}` === d.chave) c.classList.add('fixa');
  });
}

function itemHTML(m, l) {
  const v = l[m.id];
  const ativo = m.id === estado.indicador ? ' ativo' : '';
  const cab = `<div class="cab"><span class="nome" data-id="${m.id}" title="Pintar o mapa com este indicador">${m.rotulo}</span>`
    + `<span class="val">${fmt(m.id, v)}</span></div>`;
  return `<div class="ind${ativo}">${cab}${ehNum(m.id) ? histograma(m.id, l) : barraCategorias(m.id, l)}</div>`;
}

// Histograma em SVG. Eixo cortado no percentil 99 para a cauda não achatar
// tudo à esquerda; valores acima vão para a última barra, e a posição do
// município continua exata no texto.
function histograma(id, l) {
  const { vals: todos } = distribuicao(id, estado.ref, l);
  const v = l[id];
  if (todos.length < 5) return '<div class="pos">distribuição indisponível</div>';
  // Massa no mínimo (contagens e valores de PVL, PPP: a maioria é zero): sem
  // separar, o histograma vira uma barra só. A massa sai do desenho e vira texto.
  const minimo = todos[0];
  const nMin = d3.bisectRight(todos, minimo);
  const massa = nMin / todos.length > 0.35 && nMin < todos.length - 4;
  const vals = massa ? todos.slice(nMin) : todos;
  const lo = vals[0];
  let hi = d3.quantileSorted(vals, 0.99);
  if (hi <= lo) hi = vals[vals.length - 1];
  if (hi <= lo) return `<div class="pos">todos os municípios ${ROTULO_REF[estado.ref]} têm o mesmo valor</div>`;
  const x = d3.scaleLinear().domain([lo, hi]).range([0, 300]);
  const bins = d3.bin().domain([lo, hi]).thresholds(x.ticks(NBINS))(vals.map((a) => Math.min(a, hi)));
  const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)]).range([0, 30]);
  const vClip = v == null || (massa && v <= minimo) ? null : Math.min(Math.max(v, lo), hi);
  const med = d3.quantileSorted(todos, 0.5);
  const ultimo = bins.length - 1;
  const barras = bins.map((b, k) => {
    const sel = vClip != null && vClip >= b.x0 && (vClip < b.x1 || b.x1 === hi);
    const w = Math.max(x(b.x1) - x(b.x0) - 1, 0.5);
    // Faixa real da barra: a última recebe a cauda cortada (até +infinito).
    const fixa = estado.destaque?.fixo && estado.destaque.chave === `${id}|${b.x0}`;
    return `<rect class="b${sel ? ' sel' : ''}${fixa ? ' fixa' : ''}" x="${x(b.x0)}" y="${32 - y(b.length)}" width="${w}" height="${y(b.length)}"></rect>`
      + `<rect class="hit" x="${x(b.x0)}" y="0" width="${Math.max(x(b.x1) - x(b.x0), 1)}" height="34" data-id="${id}"`
      + ` data-a="${b.x0}" data-b="${k === ultimo ? 'inf' : b.x1}" data-n="${b.length}"></rect>`;
  }).join('');
  const mk = vClip == null ? '' : `<line class="mk" x1="${x(vClip)}" x2="${x(vClip)}" y1="0" y2="34"></line>`;
  const mdl = med >= lo && med <= hi ? `<line class="md" x1="${x(med)}" x2="${x(med)}" y1="2" y2="34"></line>` : '';
  let pos;
  if (v == null) pos = 'sem dado para este município';
  else {
    const p = percentil(todos, v);
    pos = `maior que ${Math.round(p)}% dos municípios ${ROTULO_REF[estado.ref]} · mediana ${fmt(id, med)}`;
  }
  if (massa) pos += ` · ${Math.round((100 * nMin) / todos.length)}% têm ${fmt(id, minimo)} (fora do gráfico)`;
  return `<svg viewBox="0 0 300 34" preserveAspectRatio="none" role="img" aria-label="Distribuição de ${D.ind.get(id).rotulo}">${barras}${mdl}${mk}</svg>`
    + `<div class="pos">${pos}</div>`;
}

function barraCategorias(id, l) {
  const { vals } = distribuicao(id, estado.ref, l);
  const e = escala(id);
  const n = vals.length;
  if (!n) return '';
  const cont = d3.rollup(vals, (a) => a.length, (a) => a);
  const partes = e.classes.filter((c) => cont.get(c.valor)).map((c) => {
    const k = cont.get(c.valor);
    const sel = l[id] === c.valor ? ' sel' : '';
    const fixa = estado.destaque?.fixo && estado.destaque.chave === `${id}|${c.valor}` ? ' fixa' : '';
    return `<div class="cat${sel}${fixa}" data-id="${id}" data-v="${encodeURIComponent(c.valor)}" style="width:${(100 * k) / n}%;background:${c.cor}" title="${c.rotulo}: ${k.toLocaleString('pt-BR')} (${Math.round((100 * k) / n)}%)"></div>`;
  }).join('');
  const k = cont.get(l[id]) ?? 0;
  const pc = (100 * k) / n;
  const txt = pc < 1 ? `${k.toLocaleString('pt-BR')} município${k > 1 ? 's' : ''} (menos de 1%)` : `${Math.round(pc)}% dos municípios`;
  const pos = l[id] == null ? 'sem dado para este município' : `${txt} ${ROTULO_REF[estado.ref]} nesta categoria`;
  return `<div class="cats">${partes}</div><div class="pos">${pos}</div>`;
}
