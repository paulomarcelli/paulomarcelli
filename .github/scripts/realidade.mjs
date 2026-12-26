// Calendário de contribuições "Meu ano, gravado em fita" (Lemon Pie: TV amarela, VHS, anos 80).
// Lê as contribuições reais do último ano (GraphQL do GitHub) e gera um SVG animado:
//   1. PLAY: o ano de verdade, em tons de limão, dentro de uma TV de tubo;
//   2. REC: a faixa da fita atravessa a grade e grava a palavra PLAY por cima;
//   3. REW: a faixa volta e o ano aparece de novo. O ciclo se repete.
// Os nomes dos arquivos de saída continuam os antigos, para o README nunca ficar sem imagem.
// Uso: node realidade.mjs PASTA_DE_SAIDA [--exemplo]    (GITHUB_TOKEN e GITHUB_REPOSITORY_OWNER no ambiente)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [saida = 'dist', ...opcoes] = process.argv.slice(2);
const exemplo = opcoes.includes('--exemplo');
const login = process.env.GITHUB_REPOSITORY_OWNER || 'paulomarcelli';

async function lerContribuicoes() {
  if (exemplo) {
    // dados inventados (só para ver a arte sem rede)
    const semanas = [];
    let s = 7;
    for (let w = 0; w < 53; w++) {
      const dias = [];
      for (let d = 0; d < (w === 52 ? 4 : 7); d++) {
        s = (s * 16807) % 2147483647;
        const n = (s % 100) < 45 ? 0 : (s % 13);
        dias.push({ contributionCount: n, date: new Date(Date.UTC(2025, 11, 28 + w * 7 + d)).toISOString().slice(0, 10), contributionLevel: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'][Math.min(4, Math.ceil(n / 3))], weekday: d });
      }
      semanas.push({ contributionDays: dias });
    }
    return { total: 1234, semanas };
  }
  const consulta = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{contributionCount contributionLevel weekday date}}}}}}`;
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json', 'User-Agent': 'realidade-svg' },
    body: JSON.stringify({ query: consulta, variables: { login } }),
  });
  const j = await r.json();
  if (!j.data?.user) throw new Error('GraphQL falhou: ' + JSON.stringify(j.errors ?? j));
  const cal = j.data.user.contributionsCollection.contributionCalendar;
  return { total: cal.totalContributions, semanas: cal.weeks };
}

// letras do Estilo Lemon Pie já em contorno (Shrikhand e Oswald, licença OFL): o GitHub não carrega fonte em imagem
const LETRAS = JSON.parse(readFileSync(new URL('./letras.json', import.meta.url), 'utf8'));
function escreve(fonte, texto, tam, x, y, { cor, fim = false, espaco = 0, extra = '' }) {
  let pos = 0, d = '';
  for (const c of texto) {
    const [larg, contorno] = LETRAS[fonte][c] ?? LETRAS[fonte][' '];
    if (contorno) d += `<path transform="translate(${pos.toFixed(1)})" d="${contorno}"/>`;
    pos += larg + espaco;
  }
  const e = tam / 100;
  return `<g transform="translate(${(fim ? x - (pos - espaco) * e : x).toFixed(1)} ${y}) scale(${e})" fill="${cor}" ${extra}>${d}</g>`;
}

// letras 5x7 da palavra que a fita grava por cima do ano
const FONTE = {
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};
const PALAVRA = 'PLAY';
const NIVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const TEMAS = {
  escuro: { fundo: '#2c4441', texto: '#f3e6c4', niveis: ['#3d5a56', '#8a7a3a', '#c99a3f', '#edc64a', '#fff0a8'], letra: '#fff3c4', flor: '#3d5a56', faixa: '#fffbe0', linha: '#000', linhaForca: .18 },
  claro: { fundo: '#ead7a6', texto: '#6a3b16', niveis: ['#dcc48c', '#e9b93f', '#d98f2b', '#c65f30', '#a83a2c'], letra: '#a83a2c', flor: '#d9876a', faixa: '#ffffff', linha: '#6a3b16', linhaForca: .1 },
};

function svg({ total, semanas }, t) {
  const P = 16, C = 12, X0 = 52, Y0 = 92, CICLO = 14;
  const nS = semanas.length, W = X0 + nS * P + 28, H = Y0 + 7 * P + 52;
  const x1 = X0 - 6, x2 = X0 + nS * P + 2, larg = x2 - x1;
  const largPal = PALAVRA.length * 6 - 1, col0 = Math.floor((nS - largPal) / 2);
  const naPalavra = (w, d) => {
    const c = w - col0; if (c < 0 || c >= largPal || c % 6 === 5) return false;
    return FONTE[PALAVRA[Math.floor(c / 6)]][d][c % 6] === '#';
  };
  let semente = 99;
  const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };

  // duas camadas: o ano de verdade e, por cima, o ano regravado com a palavra
  let ano = '', regravado = '';
  semanas.forEach((s, w) => s.contributionDays.forEach((d) => {
    const x = X0 + w * P, y = Y0 + d.weekday * P, r = `x="${x}" y="${y}" width="${C}" height="${C}" rx="2"`;
    ano += `<rect ${r} fill="${t.niveis[NIVEL[d.contributionLevel] ?? 0]}"><title>${d.contributionCount} contribuições</title></rect>`;
    const n = acaso() < 0.1 ? 1 : 0;
    regravado += `<rect ${r} fill="${naPalavra(w, d.weekday) ? t.letra : t.niveis[n]}"/>`;
  }));

  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesDe = (w) => +(semanas[w]?.contributionDays[0]?.date ?? '').slice(5, 7) - 1;
  let rotMes = '', mesAntes = -1;
  semanas.forEach((s, w) => {
    const dt = s.contributionDays[0]?.date; if (!dt) return;
    const m = +dt.slice(5, 7) - 1;
    if (m !== mesAntes && w < nS - 2 && mesDe(w + 2) === m) { rotMes += `${escreve('texto', meses[m].toUpperCase(), 12, X0 + w * P, Y0 - 9, { cor: t.texto, espaco: 6 })}`; mesAntes = m; }
  });

  // tempos do ciclo: a faixa grava da esquerda para a direita, espera e rebobina
  const T = [0, 2.2, 5.2, 9.4, 11, CICLO], kt = T.map((s) => (s / CICLO).toFixed(4)).join(';');
  const anima = (attr, a, b) => `<animate attributeName="${attr}" values="${a};${a};${b};${b};${a};${a}" keyTimes="${kt}" dur="${CICLO}s" repeatCount="indefinite"/>`;
  const some = (v) => `<animate attributeName="opacity" calcMode="discrete" values="${v.join(';')}" keyTimes="${T.slice(0, 5).map((s) => (s / CICLO).toFixed(4)).join(';')}" dur="${CICLO}s" repeatCount="indefinite"/>`;
  let riscos = '';
  for (let i = 0; i < 26; i++) riscos += `<rect x="${(acaso() * 44 - 30).toFixed(1)}" y="${(Y0 - 4 + acaso() * (7 * P)).toFixed(1)}" width="${(6 + acaso() * 26).toFixed(1)}" height="1.6" fill="${t.faixa}" opacity="${(0.45 + acaso() * 0.5).toFixed(2)}"/>`;
  const pisca = (v) => `<animate attributeName="opacity" calcMode="discrete" values="${v.join(';')}" keyTimes="${T.slice(0, 5).map((q) => (q / CICLO).toFixed(4)).join(';')}" dur="${CICLO}s" repeatCount="indefinite"/>`;
  const rot = (texto, x, y, o = {}) => escreve('texto', texto, 15, x, y, { cor: t.texto, espaco: 7, ...o });
  const titulo = 'Meu ano, gravado em fita';
  let relevo = '';
  for (let k = 5; k >= 1; k--) relevo += escreve('titulo', titulo, 34, X0 + k * .9, 50 + k * .9, { cor: '#6a3b16' });
  const dia = (texto, l) => escreve('texto', texto, 12, X0 - 10, Y0 + l * P + 10.5, { cor: t.texto, fim: true, espaco: 6 });

  // a TV amarela em volta da tela
  const M = 26, PAINEL = 108, WT = W + M + PAINEL, HT = H + 2 * M + 12, px = M + W + PAINEL / 2 + 4;
  const botao = (y) => `<circle cx="${px + 1}" cy="${y + 3}" r="25" fill="#7a4f25" opacity=".45"/><circle cx="${px}" cy="${y}" r="24" fill="url(#cromo)" stroke="#8f8468" stroke-width="1.5"/><path d="M${px} ${y - 20}V${y - 4}" stroke="#6b6250" stroke-width="4" stroke-linecap="round"/>`;
  let grade = '';
  for (let k = 0; k < 5; k++) grade += `<rect x="${px - 27}" y="${M + 172 + k * 13}" width="54" height="6" rx="3" fill="#8d6136"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WT}" height="${HT}" viewBox="0 0 ${WT} ${HT}" role="img" aria-label="${total} contribuições no último ano">
