// Caixa de apresentação: o problema, o caminho até a dispersão e como lê-la.
// Números calculados dos próprios dados, para não envelhecerem com a base.

import { D, escala } from './dados.js';
import { definir } from './estado.js';

const CHAVE = 'fia-intro-oculta';
const $ = (id) => document.getElementById(id);

export function iniciarIntro() {
  const dlg = $('intro');
  $('intro-texto').innerHTML = texto();
  const fechar = () => {
    try { $('intro-nao').checked ? localStorage.setItem(CHAVE, '1') : localStorage.removeItem(CHAVE); } catch {}
    dlg.close();
  };
  $('intro-x').addEventListener('click', fechar);
  $('intro-ok').addEventListener('click', () => { fechar(); definir('vista', 'dispersao'); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });           // Esc
  dlg.addEventListener('click', (e) => { if (e.target === dlg) fechar(); });          // clique fora
  $('btn-intro').addEventListener('click', () => {
    try { $('intro-nao').checked = localStorage.getItem(CHAVE) === '1'; } catch {}
    dlg.showModal();
  });

  // Abre na entrada, salvo se a pessoa pediu para não ver de novo ou chegou por
  // um link com município (quem compartilhou já sabe do que se trata).
  let oculta = false;
  try { oculta = localStorage.getItem(CHAVE) === '1'; } catch {}
  if (!oculta && !/[#&]m=/.test(location.hash)) dlg.showModal();
}

function texto() {
  const L = D.linhas;
  const n = L.length.toLocaleString('pt-BR');
  const et = escala('matriz_tipo');
  const tipo = (letra) => et.classes.find((c) => c.rotulo.startsWith(letra));
  const contrap = d3.rollup(L, (v) => d3.sum(v, (l) => l.gar808_contrapartida ?? 0), (l) => l.matriz_tipo?.[0]);
  const total = d3.sum([...contrap.values()]);
  const pA = total ? Math.round((100 * (contrap.get('A') ?? 0)) / total) : null;
  const B = L.filter((l) => l.matriz_tipo?.[0] === 'B');
  const esgB = Math.round(d3.median(B, (l) => l.censo_pct_esgoto_adequado));
  const tecB = Math.round(d3.median(B, (l) => l.nucleo_tecnico));
  // "A pior entre os tipos" só se for verdade nos dados atuais.
  const esgPorTipo = d3.rollup(L.filter((l) => l.matriz_tipo), (v) => d3.median(v, (l) => l.censo_pct_esgoto_adequado), (l) => l.matriz_tipo[0]);
  const piorB = d3.least([...esgPorTipo], (d) => d[1])?.[0] === 'B';
  const caixa = (letra, txt) => {
    const c = tipo(letra);
    return `<div class="q" style="border-color:${c.cor}"><b>${c.rotulo}</b><span>${c.n.toLocaleString('pt-BR')} municípios</span><small>${txt}</small></div>`;
  };

  return `
  <p><b>O problema.</b> A Portaria MF nº 808/2023 obriga as instituições financeiras que
     operam garantias da União a aplicar 0,5% do valor garantido em capacitação, estruturação
     de projetos, inovação e consórcios de entes subnacionais. A contrapartida nasce onde há
     crédito${pA != null ? ` — ${pA}% dela vem de municípios que já têm alta capacidade` : ''}.
     A questão é para onde direcioná-la.</p>

  <p><b>O caminho até o gráfico.</b> Dois índices de 0 a 100 para os ${n} municípios, só com dado público:</p>
  <ul>
    <li><b>Demanda potencial</b> (eixo vertical): parcerias já feitas ou em licitação, busca de
        crédito desde a Portaria, escala, déficit de saneamento e proximidade de quem já faz PPP.</li>
    <li><b>Capacidade de absorção</b> (eixo horizontal): situação fiscal, núcleo técnico, perfil
        do quadro e governança — o que é preciso para estruturar e fiscalizar um contrato longo.</li>
  </ul>
  <p>Cada variável vira posição relativa entre os municípios; as dimensões são médias simples. As
     medianas dos dois índices cortam o plano em quatro tipos:</p>
  <div class="quadro">
    ${caixa('B', 'Tem demanda, falta capacidade: alvo de assistência técnica.')}
    ${caixa('A', 'Pronto para estruturar: apoio pontual.')}
    ${caixa('D', 'Falta escala e quadro: consórcio e apoio externo.')}
    ${caixa('C', 'Sabe fazer, falta projeto: prospecção.')}
  </div>

  <p><b>Como ler.</b> Cada ponto é um município. Clique num ponto (ou busque pelo nome) para ver
     todos os indicadores dele e onde ele está na distribuição do país. Troque os eixos pelos
     seletores ou pela barra lateral; o mapa e a tabela mostram os mesmos dados.</p>

  <p><b>A sugestão: priorizar o tipo B.</b> Os ${tipo('B').n.toLocaleString('pt-BR')} municípios com
     demanda e sem capacidade têm o problema que a parceria resolve (mediana de ${esgB}% dos domicílios
     com esgoto adequado${piorB ? ', a pior entre os tipos' : ''}) e já se movimentam, mas contam com mediana de ${tecB}
     técnicos no núcleo de parceria — falta exatamente o que a contrapartida oferece. Mirar o B atende
     também a diversificação por porte e região exigida pela Portaria. O tipo D entra por consórcio e
     estruturação externa; o A, que gera quase toda a contrapartida, já tem capacidade.</p>`;
}
