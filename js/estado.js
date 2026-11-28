// Estado compartilhado e barramento de eventos. Toda vista lê daqui e avisa
// por aqui; nenhuma vista chama outra diretamente.

const ouvintes = {};

export const estado = {
  indicador: 'indice_demanda',   // indicador ativo (cor do mapa, destaque no painel)
  municipio: null,               // cod_ibge selecionado
  vista: 'dispersao',
  scX: 'indice_capacidade',
  scY: 'indice_demanda',
  scCor: 'matriz_tipo',
  eixoAlvo: 'y',                 // na dispersão, o clique na lateral define este eixo
  ref: 'br',                     // painel: comparar com Brasil, UF ou mesmo porte
  temaPainel: null,
  temaTabela: null,
  // Destaque vindo do painel (barra de histograma ou categoria):
  // { id, rotulo, teste(linha) -> bool, fixo, chave }. null = nenhum.
  destaque: null,
};

export function on(evento, fn) { (ouvintes[evento] ??= []).push(fn); }

export function emit(evento, valor) { (ouvintes[evento] ?? []).forEach((fn) => fn(valor)); }

export function definir(chave, valor) {
  if (estado[chave] === valor) return;
  estado[chave] = valor;
  emit(chave, valor);
  salvarHash();
}

// Estado na URL: o link copiado abre no mesmo município, indicador e vista.
const CHAVES_HASH = { v: 'vista', i: 'indicador', m: 'municipio', x: 'scX', y: 'scY', c: 'scCor' };

function salvarHash() {
  const p = new URLSearchParams();
  for (const [k, campo] of Object.entries(CHAVES_HASH)) if (estado[campo] != null) p.set(k, estado[campo]);
  history.replaceState(null, '', '#' + p.toString());
}

export function lerHash(validos) {
  const p = new URLSearchParams(location.hash.slice(1));
  for (const [k, campo] of Object.entries(CHAVES_HASH)) {
    const v = p.get(k);
    if (v == null) continue;
    if (campo === 'municipio') { const n = Number(v); if (validos.municipio(n)) estado.municipio = n; }
    else if (campo === 'vista') { if (['mapa', 'dispersao', 'tabela', 'sobre'].includes(v)) estado.vista = v; }
    else if (campo === 'scCor') { if (v === 'nenhuma' || validos.indicador(v)) estado.scCor = v; }
    else if (validos.indicador(v)) estado[campo] = v;
  }
}
