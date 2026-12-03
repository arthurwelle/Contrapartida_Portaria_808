# Explorador municipal — Portaria 808

Site estático (MapLibre GL + PMTiles + D3) para explorar, município a município,
os índices de demanda potencial e de capacidade de absorção, a matriz de tipos
A–D e os indicadores da base única do projeto. Publicável no GitHub Pages
sem build.

## O que tem aqui

```
index.html          a página (abas Mapa, Dispersão, Tabela, Sobre)
css/style.css       estilo, com tema claro e escuro
js/                 módulos: estado, dados, mapa, painel, dispersao, tabela, sobre, main
js/vendor/          MapLibre, PMTiles, D3 7.9 e SheetJS 0.18.5, hospedados junto do site
data/municipios.csv um município por linha, só os indicadores do site
data/meta.json      temas, indicadores, rótulos, formatos, definições e fontes
data/bbox_mun.csv   caixa de cada município, para o zoom da busca
geo/                malha municipal 2022 e contorno das UFs em PMTiles (geobr)
img/                figuras da aba Sobre (as da apresentação do método, vindas de ../IMG/)
```

## Como atualizar os dados

Os arquivos de `data/` são gerados por `../10_FIA_Explorador.Rmd`, a partir da
base única (`OUTPUT/base_municipios.parquet`) e do dicionário
(`OUTPUT/dicionario_dados.csv`). Rótulo curto e formato de cada indicador estão
na tabela `IND` desse script; definição, unidade e fonte vêm do dicionário, então
o site e o dicionário não divergem. Indicador sem coluna na base (o PNCP antes
da varredura terminar) sai do site sozinho e volta quando a coluna existir.

A malha é a mesma do site dos Censos (`geobr::read_municipality(2022)`, camada
`mun`, chave `code_muni`) e não muda com os dados.
O z2 da malha municipal foi acrescentado depois (03/12/2026) juntando os tiles
do z3, porque em tela estreita ou baixa o Brasil inteiro só cabe abaixo do z3 e
o zoom-out parava com o país cortado. Se a malha for regerada com tippecanoe,
usar `-Z2`.

As figuras de `img/` são copiadas de `../IMG/` pelo bloco `figuras` de
`10_FIA_Explorador.Rmd`; rodar de novo depois de `8_FIA_Graficos.Rmd`.

## Testar localmente

O PMTiles lê o arquivo por faixa de bytes, então a página precisa de um servidor
que aceite `Range` — abrir o `index.html` direto do disco não funciona, e o
`python -m http.server` também não serve (não implementa `Range`).

No Windows (ou em qualquer máquina com Node), dentro desta pasta:

```
node servir.mjs          # http://localhost:8000
```

`servir.mjs` não tem dependências e atende `Range`. Com nix (Linux, macOS ou WSL):

```
nix run nixpkgs#caddy -- file-server --listen :8000 --root .
```

e abrir `http://localhost:8000`. Alternativa mais leve:
`nix run nixpkgs#darkhttpd -- . --port 8000`.

## Publicar no GitHub Pages

O conteúdo desta pasta vai na raiz do repositório (o `.nojekyll` já está aqui).
Em **Settings → Pages**, fonte "Deploy from a branch", branch `main`, pasta `/`.
O maior arquivo é `geo/municipios.pmtiles`, com 11 MB, bem abaixo do limite de
100 MB por arquivo do GitHub.

## Recursos

- **Apresentação**: caixa de entrada com o problema e o caminho até a dispersão
  (`js/intro.js`); fecha e volta pelo botão "?" do topo, com opção de não
  mostrar de novo. Não abre quando o link já traz um município.
- **Dispersão** é a vista inicial, com as medianas dos eixos tracejadas e o
  tamanho dos pontos pela população ligado de início.
- **Destaque a partir do painel**: passar o mouse numa barra de histograma (ou
  numa categoria) acende os municípios dela na dispersão; clicar fixa o destaque
  e contorna os mesmos municípios no mapa; clicar de novo, ou no × do aviso,
  solta. Respeita a comparação escolhida (Brasil, UF ou porte). O destaque é
  desenhado numa camada própria por cima dos pontos, sem redesenhar os 5.559
  (menos de 1 ms por movimento do mouse).
- **Mapa**: coroplético por quantis (7 faixas) ou por categoria; clique seleciona.
- **Painel do município**: os indicadores do tema, cada um com o histograma de
  todos os municípios (Brasil, mesma UF ou mesmo porte) e a posição do
  selecionado. Massa de zeros sai do desenho e vira texto.
- **Dispersão**: dois indicadores quaisquer, cor por categoria, escala log
  (symlog, aceita zero), tamanho pela população, correlação de Spearman.
- **Tabela**: ordenável, filtrável por nome, UF, região, tipo e pré-seleção;
  Excel com as linhas filtradas, do tema ou de todos os indicadores, com abas
  de notas (definição e fonte de cada coluna) e de filtros aplicados.
- **Busca** por nome, sem acento; **barra lateral** recolhível com temas e
  indicadores; **endereço** guarda município, indicador e vista.
