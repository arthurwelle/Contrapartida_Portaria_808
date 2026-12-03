// Mapa coroplético: MapLibre + PMTiles (malha municipal 2022 do geobr, a mesma
// do site dos Censos). Sem basemap: o contorno das UFs basta para se orientar,
// e o site não depende de serviço externo.

import { D, escala, fmt } from './dados.js';
import { estado, on, definir } from './estado.js';

let map = null;
let pronto = false;
const BRASIL = [[-74.5, -34.5], [-33.5, 6]];

const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

export function iniciarMapa() {
  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile.bind(protocol));

  map = new maplibregl.Map({
    container: 'mapa',
    bounds: BRASIL,
    fitBoundsOptions: { padding: 20 },
    // A malha começa no z2 (gerado juntando os tiles do z3): em tela estreita ou
    // baixa o Brasil inteiro só cabe abaixo do z3, e com piso no z3 o zoom-out
    // parava com o país cortado.
    minZoom: 2, maxZoom: 11,
    attributionControl: { compact: true, customAttribution: 'Malha: IBGE via geobr' },
    style: {
      version: 8,
      sources: {
        mun: { type: 'vector', url: 'pmtiles://./geo/municipios.pmtiles' },
        ufs: { type: 'vector', url: 'pmtiles://./geo/ufs.pmtiles' },
      },
      layers: [
        { id: 'fundo', type: 'background', paint: { 'background-color': cssVar('--mapa-fundo') } },
        { id: 'mun-fill', type: 'fill', source: 'mun', 'source-layer': 'mun',
          paint: { 'fill-color': '#d9d9d5', 'fill-opacity': 1 } },
        // Contorno do município no tom do próprio preenchimento só a partir do z6:
        // no Brasil inteiro, linha de divisa vira grade cinza e engole a cor.
        { id: 'mun-linha', type: 'line', source: 'mun', 'source-layer': 'mun',
          paint: { 'line-color': 'rgba(0,0,0,0.25)',
                   'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0, 6, 0.2, 9, 0.6] } },
        { id: 'uf-linha', type: 'line', source: 'ufs', 'source-layer': 'ufs',
          paint: { 'line-color': cssVar('--uf-linha'), 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 8, 2] } },
        // Destaque fixado no painel: contorno nos municípios da barra clicada.
        { id: 'mun-dest', type: 'line', source: 'mun', 'source-layer': 'mun',
          filter: ['==', ['to-number', ['get', 'code_muni']], -1],
          paint: { 'line-color': cssVar('--selecao'),
                   'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.9, 7, 1.6] } },
        { id: 'mun-hover', type: 'line', source: 'mun', 'source-layer': 'mun',
          filter: ['==', ['to-number', ['get', 'code_muni']], -1],
          paint: { 'line-color': cssVar('--selecao'), 'line-width': 1.2 } },
        { id: 'mun-sel', type: 'line', source: 'mun', 'source-layer': 'mun',
          filter: ['==', ['to-number', ['get', 'code_muni']], -1],
          paint: { 'line-color': cssVar('--selecao'), 'line-width': 2.8 } },
      ],
    },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new ControleBrasil(), 'top-right');

  map.on('load', () => {
    pronto = true;
    document.getElementById('mapa-carregando').hidden = true;
    pintar();
    marcarSelecao(estado.municipio, false);
  });

  const dica = document.getElementById('dica');
  let hoverCod = null;
  map.on('mousemove', 'mun-fill', (e) => {
    const f = e.features?.[0];
    if (!f) return;
    const cod = Number(f.properties.code_muni);
    const l = D.porCod.get(cod);
    if (cod !== hoverCod) {
      hoverCod = cod;
      map.setFilter('mun-hover', ['==', ['to-number', ['get', 'code_muni']], cod]);
    }
    map.getCanvas().style.cursor = 'pointer';
    const ind = D.ind.get(estado.indicador);
    dica.innerHTML = `<b>${l ? l.municipio + ' (' + l.uf + ')' : f.properties.name_muni}</b>`
      + `${ind.rotulo}: <span class="v">${l ? fmt(estado.indicador, l[estado.indicador]) : '—'}</span>`;
    dica.hidden = false;
    const r = map.getContainer().getBoundingClientRect();
    const x = e.point.x + 14, y = e.point.y + 14;
    dica.style.left = Math.min(x, r.width - dica.offsetWidth - 8) + 'px';
    dica.style.top = Math.min(y, r.height - dica.offsetHeight - 8) + 'px';
  });
  map.on('mouseleave', 'mun-fill', () => {
    hoverCod = null; dica.hidden = true; map.getCanvas().style.cursor = '';
    map.setFilter('mun-hover', ['==', ['to-number', ['get', 'code_muni']], -1]);
  });
  map.on('click', 'mun-fill', (e) => {
    const cod = Number(e.features?.[0]?.properties.code_muni);
    if (D.porCod.has(cod)) definir('municipio', cod);
  });

  on('indicador', pintar);
  // Só o destaque FIXO vai ao mapa: trocar o filtro de 5 mil feições custa
  // dezenas de ms, aceitável num clique, pesado a cada movimento do mouse.
  let ultimoFixo = null;
  const chip = document.getElementById('mapa-chip');
  chip.querySelector('button').addEventListener('click', () => definir('destaque', null));
  on('destaque', (d) => {
    if (!pronto) return;
    const fixo = d?.fixo ? d.chave : null;
    if (fixo === ultimoFixo) return;
    ultimoFixo = fixo;
    const codigos = fixo ? D.linhas.filter(d.teste).map((l) => l.cod_ibge) : [];
    chip.hidden = !fixo;
    if (fixo) {
      const txt = `Contorno: ${d.rotulo} — ${codigos.length.toLocaleString('pt-BR')} município${codigos.length === 1 ? '' : 's'}`;
      chip.querySelector('span').textContent = txt;
      chip.title = txt;
    }
    map.setFilter('mun-dest', codigos.length
      ? ['in', ['to-number', ['get', 'code_muni']], ['literal', codigos]]
      : ['==', ['to-number', ['get', 'code_muni']], -1]);
  });
  on('municipio', (cod) => marcarSelecao(cod, true));
  on('vista', (v) => { if (v === 'mapa') setTimeout(() => map.resize(), 0); });
  on('tema-visual', () => {
    if (!pronto) return;
    map.setPaintProperty('fundo', 'background-color', cssVar('--mapa-fundo'));
    map.setPaintProperty('uf-linha', 'line-color', cssVar('--uf-linha'));
    map.setPaintProperty('mun-sel', 'line-color', cssVar('--selecao'));
    map.setPaintProperty('mun-hover', 'line-color', cssVar('--selecao'));
    map.setPaintProperty('mun-dest', 'line-color', cssVar('--selecao'));
  });
  on('layout', () => setTimeout(() => map?.resize(), 200));
}

// 'match' sobre o código: lookup interno do MapLibre, uma expressão por troca
// de indicador. 'to-number' porque a malha grava o código como número ou texto
// conforme a versão do geobr, e o 'match' compara por tipo.
function pintar() {
  const id = estado.indicador;
  const e = escala(id);
  const m = D.ind.get(id);
  document.getElementById('mapa-titulo').innerHTML =
    `<h2>${m.rotulo}</h2><p>${m.tema} · ${m.unidade ?? ''}</p>`;
  desenharLegenda(id, e);
  if (!pronto) return;
  const expr = ['match', ['to-number', ['get', 'code_muni']]];
  for (const l of D.linhas) expr.push(l.cod_ibge, e.cor(l[id]));
  expr.push('#d9d9d5');
  map.setPaintProperty('mun-fill', 'fill-color', expr);
}

function desenharLegenda(id, e) {
  const el = document.getElementById('legenda');
  const sem = D.linhas.filter((l) => l[id] == null).length;
  el.innerHTML = `<div class="titulo">${e.tipo === 'cat' ? 'Categorias' : 'Faixas por quantil'}</div>`
    + e.classes.map((c) => `<div class="linha"><span class="cx" style="background:${c.cor}"></span>`
      + `<span>${c.rotulo}</span><span class="n">${c.n.toLocaleString('pt-BR')}</span></div>`).join('')
    + (sem ? `<div class="linha"><span class="cx" style="background:#d9d9d5"></span><span>sem dado</span>`
      + `<span class="n">${sem.toLocaleString('pt-BR')}</span></div>` : '');
}

function marcarSelecao(cod, voar) {
  if (!pronto) return;
  map.setFilter('mun-sel', ['==', ['to-number', ['get', 'code_muni']], cod ?? -1]);
  if (cod && voar && estado.vista === 'mapa') {
    const b = D.bbox.get(cod);
    // z7 no máximo: o município aparece com os vizinhos em volta, que é o que
    // dá sentido à cor dele.
    if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 160, maxZoom: 7, duration: 700 });
  }
}

export function voarPara(cod) { marcarSelecao(cod, true); }

// Botão "Brasil inteiro": volta ao enquadramento inicial depois de um zoom.
class ControleBrasil {
  onAdd(m) {
    this.el = document.createElement('div');
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.el.innerHTML = '<button type="button" class="ctrl-brasil" title="Ver o Brasil inteiro" aria-label="Ver o Brasil inteiro">'
      + '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">'
      + '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/></svg></button>';
    this.el.querySelector('button').addEventListener('click', () => m.fitBounds(BRASIL, { padding: 20, duration: 600 }));
    return this.el;
  }
  onRemove() { this.el.remove(); }
}
