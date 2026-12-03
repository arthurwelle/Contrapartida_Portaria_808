// Aba Sobre: o método contado em ordem didática — a pergunta, a receita dos
// índices, o que cada passo faz com a escala, as dimensões, o corte na mediana,
// os tipos e onde estão —, depois uso, limites, fontes e dicionário.
// Números calculados dos próprios dados do site; figuras em img/ vêm de IMG/
// (script 8) via 10_FIA_Explorador.Rmd, as mesmas da apresentação do método.

import { D, escala } from './dados.js';
import { definir } from './estado.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n0 = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
const n1 = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n2 = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DIM_DEM = ['dem_revelada', 'dem_credito', 'dem_escala', 'dem_infra', 'dem_centralidade'];
const DIM_CAP = ['cap_fiscal', 'cap_tecnica', 'cap_quadro', 'cap_governanca'];

// Posição percentil como no script 6: empates recebem a menor posição (dplyr::percent_rank).
function percentRank(vals) {
  const ok = vals.filter((v) => v != null && Number.isFinite(v)).sort((a, b) => a - b);
  const n = ok.length;
  return (v) => (v == null || !Number.isFinite(v) ? null : 100 * d3.bisectLeft(ok, v) / (n - 1));
}
const media = (l, ids, min) => {
  const v = ids.map((i) => l[i]).filter((x) => x != null && Number.isFinite(x));
  return v.length >= min ? d3.mean(v) : null;
};
function spearman(a, b) {
  const p = a.map((x, i) => [x, b[i]]).filter(([x, y]) => x != null && y != null);
  const rk = (v) => { const pr = percentRank(v); return v.map(pr); };
  return pearson(rk(p.map((q) => q[0])), rk(p.map((q) => q[1])));
}
function pearson(x, y) {
  const mx = d3.mean(x), my = d3.mean(y);
  let sxy = 0, sx = 0, sy = 0;
  x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sx += (v - mx) ** 2; sy += (y[i] - my) ** 2; });
  return sxy / Math.sqrt(sx * sy);
}

