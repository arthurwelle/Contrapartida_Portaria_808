// Tabela: todos os municípios, colunas do tema escolhido, ordenável e filtrável,
// com download em Excel (do tema ou de todos os indicadores, sempre só as linhas
// que passam no filtro).

import { D, fmt, ehNum, normalizar } from './dados.js';
import { estado, on, definir } from './estado.js';

const $ = (id) => document.getElementById(id);
const POR_PAGINA = 100;
let ordem = { col: 'indice_demanda', dir: -1 };
let pagina = 0;
let filtradas = [];

export function iniciarTabela() {
  $('tb-tema').innerHTML = D.temas.map((t) => `<option>${t.tema}</option>`).join('');
  estado.temaTabela = D.ind.get(estado.indicador).tema;
  $('tb-tema').value = estado.temaTabela;
  const ufs = [...new Set(D.linhas.map((l) => l.uf))].sort();
  $('tb-uf').innerHTML += ufs.map((u) => `<option>${u}</option>`).join('');
  $('tb-regiao').innerHTML += ['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'].map((r) => `<option>${r}</option>`).join('');
  $('tb-tipo').innerHTML += (D.ind.get('matriz_tipo')?.categorias ?? []).map((c) => `<option>${c}</option>`).join('');

  $('tb-tema').addEventListener('change', (e) => { estado.temaTabela = e.target.value; render(); });
  ['tb-texto', 'tb-uf', 'tb-regiao', 'tb-tipo', 'tb-pre'].forEach((i) =>
    $(i).addEventListener(i === 'tb-texto' ? 'input' : 'change', () => { pagina = 0; render(); }));
  $('tb-xlsx-tema').addEventListener('click', () => baixar(false));
  $('tb-xlsx-tudo').addEventListener('click', () => baixar(true));

  on('vista', (v) => { if (v === 'tabela') render(); });
  on('indicador', (id) => { estado.temaTabela = D.ind.get(id).tema; $('tb-tema').value = estado.temaTabela; if (estado.vista === 'tabela') render(); });
  on('municipio', () => { if (estado.vista === 'tabela') render(); });
}

function colunas() {
  const t = D.temas.find((x) => x.tema === estado.temaTabela) ?? D.temas[0];
  return t.indicadores;
}

function filtrar() {
  const txt = normalizar($('tb-texto').value);
  const uf = $('tb-uf').value, reg = $('tb-regiao').value, tipo = $('tb-tipo').value, pre = $('tb-pre').checked;
  return D.linhas.filter((l) => (!txt || l._busca.includes(txt)) && (!uf || l.uf === uf)
    && (!reg || l.regiao === reg) && (!tipo || l.matriz_tipo === tipo) && (!pre || l.preselecionado === 'Sim'));
}

function ordenar(linhas) {
  const { col, dir } = ordem;
  const num = col !== 'municipio' && col !== 'uf' && col !== 'regiao' && ehNum(col);
  return linhas.sort((a, b) => {
    const va = a[col], vb = b[col];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;            // sem dado sempre no fim
    if (vb == null) return -1;
    return dir * (num ? va - vb : String(va).localeCompare(String(vb), 'pt-BR'));
  });
}

