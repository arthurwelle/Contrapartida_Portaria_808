// Aba Sobre: o que é cada índice, como ler os tipos e de onde vem cada dado.
// Contagens calculadas dos próprios dados; fontes vêm de DATA/_fontes.csv
// (via meta.json), as mesmas do anexo do relatório de fontes.

import { D, escala } from './dados.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function iniciarSobre() {
  const et = escala('matriz_tipo');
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
  const nInd = D.temas.reduce((s, t) => s + t.indicadores.length, 0);

  document.getElementById('sobre').innerHTML = `
    <h2>Sobre o explorador</h2>
    <p>Este explorador acompanha os relatórios do projeto FIA sobre a contrapartida de 0,5% da
       Portaria Normativa MF nº 808/2023 — a parcela dos recursos de operações com garantia da União
       que as instituições financeiras aplicam no ecossistema de parcerias e na gestão pública
       subnacional. Reúne ${nInd} indicadores em ${D.temas.length} temas para os
       ${D.meta.n_municipios.toLocaleString('pt-BR')} municípios, com dados gerados em ${esc(D.meta.gerado_em)}.</p>

    <h3>Como usar</h3>
    <ul>
      <li><b>Mapa</b>: escolha um indicador na barra lateral; clique num município para ver todos os
          indicadores do tema, cada um com a distribuição dos municípios e a posição do selecionado.
          A distribuição pode ser a do Brasil, a da UF ou a dos municípios do mesmo porte.</li>
      <li><b>Dispersão</b>: cruza dois indicadores; cada ponto é um município. Na barra lateral,
          o clique define o eixo marcado (X ou Y). A cor pode seguir o tipo da matriz, a região, o
          porte ou outra categoria; clique na legenda para ocultar grupos.</li>
      <li><b>Tabela</b>: todos os municípios, ordenáveis por qualquer coluna e filtráveis por nome,
          UF, região, tipo e pré-seleção. O Excel baixa só as linhas filtradas, com uma aba de notas
          que traz a definição e a fonte de cada coluna.</li>
      <li>O endereço da página guarda o município, o indicador e a vista: copiar o link compartilha
          exatamente o que está na tela.</li>
    </ul>

    <h3>Os dois índices</h3>
    <p><b>Demanda potencial</b> (0–100): probabilidade de o município estruturar uma parceria,
       inferida de dado secundário. Cinco dimensões de peso igual — demanda revelada (PPP em
       operação, processos de concessão e PMI), crédito (pedidos de operação desde a Portaria 808),
       escala (população, PIB e receita per capita), infraestrutura (déficit de saneamento) e
       centralidade (hierarquia urbana, tempo até o centro sub-regional, vizinhos com PPP).</p>
    <p><b>Capacidade de absorção</b> (0–100): capacidade de estruturar, licitar e fiscalizar um
       contrato longo. Quatro dimensões — fiscal (CAPAG, autonomia, folga de pessoal, investimento),
       técnica (núcleo técnico de parceria na RAIS), quadro (escolaridade, estabilidade e
       remuneração) e governança (transparência, controle interno, concurso recente).</p>
    <p>Em ambos, cada variável vira posição percentil, as variáveis se resumem por média dentro da
       dimensão e as dimensões por média, reescalada para 0–100. Os índices são <b>relativos</b>:
       "alto" quer dizer acima dos demais municípios, não suficiente segundo um padrão externo.</p>

    <h3>Os quatro tipos</h3>
    <p>Cada eixo é cortado na mediana.</p>
    <div class="tipos">${tipos}</div>

    <h3>Limites</h3>
    <ul>
      <li>A demanda revelada vê PPPs com contraprestação pública (RREO Anexo 13) e processos
          publicados no PNCP; concessões comuns sem publicação ficam de fora até a entrada da base
          paga do Radar PPP.</li>
      <li>Distâncias e tempos são rodoviários (rotas OSRM sobre o OpenStreetMap). Nas travessias de
          balsa a rota assume 5 km/h, o que torna os tempos da Amazônia pessimistas; municípios sem
          rota foram imputados (ver a coluna "Origem da distância").</li>
      <li>Raça/cor na RAIS é declarada pelo empregador e tende a subestimar pretos e pardos.</li>
      <li>Saneamento é o único setor com indicador de déficit na demanda.</li>
    </ul>

    <h3>Fontes</h3>
    <table><thead><tr><th>Fonte</th><th>Recorte usado</th><th>Extração</th><th></th></tr></thead>
      <tbody>${fontes}</tbody></table>

    <h3>Dicionário dos indicadores</h3>
    <details id="dicionario">
      <summary>Ver os ${nInd} indicadores: definição, unidade, fonte e tratamento</summary>
      <input id="dic-filtro" type="search" placeholder="Filtrar por nome, definição ou fonte…" aria-label="Filtrar o dicionário" autocomplete="off">
      <div id="dic-corpo">${dicionario()}</div>
      <p class="nota">O mesmo conteúdo em <a href="./data/meta.json" download>meta.json</a>; o dicionário
         completo da base única, com cobertura e data de extração de cada variável, acompanha os relatórios.</p>
    </details>

    <h3>Dados</h3>
    <p><a href="./data/municipios.csv" download>Baixar todos os indicadores (CSV)</a> ·
       <a href="./data/meta.json" download>dicionário dos indicadores (JSON)</a>.
       Malha municipal 2022 do IBGE via <a href="https://ipeagit.github.io/geobr/" target="_blank" rel="noopener">geobr</a>.</p>`;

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
