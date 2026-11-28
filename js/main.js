// Ponto de entrada: carrega dados, monta lateral, busca e abas, e liga as vistas.

import { D, carregar, normalizar } from './dados.js';
import { estado, on, emit, definir, lerHash } from './estado.js';
import { iniciarMapa } from './mapa.js';
import { iniciarPainel } from './painel.js';
import { iniciarDispersao } from './dispersao.js';
import { iniciarTabela } from './tabela.js';
import { iniciarSobre } from './sobre.js';
import { iniciarIntro } from './intro.js';

const $ = (id) => document.getElementById(id);

async function iniciar() {
  try {
    await carregar();
  } catch (e) {
    $('mapa-carregando').textContent = 'Não foi possível carregar os dados. Abra a página por um servidor (não direto do arquivo).';
    console.error(e);
    return;
  }
  lerHash({ indicador: (id) => D.ind.has(id), municipio: (c) => D.porCod.has(c) });

  montarLateral();
  montarBusca();
  montarAbas();
  montarRecolher();
  montarTema();

  iniciarMapa();
  iniciarPainel();
  iniciarDispersao();
  iniciarTabela();
  iniciarSobre();

  // mostrarVista escuta 'vista' e não o reemite (reemitir era recursão infinita);
  // na abertura, um emit único avisa as vistas da vista inicial.
  on('vista', mostrarVista);
  mostrarVista(estado.vista);
  emit('vista', estado.vista);
  iniciarIntro();
}

// ---------------------------------------------------------------- lateral
function montarLateral() {
  const cont = $('temas');
  cont.innerHTML = D.temas.map((t, k) => `
    <div class="tema${k === 0 || t.tema === D.ind.get(estado.indicador).tema ? ' aberto' : ''}" data-tema="${t.tema}">
      <button type="button" aria-expanded="${k === 0}"><span>${t.tema} <span class="n">${t.indicadores.length}</span></span><span class="seta">›</span></button>
      <ul>${t.indicadores.map((m) => `<li data-id="${m.id}" title="${m.rotulo}"><span>${m.rotulo}</span>`
        + `${m.fmt === 'cat' ? '<span class="tag">cat.</span>' : ''}<span class="i" data-ficha="${m.id}" aria-label="Sobre o indicador">ⓘ</span></li>`).join('')}</ul>
    </div>`).join('');
  cont.querySelectorAll('.tema > button').forEach((b) => b.addEventListener('click', () => {
    const t = b.parentElement;
    t.classList.toggle('aberto');
    b.setAttribute('aria-expanded', t.classList.contains('aberto'));
  }));
  cont.querySelectorAll('li').forEach((li) => li.addEventListener('click', (ev) => {
    if (ev.target.classList.contains('i')) return;
    const id = li.dataset.id;
    // Na dispersão, a lateral escolhe o eixo marcado (só indicadores numéricos).
    if (estado.vista === 'dispersao') {
      if (D.ind.get(id).fmt === 'cat') definir('scCor', id);
      else definir(estado.eixoAlvo === 'x' ? 'scX' : 'scY', id);
    }
    definir('indicador', id);
  }));
  const marcar = () => cont.querySelectorAll('li').forEach((li) => li.classList.toggle('ativo', li.dataset.id === estado.indicador));
  marcar();
  on('indicador', marcar);

  // Filtro: mostra só os indicadores que casam e abre os temas que sobram.
  $('ind-filtro').addEventListener('input', (e) => {
    const q = normalizar(e.target.value);
    cont.querySelectorAll('.tema').forEach((t) => {
      let n = 0;
      t.querySelectorAll('li').forEach((li) => {
        const m = D.ind.get(li.dataset.id);
        const ok = !q || normalizar(m.rotulo + ' ' + (m.definicao ?? '') + ' ' + t.dataset.tema).includes(q);
        li.hidden = !ok; if (ok) n++;
      });
      t.hidden = n === 0;
      if (q) t.classList.toggle('aberto', n > 0);
    });
  });

  // Eixo-alvo na dispersão.
  document.querySelectorAll('#eixo-alvo button').forEach((b) => b.addEventListener('click', () => {
    estado.eixoAlvo = b.dataset.eixo;
    document.querySelectorAll('#eixo-alvo button').forEach((x) => x.classList.toggle('ativo', x === b));
  }));

  // Ficha do indicador no hover do ⓘ.
  const ficha = $('ficha');
  cont.addEventListener('mouseover', (ev) => {
    const alvo = ev.target.closest('[data-ficha]');
    if (!alvo) return;
    const m = D.ind.get(alvo.dataset.ficha);
    ficha.innerHTML = `<b>${m.rotulo}</b><p>${m.definicao ?? ''}</p><p><i>Unidade:</i> ${m.unidade ?? '—'}</p>`
      + `<p><i>Fonte:</i> ${m.fonte ?? '—'}</p>`
      + (m.transformacao && !m.transformacao.startsWith('Nenhuma') ? `<p><i>Tratamento:</i> ${m.transformacao}</p>` : '');
    ficha.hidden = false;
    const r = alvo.getBoundingClientRect();
    ficha.style.left = r.right + 10 + 'px';
    ficha.style.top = Math.min(r.top - 8, window.innerHeight - ficha.offsetHeight - 10) + 'px';
  });
  cont.addEventListener('mouseout', (ev) => { if (ev.target.closest('[data-ficha]')) ficha.hidden = true; });
}