export function iniciarSobre() {
  const L = D.linhas;
  const et = escala('matriz_tipo');
  const nTipo = Object.fromEntries(et.classes.map((c) => [c.rotulo[0], c.n]));
  const comTipo = L.filter((l) => l.matriz_tipo);
  const corteD = d3.median(comTipo, (l) => l.indice_demanda);
  const corteC = d3.median(comTipo, (l) => l.indice_capacidade);
  const rho = spearman(comTipo.map((l) => l.indice_demanda), comTipo.map((l) => l.indice_capacidade));
  const prPop = percentRank(L.map((l) => l.populacao));
  const ita = L.find((l) => l.municipio === 'Itacoatiara' && l.uf === 'AM');
  const nInd = D.temas.reduce((s, t) => s + t.indicadores.length, 0);

  const desc = {
    A: 'Demanda e capacidade acima da mediana. Carteira de curto prazo: apoio pontual em modelagem e acesso a garantia.',
    B: 'Demanda alta, capacidade baixa. Público principal de assistência técnica e capacitação em gestão contratual.',
    C: 'Capacidade alta, demanda baixa. Sabe fazer, ainda não tem projeto: prospecção e liderança de consórcios.',
    D: 'Demanda e capacidade abaixo da mediana. Entrada por consórcio ou bloco regional, com estruturação externa.',
  };
  const tipos = et.classes.map((c) => `<div class="tipo" style="border-color:${c.cor}"><b>${esc(c.rotulo)}</b>`
    + ` · ${c.n.toLocaleString('pt-BR')} municípios<br><span class="nota">${desc[c.rotulo[0]] ?? ''}</span></div>`).join('');
  const fontes = (D.meta.fontes ?? []).map((f) => `<tr><td><b>${esc(f.nome)}</b><br><span class="nota">${esc(f.instituicao)}</span></td>`
    + `<td>${esc(f.recorte_usado)}</td><td>${esc(f.ultima_extracao)}</td>`
    + `<td>${f.url_documentacao ? `<a href="${esc(f.url_documentacao)}" target="_blank" rel="noopener">documentação</a>` : ''}</td></tr>`).join('');

  const fig = (arq, alt, leg) => `<figure class="sb-fig"><img src="./img/${arq}.png" alt="${esc(alt)}" loading="lazy">`
    + (leg ? `<figcaption>${leg}</figcaption>` : '') + '</figure>';
  const tabDim = (linhas) => `<table class="sb-dim"><thead><tr><th>Dimensão</th><th>A pergunta</th><th>Variáveis</th><th>Fontes</th></tr></thead><tbody>`
    + linhas.map(([d, p, v, f]) => `<tr><td><b>${d}</b></td><td>${p}</td><td>${v}</td><td class="nota">${f}</td></tr>`).join('')
    + '</tbody></table>';

  const secoes = [
    ['sb-pergunta', 'A pergunta'], ['sb-receita', 'A receita'], ['sb-escala', 'A escala em cada passo'],
    ['sb-dimensoes', 'As dimensões'], ['sb-mediana', 'O corte na mediana'], ['sb-tipos', 'Os quatro tipos'],
    ['sb-onde', 'Onde estão'], ['sb-uso', 'Como usar'], ['sb-limites', 'Limites'], ['sb-fontes', 'Fontes e dados'],
  ];

  document.getElementById('sobre').innerHTML = `
    <h2>Sobre o explorador</h2>
    <p>Este explorador acompanha os relatórios do projeto FIA sobre a contrapartida de 0,5% da
       Portaria Normativa MF nº 808/2023 — a parcela dos recursos de operações com garantia da União
       que as instituições financeiras aplicam no ecossistema de parcerias e na gestão pública
       subnacional. Reúne ${nInd} indicadores em ${D.temas.length} temas para os
       ${D.meta.n_municipios.toLocaleString('pt-BR')} municípios, com dados gerados em ${esc(D.meta.gerado_em)}.</p>
    <nav class="sb-indice" aria-label="Nesta página">${secoes.map(([id, t], i) =>
      `<button type="button" data-alvo="${id}"><span>${i + 1}</span>${t}</button>`).join('')}</nav>

    <h3 id="sb-pergunta"><span class="sb-n">1</span>A pergunta: onde aplicar a contrapartida?</h3>
    <p>A Portaria pede que o recurso fortaleça parcerias (concessões e PPPs) nos municípios. Para
       escolher onde, a pergunta se divide em duas, e cada uma vira um índice de 0 a 100:</p>
    <div class="sb-duas">
      <div><b>Demanda potencial</b><p>O município <b>tem motivo</b> para estruturar uma parceria? Já fez
        alguma, está tomando crédito, tem escala, tem déficit de infraestrutura, está perto de quem sabe fazer?</p></div>
      <div><b>Capacidade de absorção</b><p>O município <b>consegue</b> estruturar, licitar e fiscalizar um
        contrato de 20 a 35 anos? Tem contas, gente técnica, quadro estável e controle?</p></div>
    </div>
    <p>Cruzar as duas respostas dá quatro situações diferentes — e cada uma pede um tipo de apoio.</p>

    <h3 id="sb-receita"><span class="sb-n">2</span>A receita, igual para os dois índices</h3>
    <ol class="sb-passos">
      <li><b>Sentido certo.</b> Cada variável entra de modo que "mais" signifique mais demanda (ou mais
          capacidade). Onde menos é melhor — tempo de viagem, peso da folha, servidor comissionado —, o sinal é trocado.</li>
      <li><b>Posição percentil.</b> Cada variável vira a posição do município entre todos, de 0 a 100:
          "maior que X% dos municípios". Empates ficam com a menor posição; variável sim/não vira 0 ou 100.</li>
      <li><b>Dimensão.</b> Média simples dos percentis das suas variáveis. Dado faltante fica fora da média.</li>
      <li><b>Índice bruto.</b> Média das dimensões, com pesos iguais. Dimensão sem dado fica fora; na
          capacidade, só tem índice quem tem ao menos 3 das 4 dimensões.</li>
      <li><b>Reescala 0–100.</b> Só no fim: o menor índice bruto do país vira 0, o maior vira 100.</li>
    </ol>
    <h4>Por que posição percentil, e não min-max?</h4>
    ${fig('FIA_DIDATICO_percentil_minmax', 'Histogramas da população reescalada por min-max e por posição percentil',
      'População dos municípios reescalada de duas formas. À esquerda, min-max: São Paulo vale 100 e espreme o resto perto de zero. À direita, percentil: cada faixa de 5 pontos tem 5% dos municípios.')}
    <p>No min-max, um valor extremo dita a escala; como população, PIB e crédito são muito concentrados,
       quase todo município ficaria perto de zero e as variáveis não seriam comparáveis entre si. O
       percentil diz <b>quantos municípios estão abaixo</b>${ita ? `: Itacoatiara (AM), com
       ${n0(ita.populacao)} habitantes, tem percentil <b>${n0(prPop(ita.populacao))}</b> em população — é maior
       que ${n0(prPop(ita.populacao))}% dos municípios` : ''}. Assim toda variável fala a mesma língua antes de entrar na média.</p>

    <h3 id="sb-escala"><span class="sb-n">3</span>O que acontece com a escala em cada passo</h3>
    <p>Cada barra mostra onde estão os municípios naquela etapa: a faixa clara vai do mínimo ao máximo, a
       escura é a metade central (do 1º ao 3º quartil) e o traço branco é a mediana. Passe o mouse para ver os números.</p>
    <div class="seg sb-seg" role="group" aria-label="Índice">
      <button type="button" data-ind="dem" aria-pressed="true">Demanda</button>
      <button type="button" data-ind="cap" aria-pressed="false">Capacidade</button>
    </div>
    <div id="sb-escala-fig"></div>
    <ul class="sb-legenda-passos">
      <li><b>Percentil:</b> toda variável ocupa de 0 a 100, igual para todas.</li>
      <li><b>Dimensão:</b> média das variáveis, <b>sem reescala</b> — fica como sai da média. Onde a maioria
          dos municípios tem zero (na demanda, revelada e crédito), a mediana cola no 0.</li>
      <li><b>Índice bruto:</b> média das dimensões; os valores se juntam no meio e a faixa encolhe.</li>
      <li><b>Índice final:</b> o min-max entra <b>só aqui</b>, esticando a faixa de volta para 0–100. Ele não
          muda a ordem dos municípios — sem ele, a matriz seria a mesma, só com outros números de corte.</li>
    </ul>

    <h3 id="sb-dimensoes"><span class="sb-n">4</span>As dimensões: cada uma responde uma pergunta</h3>
    <h4>Demanda potencial — cinco dimensões</h4>
    ${tabDim([
      ['Revelada', 'Já fez ou está fazendo parceria?', 'tem PPP em operação; despesa com PPP ÷ RCL; editais de concessão/PPP no PNCP; PMI publicados', 'RREO 13, PNCP'],
      ['Crédito', 'Está tomando crédito com garantia da União?', 'pedidos de crédito desde ago/2023; valor pedido ÷ receita corrente; contrapartida de 0,5% devida', 'SADIPEM, Garantias'],
      ['Escala', 'Tem tamanho e renda para pagar um contrato longo?', 'população; PIB per capita; receita corrente per capita', 'IBGE, DCA'],
      ['Infraestrutura', 'Falta infraestrutura que uma parceria resolveria?', 'déficit de esgoto; déficit de água em rede; sem prestador privado de saneamento', 'Censo 2022, SINISA'],
      ['Centralidade', 'Está perto de quem sabe fazer?', 'nível na hierarquia urbana; tempo até o centro sub-regional (−); municípios com PPP a até 100 km por estrada', 'REGIC, OSRM'],
    ])}
    <h4>Capacidade de absorção — quatro dimensões</h4>
    ${tabDim([
      ['Fiscal', 'As contas aguentam um contrato de 20 a 35 anos?', 'CAPAG (A a D); autonomia tributária; pessoal ÷ receita (−); investimento ÷ receita', 'CAPAG, DCA'],
      ['Técnica', 'Tem gente para modelar, licitar e fiscalizar?', 'núcleo técnico de parceria (administração, contabilidade, economia, direito, engenharia civil, arquitetura, TI); técnicos por 10 mil hab.; famílias-chave presentes', 'RAIS 2025'],
      ['Quadro', 'O quadro é qualificado e estável?', '% com nível superior; % estatutário; % comissionado (−); remuneração mediana real', 'RAIS 2025'],
      ['Governança', 'Tem transparência e controle?', 'lei de acesso à informação; portal da transparência; dados abertos; controle interno autônomo e suas funções; administração indireta; concurso em 24 meses', 'MUNIC 2024'],
    ])}
    <p class="nota">(−) = entra com o sinal trocado. As dimensões são pouco correlacionadas entre si: cada uma
       traz informação própria, nenhuma pesa em dobro.</p>

    <h3 id="sb-mediana"><span class="sb-n">5</span>Cortar cada eixo na mediana</h3>
    ${fig('FIA_DISPERSAO_matriz_demanda_capacidade', 'Dispersão do índice de demanda contra o de capacidade, com as medianas tracejadas', '')}
    <p>Cada ponto é um município; as linhas tracejadas são as <b>medianas</b> — metade dos municípios fica de
       cada lado. Demanda alta é acima de <b>${n1(corteD)}</b>; capacidade alta, acima de <b>${n1(corteC)}</b>.
       Por que mediana? Porque os índices são relativos: "alto" quer dizer <b>acima da metade dos municípios</b>,
       não suficiente segundo um padrão externo.</p>
    <p>Os dois índices andam juntos, mas pouco (correlação de Spearman de ${n2(rho)}). Por isso os quadrantes
       B e C não ficam vazios: há ${n0(nTipo.B ?? 0)} municípios com demanda sem capacidade.</p>
    <p><button type="button" class="sb-ir" data-vista="dispersao">Explorar na aba Dispersão →</button></p>

    <h3 id="sb-tipos"><span class="sb-n">6</span>Os quatro tipos</h3>
    <div class="tipos">${tipos}</div>

    <h3 id="sb-onde"><span class="sb-n">7</span>Onde estão</h3>
    <div class="sb-par">
      ${fig('FIA_MAPA_matriz_tipos', 'Mapa dos municípios pelo tipo na matriz', '')}
      ${fig('FIA_BARRA_tipos_regiao', 'Distribuição dos tipos por região', '')}
    </div>
    <p>No Norte e no Nordeste, a maioria dos municípios está nos tipos <b>B</b> e <b>D</b>: é onde a falta
       de capacidade pesa mais. No Sul e no Sudeste predomina o tipo A.</p>
    <p><button type="button" class="sb-ir" data-vista="mapa">Ver no Mapa, município a município →</button></p>

    <h3 id="sb-uso"><span class="sb-n">8</span>Como usar o explorador</h3>
    <ul>
      <li><b>Mapa</b>: escolha um indicador na barra lateral; clique num município para ver todos os
          indicadores do tema, cada um com a distribuição dos municípios e a posição do selecionado.
          A distribuição pode ser a do Brasil, a da UF ou a dos municípios do mesmo porte. O botão
          de moldura, abaixo do zoom, volta ao Brasil inteiro.</li>
      <li><b>Dispersão</b>: cruza dois indicadores; cada ponto é um município. Na barra lateral,
          o clique define o eixo marcado (X ou Y). A cor pode seguir o tipo da matriz, a região, o
          porte ou outra categoria; clique na legenda para ocultar grupos.</li>
      <li><b>Tabela</b>: todos os municípios, ordenáveis por qualquer coluna e filtráveis por nome,
          UF, região, tipo e pré-seleção. O Excel baixa só as linhas filtradas, com uma aba de notas
          que traz a definição e a fonte de cada coluna.</li>
      <li>O endereço da página guarda o município, o indicador e a vista: copiar o link compartilha
          exatamente o que está na tela.</li>
    </ul>

    <h3 id="sb-limites"><span class="sb-n">9</span>Limites</h3>
    <ul>
      <li>Os índices são <b>relativos</b>: ordenam os municípios entre si, não medem suficiência.</li>
      <li>A demanda revelada vê PPPs com contraprestação pública (RREO Anexo 13) e processos
          publicados no PNCP; concessões comuns sem publicação ficam de fora até a entrada da base
          paga do Radar PPP.</li>
      <li>Distâncias e tempos são rodoviários (rotas OSRM sobre o OpenStreetMap, entre as sedes). Nas
          travessias de balsa a rota assume 5 km/h, o que torna os tempos da Amazônia pessimistas; municípios
          sem rota foram imputados (ver a coluna "Origem da distância").</li>
      <li>Raça/cor na RAIS é declarada pelo empregador e tende a subestimar pretos e pardos.</li>
      <li>Saneamento é o único setor com indicador de déficit na demanda.</li>
    </ul>

    <h3 id="sb-fontes"><span class="sb-n">10</span>Fontes e dados</h3>
    <table><thead><tr><th>Fonte</th><th>Recorte usado</th><th>Extração</th><th></th></tr></thead>
      <tbody>${fontes}</tbody></table>

    <h4>Dicionário dos indicadores</h4>
    <details id="dicionario">
      <summary>Ver os ${nInd} indicadores: definição, unidade, fonte e tratamento</summary>
      <input id="dic-filtro" type="search" placeholder="Filtrar por nome, definição ou fonte…" aria-label="Filtrar o dicionário" autocomplete="off">
      <div id="dic-corpo">${dicionario()}</div>
      <p class="nota">O mesmo conteúdo em <a href="./data/meta.json" download>meta.json</a>; o dicionário
         completo da base única, com cobertura e data de extração de cada variável, acompanha os relatórios.</p>
    </details>

    <p><a href="./data/municipios.csv" download>Baixar todos os indicadores (CSV)</a> ·
       <a href="./data/meta.json" download>dicionário dos indicadores (JSON)</a>.
       Malha municipal 2022 do IBGE via <a href="https://ipeagit.github.io/geobr/" target="_blank" rel="noopener">geobr</a>.</p>`;

  // Índice da página: rola até a seção sem mexer no hash (o hash guarda o estado do site).
  document.querySelectorAll('#sobre .sb-indice button').forEach((b) => b.addEventListener('click', () =>
    document.getElementById(b.dataset.alvo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  document.querySelectorAll('#sobre .sb-ir').forEach((b) => b.addEventListener('click', () => {
    definir('indicador', 'matriz_tipo');
    definir('vista', b.dataset.vista);
  }));

  // Esquema da escala, com alternância demanda/capacidade.
  const fichas = {
    dem: [
      { rot: 'População (percentil)', passo: 'Percentil', v: L.map((l) => prPop(l.populacao)) },
      ...DIM_DEM.map((id) => ({ rot: D.ind.get(id)?.rotulo.replace(/^Demanda: (.)/, (_, c) => c.toUpperCase()) ?? id, passo: 'Dimensão', v: L.map((l) => l[id]) })),
      { rot: 'Índice bruto (média)', passo: 'Bruto', v: L.map((l) => media(l, DIM_DEM, 1)) },
      { rot: 'Índice de demanda', passo: 'Final', v: L.map((l) => l.indice_demanda) },
    ],
    cap: (() => {
      const pr = percentRank(L.map((l) => l.tecnicos_por_10k));
      return [
        { rot: 'Técnicos/10 mil hab. (percentil)', passo: 'Percentil', v: L.map((l) => pr(l.tecnicos_por_10k)) },
        ...DIM_CAP.map((id) => ({ rot: D.ind.get(id)?.rotulo.replace(/^Capacidade: (.)/, (_, c) => c.toUpperCase()) ?? id, passo: 'Dimensão', v: L.map((l) => l[id]) })),
        { rot: 'Índice bruto (média)', passo: 'Bruto', v: L.map((l) => media(l, DIM_CAP, 3)) },
        { rot: 'Índice de capacidade', passo: 'Final', v: L.map((l) => l.indice_capacidade) },
      ];
    })(),
  };
  const seg = document.querySelectorAll('#sobre .sb-seg button');
  seg.forEach((b) => b.addEventListener('click', () => {
    seg.forEach((o) => o.setAttribute('aria-pressed', o === b));
    desenharEscala(fichas[b.dataset.ind]);
  }));
  desenharEscala(fichas.dem);

  // Filtro do dicionário: esconde linhas que não casam e temas que ficam vazios.
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  document.getElementById('dic-filtro').addEventListener('input', (e) => {
    const q = norm(e.target.value.trim());
    document.querySelectorAll('#dic-corpo .dic-tema').forEach((t) => {
      let n = 0;
      t.querySelectorAll('tbody tr').forEach((tr) => {
        const ok = !q || norm(tr.textContent).includes(q);
        tr.hidden = !ok; if (ok) n++;
      });
      t.hidden = n === 0;
    });
  });
}

// Uma linha por etapa: faixa mín.–máx. clara, metade central escura, mediana em branco.
// Cores por etapa em classes CSS (tema claro e escuro); números no title de cada linha.
function desenharEscala(linhas) {
  const alvo = document.getElementById('sb-escala-fig');
  const W = 760, X0 = 250, X1 = 650, H = 14, DY = 30;
  const gap = (i) => (i >= 1 ? 10 : 0) + (linhas[i].passo === 'Bruto' || linhas[i].passo === 'Final' ? 10 : 0)
    + (linhas[i].passo === 'Final' ? 10 : 0);
  const ys = linhas.map((_, i) => 20 + i * DY + gap(i));
  const yEixo = ys.at(-1) + 26;
  const x = d3.scaleLinear([0, 100], [X0, X1]);
  const cls = { Percentil: 'sb-e-pct', 'Dimensão': 'sb-e-dim', Bruto: 'sb-e-bru', Final: 'sb-e-fin' };
  const f0 = (v) => Math.round(v).toLocaleString('pt-BR');
  const linhasSvg = linhas.map((r, i) => {
    const v = r.v.filter((z) => z != null && Number.isFinite(z)).sort((a, b) => a - b);
    const q = [v[0], d3.quantileSorted(v, 0.25), d3.quantileSorted(v, 0.5), d3.quantileSorted(v, 0.75), v.at(-1)];
    const y = ys[i];
    const tit = `${r.rot}: mínimo ${f0(q[0])}, 1º quartil ${f0(q[1])}, mediana ${f0(q[2])}, 3º quartil ${f0(q[3])}, máximo ${f0(q[4])} (${v.length.toLocaleString('pt-BR')} municípios)`;
    return `<g class="${cls[r.passo]}"><title>${esc(tit)}</title>
      <rect x="0" y="${y - DY / 2}" width="${W}" height="${DY}" fill="transparent"/>
      <line class="trilho" x1="${X0}" x2="${X1}" y1="${y}" y2="${y}"/>
      <rect class="claro" x="${x(q[0])}" y="${y - H / 2}" width="${Math.max(1, x(q[4]) - x(q[0]))}" height="${H}" rx="2"/>
      <rect class="escuro" x="${x(q[1])}" y="${y - H / 2}" width="${Math.max(2, x(q[3]) - x(q[1]))}" height="${H}"/>
      <line class="med" x1="${x(q[2])}" x2="${x(q[2])}" y1="${y - H / 2}" y2="${y + H / 2}"/>
      <text class="rot" x="${X0 - 10}" y="${y}" text-anchor="end" dominant-baseline="central">${esc(r.rot)}</text>
      <text class="faixa" x="${X1 + 10}" y="${y}" dominant-baseline="central">${f0(q[0])} a ${f0(q[4])}</text></g>`;
  }).join('');
  const marca = (p, i0, i1) => {
    if (i0 < 0) return '';
    const y0 = ys[i0] - 10, y1 = ys[i1] + 10;
    return `<path class="chave" d="M26,${y0} h-4 V${y1} h4"/>`
      + `<text class="passo" x="12" y="${(y0 + y1) / 2}" text-anchor="middle" dominant-baseline="central">${p}</text>`;
  };
  const idx = (p) => linhas.findIndex((r) => r.passo === p);
  const lastIdx = (p) => linhas.map((r) => r.passo).lastIndexOf(p);
  const eixo = [0, 25, 50, 75, 100].map((t) => `<line class="tick" x1="${x(t)}" x2="${x(t)}" y1="${yEixo}" y2="${yEixo + 4}"/>`
    + `<text class="faixa" x="${x(t)}" y="${yEixo + 16}" text-anchor="middle">${t}</text>`).join('');
  alvo.innerHTML = `<svg viewBox="0 0 ${W} ${yEixo + 24}" role="img" aria-label="Faixa de valores dos municípios em cada etapa do índice">
    ${linhasSvg}
    ${marca('1', idx('Percentil'), lastIdx('Percentil'))}${marca('2', idx('Dimensão'), lastIdx('Dimensão'))}
    ${marca('3', idx('Bruto'), lastIdx('Bruto'))}${marca('4', idx('Final'), lastIdx('Final'))}
    <line class="eixo" x1="${X0}" x2="${X1}" y1="${yEixo}" y2="${yEixo}"/>${eixo}</svg>`;
}

function dicionario() {
  const trat = (t) => (t && !t.startsWith('Nenhuma') ? esc(t) : '—');
  return D.temas.map((t) => `
    <div class="dic-tema">
      <h4>${esc(t.tema)}</h4>
      <table>
        <thead><tr><th>Indicador</th><th>Definição</th><th>Unidade</th><th>Fonte</th><th>Tratamento</th></tr></thead>
        <tbody>${t.indicadores.map((m) => `<tr>
          <td><b>${esc(m.rotulo)}</b><br><code>${esc(m.id)}</code></td>
          <td>${esc(m.definicao)}${m.categorias ? `<br><span class="nota">Categorias: ${m.categorias.map(esc).join('; ')}</span>` : ''}</td>
          <td>${esc(m.unidade)}</td><td>${esc(m.fonte)}</td><td>${trat(m.transformacao)}</td></tr>`).join('')}</tbody>
      </table>
    </div>`).join('');
}
