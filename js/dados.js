// Carga dos dados e utilitários de formato, cor e distribuição.

export const D = {
  linhas: [],          // uma por município
  porCod: new Map(),   // cod_ibge -> linha
  meta: null,
  ind: new Map(),      // id -> metadados do indicador (com .tema)
  temas: [],           // [{tema, indicadores:[meta...]}]
  bbox: new Map(),     // cod_ibge -> [x1, y1, x2, y2]
};

export async function carregar() {
  const [linhas, meta, bbox] = await Promise.all([
    d3.csv('./data/municipios.csv', d3.autoType),
    d3.json('./data/meta.json'),
    d3.csv('./data/bbox_mun.csv', d3.autoType),
  ]);
  D.linhas = linhas;
  for (const l of linhas) {
    l._busca = normalizar(l.municipio);
    D.porCod.set(l.cod_ibge, l);
  }
  D.meta = meta;
  D.temas = meta.temas;
  for (const t of meta.temas) for (const i of t.indicadores) D.ind.set(i.id, { ...i, tema: t.tema });
  for (const b of bbox) D.bbox.set(b.cod, [b.x1, b.y1, b.x2, b.y2]);
}

export const ehNum = (id) => D.ind.get(id)?.fmt !== 'cat';

export function normalizar(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// ---------------------------------------------------------------- formatos
const nf = (d) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const F0 = nf(0), F1 = nf(1), F2 = nf(2);

export function fmt(id, v) {
  if (v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '—';
  const f = D.ind.get(id)?.fmt;
  switch (f) {
    case 'cat': return String(v);
    case 'idx': return F1.format(v);
    case 'pct': return F1.format(v) + '%';
    case 'int': return F0.format(v);
    case 'dec': return Math.abs(v) >= 100 ? F0.format(v) : F2.format(v);
    case 'km': return F0.format(v) + ' km';
    case 'h': {
      if (v < 1) return F0.format(v * 60) + ' min';
      if (v >= 48) return F0.format(v) + ' h (' + F1.format(v / 24) + ' dias)';
      return F1.format(v) + ' h';
    }
    case 'brl': {
      const a = Math.abs(v);
      if (a >= 1e9) return 'R$ ' + F1.format(v / 1e9) + ' bi';
      if (a >= 1e6) return 'R$ ' + F1.format(v / 1e6) + ' mi';
      return 'R$ ' + F0.format(v);
    }
    default: return typeof v === 'number' ? F2.format(v) : String(v);
  }
}

// Formato curto para eixos e legendas.
export function fmtCurto(id, v) {
  const f = D.ind.get(id)?.fmt;
  if (v == null) return '—';
  if (f === 'pct') return F0.format(v) + '%';
  if (f === 'brl' || Math.abs(v) >= 1e4) {
    const a = Math.abs(v);
    const pre = f === 'brl' ? 'R$ ' : '';
    if (a >= 1e9) return pre + F1.format(v / 1e9) + ' bi';
    if (a >= 1e6) return pre + F1.format(v / 1e6) + ' mi';
    if (a >= 1e4) return pre + F0.format(v / 1e3) + ' mil';
    return pre + F0.format(v);
  }
  if (f === 'h') return v < 1 ? F0.format(v * 60) + ' min' : F1.format(v) + ' h';
  if (f === 'km') return F0.format(v) + ' km';
  return Math.abs(v) >= 100 ? F0.format(v) : (Number.isInteger(v) ? F0.format(v) : F1.format(v));
}

// ---------------------------------------------------------------- cores
// Paleta categórica validada (dataviz, modo claro): ordem fixa, nunca ciclada.
export const CATEG = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#8b6fd1', '#9c6b3c'];
export const SEM_DADO = 'var(--sem-dado)';
export const COR_SEM_DADO = '#d9d9d5';
// Rampa sequencial de um matiz (azul), clara -> escura.
export const RAMPA = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
const COR_TIPO = { A: '#257de0', B: '#f47230', C: '#00b894', D: '#f2a600' };
const ORDINAIS = new Set(['porte', 'tip_nivel', 'capag', 'regic_hierarquia']);
const INVERTER = new Set(['capag', 'regic_hierarquia', 'rank_demanda', 'rank_capacidade']); // primeira categoria (ou menor valor) = topo

// Escala de cor de um indicador: { tipo, cor(v), classes:[{rotulo, cor, n}] }.
const cacheEscala = new Map();
export function escala(id) {
  if (cacheEscala.has(id)) return cacheEscala.get(id);
  const m = D.ind.get(id);
  let e;
  if (m.fmt === 'cat') {
    const cats = m.categorias ?? [];
    let cores;
    if (id === 'matriz_tipo') cores = cats.map((c) => COR_TIPO[c[0]] ?? COR_SEM_DADO);
    else if (cats.length === 2 && cats.includes('Sim')) cores = cats.map((c) => (c === 'Sim' ? CATEG[0] : '#b9b9b3'));
    else if (ORDINAIS.has(id)) {
      const r = d3.quantize(d3.interpolateRgbBasis(RAMPA.slice(1)), Math.max(cats.length, 2));
      cores = INVERTER.has(id) ? r.reverse() : r;
    } else cores = cats.map((_, i) => CATEG[i] ?? '#9a9a94');
    const mapa = new Map(cats.map((c, i) => [c, cores[i]]));
    const cont = d3.rollup(D.linhas, (v) => v.length, (l) => l[id]);
    e = {
      tipo: 'cat',
      cor: (v) => mapa.get(v) ?? COR_SEM_DADO,
      classes: cats.map((c, i) => ({ rotulo: c, cor: cores[i], n: cont.get(c) ?? 0, valor: c })),
    };
  } else {
    const vals = D.linhas.map((l) => l[id]).filter((v) => v != null && Number.isFinite(v)).sort(d3.ascending);
    // Quantis em 7 classes; cortes repetidos (muitos zeros) são fundidos.
    let cortes = [...new Set(d3.range(1, 7).map((k) => d3.quantileSorted(vals, k / 7)))];
    if (cortes.length && cortes[0] <= vals[0]) cortes = cortes.filter((c) => c > vals[0]);
    const n = cortes.length + 1;
    let cores = n >= 7 ? RAMPA : d3.quantize(d3.interpolateRgbBasis(RAMPA), Math.max(n, 2)).slice(0, n);
    if (INVERTER.has(id)) cores = [...cores].reverse();
    const s = d3.scaleThreshold().domain(cortes).range(cores);
    const lim = [vals[0], ...cortes, vals[vals.length - 1]];
    const classes = cores.map((c, i) => ({
      rotulo: `${fmtCurto(id, lim[i])} – ${fmtCurto(id, lim[i + 1])}`, cor: c,
      n: vals.filter((v) => (i === 0 || v >= lim[i]) && (i === n - 1 || v < lim[i + 1])).length,
    }));
    e = { tipo: 'num', cor: (v) => (v == null ? COR_SEM_DADO : s(v)), classes };
  }
  cacheEscala.set(id, e);
  return e;
}

// ---------------------------------------------------------------- distribuição
// Valores ordenados de um indicador num grupo de referência (Brasil, UF, porte).
const cacheDist = new Map();
export function distribuicao(id, ref, linha) {
  const chave = ref === 'br' ? 'br' : ref === 'uf' ? 'uf:' + linha.uf : 'porte:' + linha.porte;
  const k = id + '|' + chave;
  if (cacheDist.has(k)) return cacheDist.get(k);
  const grupo = ref === 'br' ? D.linhas
    : D.linhas.filter((l) => (ref === 'uf' ? l.uf === linha.uf : l.porte === linha.porte));
  const vals = grupo.map((l) => l[id]).filter((v) => v != null && (typeof v !== 'number' || Number.isFinite(v)));
  if (ehNum(id)) vals.sort(d3.ascending);
  const r = { vals, n: grupo.length };
  cacheDist.set(k, r);
  return r;
}

// Posição percentual: parcela dos municípios com valor menor (empates contam meio).
export function percentil(valsOrdenados, v) {
  const lo = d3.bisectLeft(valsOrdenados, v), hi = d3.bisectRight(valsOrdenados, v);
  return (100 * (lo + (hi - lo) / 2)) / valsOrdenados.length;
}

export const ROTULO_REF = { br: 'do Brasil', uf: 'da UF', porte: 'do mesmo porte' };