<style>@media (prefers-reduced-motion:reduce){.mexe{display:none}}</style>
<defs>
<linearGradient id="corpo" x2="0" y2="1"><stop offset="0" stop-color="#ffe493"/><stop offset=".08" stop-color="#eecb62"/><stop offset=".85" stop-color="#dcb44c"/><stop offset="1" stop-color="#b98b34"/></linearGradient>
<radialGradient id="cromo" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fffdf2"/><stop offset=".6" stop-color="#c9c0a8"/><stop offset="1" stop-color="#8f8468"/></radialGradient>
<pattern id="linhas" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.4" fill="${t.linha}"/></pattern>
<pattern id="flores" width="86" height="58" patternUnits="userSpaceOnUse"><g fill="${t.flor}" opacity=".55"><circle cx="20" cy="14" r="2.6"/><circle cx="16.5" cy="17" r="2.6"/><circle cx="23.5" cy="17" r="2.6"/><circle cx="20" cy="19.5" r="2.6"/><circle cx="63" cy="45" r="2"/></g></pattern>
<filter id="grao" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55 .9" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .8  1.6 0 0 0 -.62"/></filter>
<filter id="borra" x="-60%" width="220%"><feGaussianBlur stdDeviation="7 0"/></filter>
<radialGradient id="tubo" cx="50%" cy="45%" r="72%"><stop offset=".6" stop-opacity="0"/><stop offset="1" stop-color="#3a2114" stop-opacity=".34"/></radialGradient>
<clipPath id="tela"><rect width="${W}" height="${H}" rx="26"/></clipPath><clipPath id="tv"><rect width="${WT}" height="${HT - 12}" rx="34"/></clipPath>
<clipPath id="gravado"><rect x="${x1}" y="${Y0 - 6}" width="0" height="${7 * P + 8}">${anima('width', 0, larg)}</rect></clipPath>
</defs>
<rect x="110" y="${HT - 24}" width="60" height="23" rx="7" fill="#7a4f25"/><rect x="${WT - 170}" y="${HT - 24}" width="60" height="23" rx="7" fill="#7a4f25"/>
<rect width="${WT}" height="${HT - 12}" rx="34" fill="url(#corpo)"/>
<rect x="${M - 14}" y="${M - 14}" width="${W + 28}" height="${H + 28}" rx="32" fill="#f3e6c4"/><rect x="${M - 5}" y="${M - 5}" width="${W + 10}" height="${H + 10}" rx="29" fill="#2a2018"/>
${botao(M + 40)}${botao(M + 102)}<circle cx="${px}" cy="${M + 146}" r="6" fill="#c9513f"/>${grade}
<g transform="translate(${M} ${M})"><g clip-path="url(#tela)">
<rect width="${W}" height="${H}" fill="${t.fundo}"/><rect width="${W}" height="${H}" fill="url(#flores)"/>
${relevo}${escreve('titulo', titulo, 34, X0, 50, { cor: '#fff3c4' })}
${rot(`${total} CONTRIBUIÇÕES EM 12 MESES`, W - 28, 47, { fim: true })}
${rotMes}${dia('SEG', 1)}${dia('QUA', 3)}${dia('SEX', 5)}
${ano}
<g class="mexe"><g clip-path="url(#gravado)">${regravado}</g>
<g opacity="0">${some([0, 1, 0, 1, 0])}<g><animateTransform attributeName="transform" type="translate" values="${x1} 0;${x1} 0;${x2} 0;${x2} 0;${x1} 0;${x1} 0" keyTimes="${kt}" dur="${CICLO}s" repeatCount="indefinite"/><rect x="-9" y="${Y0 - 6}" width="18" height="${7 * P + 10}" fill="${t.faixa}" opacity=".6" filter="url(#borra)"/>${riscos}</g></g></g>
<g>${pisca([1, 0, 0, 0, 1])}<path d="M${X0} ${H - 34}l11 6-11 6z" fill="${t.texto}"/>${rot('PLAY', X0 + 18, H - 22)}</g>
<g class="mexe"><g opacity="0">${pisca([0, 1, 1, 0, 0])}<circle cx="${X0 + 5}" cy="${H - 28}" r="5.5" fill="#d8503c"/>${rot('REC', X0 + 18, H - 22)}</g><g opacity="0">${pisca([0, 0, 0, 1, 0])}<path d="M${X0 + 9} ${H - 34}l-9 6 9 6zM${X0 + 18} ${H - 34}l-9 6 9 6z" fill="${t.texto}"/>${rot('REW', X0 + 25, H - 22)}</g></g>
${rot('SP · VHS · LADO A', W - 28, H - 22, { fim: true })}
<rect width="${W}" height="${H}" fill="url(#linhas)" opacity="${t.linhaForca}"/>
<g class="mexe"><rect x="0" y="-30" width="${W}" height="22" fill="${t.faixa}" opacity=".13"><animate attributeName="y" values="-30;${H + 10}" dur="7s" repeatCount="indefinite"/></rect></g>
<rect width="${W}" height="${H}" fill="url(#tubo)"/>
</g></g>
<g clip-path="url(#tv)"><rect width="${WT}" height="${HT}" filter="url(#grao)" opacity=".22"/><rect width="${WT}" height="${HT}" fill="url(#linhas)" opacity=".05"/></g>
</svg>`;
}

const dados = await lerContribuicoes();
mkdirSync(saida, { recursive: true });
writeFileSync(join(saida, 'realidade-escura.svg'), svg(dados, TEMAS.escuro));
writeFileSync(join(saida, 'realidade-clara.svg'), svg(dados, TEMAS.claro));
console.log(`gerado: ${dados.total} contribuições, ${dados.semanas.length} semanas`);