// ---------------------------------------------------------------- busca
function montarBusca() {
  const inp = $('busca-input'), lista = $('busca-lista'), caixa = $('busca');
  let itens = [], foco = -1;
  const fechar = () => { lista.hidden = true; caixa.setAttribute('aria-expanded', 'false'); foco = -1; };
  const escolher = (l) => { inp.value = `${l.municipio} (${l.uf})`; fechar(); definir('municipio', l.cod_ibge); inp.blur(); };
  const desenhar = () => {
    lista.innerHTML = itens.map((l, i) => `<li role="option" aria-selected="${i === foco}" data-i="${i}">`
      + `${l.municipio}<span>${l.uf} · ${l.populacao?.toLocaleString('pt-BR') ?? ''} hab.</span></li>`).join('')
      || '<li aria-disabled="true">nenhum município encontrado</li>';
    lista.hidden = false; caixa.setAttribute('aria-expanded', 'true');
  };
  inp.addEventListener('input', () => {
    const q = normalizar(inp.value).replace(/\s*\([a-z]{2}\)$/, '');
    if (q.length < 2) { fechar(); return; }
    // Começa com o termo vem antes de contém; empate pelo maior município.
    const comeca = [], contem = [];
    for (const l of D.linhas) {
      if (l._busca.startsWith(q)) comeca.push(l); else if (l._busca.includes(q)) contem.push(l);
    }
    const pop = (a, b) => (b.populacao ?? 0) - (a.populacao ?? 0);
    itens = [...comeca.sort(pop), ...contem.sort(pop)].slice(0, 12);
    foco = itens.length ? 0 : -1;
    desenhar();
  });
  inp.addEventListener('keydown', (e) => {
    if (lista.hidden) return;
    if (e.key === 'ArrowDown') { foco = Math.min(foco + 1, itens.length - 1); desenhar(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { foco = Math.max(foco - 1, 0); desenhar(); e.preventDefault(); }
    else if (e.key === 'Enter' && itens[foco]) { escolher(itens[foco]); e.preventDefault(); }
    else if (e.key === 'Escape') fechar();
  });
  lista.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); escolher(itens[Number(li.dataset.i)]); }
  });
  inp.addEventListener('blur', () => setTimeout(fechar, 120));
  on('municipio', (cod) => { const l = D.porCod.get(cod); if (!l) inp.value = ''; });
}

// ---------------------------------------------------------------- abas
function montarAbas() {
  document.querySelectorAll('#abas button').forEach((b) => b.addEventListener('click', () => definir('vista', b.dataset.aba)));
}

function mostrarVista(v) {
  document.querySelectorAll('#abas button').forEach((b) => b.setAttribute('aria-selected', b.dataset.aba === v));
  document.querySelectorAll('.vista').forEach((s) => { s.hidden = s.dataset.vista !== v; });
  $('eixo-alvo').hidden = v !== 'dispersao';
  // Painel do município não se aplica à tabela e ao texto.
  const semPainel = v === 'tabela' || v === 'sobre';
  $('painel').style.display = semPainel ? 'none' : '';
  $('pn-toggle').style.display = semPainel ? 'none' : '';
  emit('layout');
}

// ---------------------------------------------------------------- recolher
function montarRecolher() {
  const corpo = $('corpo');
  const liga = (botao, classe, setaAberta, setaFechada, rot) => {
    const b = $(botao);
    b.addEventListener('click', () => {
      const fechado = corpo.classList.toggle(classe);
      b.textContent = fechado ? setaFechada : setaAberta;
      b.setAttribute('aria-expanded', !fechado);
      b.title = (fechado ? 'Abrir ' : 'Recolher ') + rot;
      emit('layout');
    });
  };
  liga('lat-toggle', 'sem-lateral', '‹', '›', 'painel de indicadores');
  liga('pn-toggle', 'sem-painel', '›', '‹', 'painel do município');
  // Em tela pequena, começa com os dois recolhidos.
  if (window.matchMedia('(max-width: 900px)').matches) {
    $('lat-toggle').click(); $('pn-toggle').click();
  }
  // Selecionar um município abre o painel, se estiver fechado.
  on('municipio', (cod) => { if (cod && corpo.classList.contains('sem-painel')) $('pn-toggle').click(); });
}

// ---------------------------------------------------------------- tema
function montarTema() {
  $('btn-tema').addEventListener('click', () => {
    const escuro = getComputedStyle(document.documentElement).getPropertyValue('color-scheme').trim() === 'dark';
    const novo = escuro ? 'light' : 'dark';
    document.documentElement.dataset.theme = novo;
    try { localStorage.setItem('fia-tema', novo); } catch {}
    emit('tema-visual');
  });
}

window.addEventListener('DOMContentLoaded', iniciar);