function render() {
  const cols = colunas();
  if (!['municipio', 'uf', 'regiao', ...cols.map((c) => c.id)].includes(ordem.col)) ordem = { col: cols.find((c) => ehNum(c.id))?.id ?? 'municipio', dir: -1 };
  filtradas = ordenar(filtrar());
  const npag = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  pagina = Math.min(pagina, npag - 1);

  const seta = (id) => (ordem.col === id ? `<span class="ord">${ordem.dir > 0 ? ' ▲' : ' ▼'}</span>` : '');
  const th = (id, rot, txt) => `<th class="${txt ? 'txt' : ''}" data-col="${id}" title="Ordenar por ${rot}">${rot}${seta(id)}</th>`;
  $('tabela').querySelector('thead').innerHTML = '<tr>' + th('municipio', 'Município', 1) + th('uf', 'UF', 1)
    + th('regiao', 'Região', 1) + cols.map((c) => th(c.id, c.rotulo, !ehNum(c.id))).join('') + '</tr>';
  $('tabela').querySelectorAll('th').forEach((h) => h.addEventListener('click', () => {
    const c = h.dataset.col;
    ordem = { col: c, dir: ordem.col === c ? -ordem.dir : (['municipio', 'uf', 'regiao'].includes(c) || !ehNum(c) ? 1 : -1) };
    render();
  }));

  const fatia = filtradas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
  $('tabela').querySelector('tbody').innerHTML = fatia.map((l) =>
    `<tr${l.cod_ibge === estado.municipio ? ' class="sel"' : ''}>`
    + `<td class="txt"><a data-cod="${l.cod_ibge}" title="Ver no mapa">${l.municipio}</a></td>`
    + `<td class="txt">${l.uf}</td><td class="txt">${l.regiao}</td>`
    + cols.map((c) => `<td class="${ehNum(c.id) ? '' : 'txt'}">${fmt(c.id, l[c.id])}</td>`).join('') + '</tr>').join('');
  $('tabela').querySelectorAll('td a').forEach((a) => a.addEventListener('click', () => {
    definir('municipio', Number(a.dataset.cod));
    definir('vista', 'mapa');
  }));

  $('tb-info').textContent = `${filtradas.length.toLocaleString('pt-BR')} de ${D.linhas.length.toLocaleString('pt-BR')} municípios`;
  const pg = $('tb-paginas');
  pg.innerHTML = `<button ${pagina === 0 ? 'disabled' : ''} data-p="${pagina - 1}">‹ anterior</button>`
    + `<span>página ${pagina + 1} de ${npag}</span>`
    + `<button ${pagina >= npag - 1 ? 'disabled' : ''} data-p="${pagina + 1}">próxima ›</button>`;
  pg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    pagina = Number(b.dataset.p); render(); $('tb-rolagem').scrollTop = 0;
  }));
}

// Excel: valores crus (número como número, sem formato de texto), cabeçalho
// com o rótulo do indicador, e uma aba "Notas" com definição, unidade e fonte
// de cada coluna --- a planilha sai daqui sozinha e continua interpretável.
function baixar(tudo) {
  if (typeof XLSX === 'undefined') { alert('Biblioteca de Excel ainda carregando; tente de novo.'); return; }
  const cols = tudo ? D.temas.flatMap((t) => t.indicadores) : colunas();
  const linhas = filtradas.map((l) => {
    const o = { 'Código IBGE': l.cod_ibge, 'Município': l.municipio, UF: l.uf, 'Região': l.regiao };
    for (const c of cols) o[c.rotulo] = l[c.id] ?? null;
    return o;
  });
  const notas = cols.map((c) => ({ Coluna: c.rotulo, Tema: c.tema, Variável: c.id, Definição: c.definicao,
    Unidade: c.unidade, Fonte: c.fonte, Tratamento: c.transformacao }));
  const filtros = [['Gerado em', new Date().toLocaleString('pt-BR')], ['Dados de', D.meta.gerado_em],
    ['Filtro: nome', $('tb-texto').value || '—'], ['Filtro: UF', $('tb-uf').value || 'todas'],
    ['Filtro: região', $('tb-regiao').value || 'todas'], ['Filtro: tipo', $('tb-tipo').value || 'todos'],
    ['Só pré-selecionados', $('tb-pre').checked ? 'sim' : 'não'], ['Municípios', filtradas.length]];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(linhas);
  ws['!cols'] = Object.keys(linhas[0] ?? {}).map((k, i) => ({ wch: i === 1 ? 28 : Math.min(Math.max(k.length, 10), 30) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Municípios');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(notas), 'Notas');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filtros), 'Filtros');
  const nome = tudo ? 'todos' : normalizar(estado.temaTabela).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  XLSX.writeFile(wb, `fia_municipios_${nome}.xlsx`);
}
