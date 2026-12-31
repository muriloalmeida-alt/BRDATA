/* ===================================================================
   MOTOR — BASTIDORES DO CONFRONTO (LACUNAS-001, G7e/f/g, 17/12/2026)
   -------------------------------------------------------------------
   Puro: recebe dados e devolve o que mostrar.
   - G7e: o técnico de cada clube da CPU (nome gerado pelo id do clube,
     estilo pelo perfil de técnico que o motor já usa na escalação da
     CPU, fechamento.perfilDoTecnico) e o retrospecto contra você.
   - G7f: rivalidade. Depois de 3 jogos contra o mesmo clube, com 2 vitórias
     a mais de um lado, nasce a rivalidade (uma notícia, uma vez por
     clube). E um empresário por atleta (nome gerado pelo id do atleta).
   - G7g: jogo grande. O adversário grande (a regra de sempre,
     aovivo.isBigClub) vira manchete própria no pós-jogo.
   Nomes gerados: combinações de listas genéricas, nunca pessoas reais
   de propósito.
=================================================================== */
import { NOTICIA } from "./estado.js";
// AJUSTES-007 (d): resumo curto e real (só com o campo ligado).
const comResumo = (n, resumo) => (NOTICIA.resumo && resumo ? { ...n, resumo } : n);
const PRENOMES = ["Adriano", "Bruno", "Caio", "Daniel", "Eduardo", "Fábio", "Gustavo", "Henrique", "Igor", "Júlio", "Leandro", "Marcelo", "Nelson", "Otávio", "Paulo", "Rafael", "Sérgio", "Tiago", "Vinícius", "Wagner"];
const SOBRENOMES = ["Albuquerque", "Barros", "Campos", "Dantas", "Esteves", "Falcão", "Guimarães", "Holanda", "Lacerda", "Macedo", "Nogueira", "Pacheco", "Queiroz", "Rezende", "Sampaio", "Teixeira", "Valente", "Xavier", "Moura", "Bastos", "Carvalho", "Fontes", "Leal", "Prado", "Siqueira"];

function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function nomeGerado(chave) {
  const h = hash(chave);
  return `${PRENOMES[h % PRENOMES.length]} ${SOBRENOMES[Math.floor(h / PRENOMES.length) % SOBRENOMES.length]}`;
}

// G7e. perfil: CAREER.perfisCpu[clubId] (−0,3 a 0,3; ausente = equilibrado).
export function estiloDoTreinador(perfil) {
  if (perfil == null) return { id: "equilibrado", texto: "Equilibrado" };
  if (perfil <= -0.1) return { id: "defensivo", texto: "Defensivo: fecha a casa e sai no contra-ataque" };
  if (perfil >= 0.1) return { id: "ofensivo", texto: "Ofensivo: pressiona e joga no campo de ataque" };
  return { id: "equilibrado", texto: "Equilibrado: ajusta a postura ao adversário" };
}
// matchLog: CAREER.matchLog (o mais recente primeiro; gh/ga do mandante).
export function retrospecto(matchLog, clubId) {
  const r = { jogos: 0, v: 0, e: 0, d: 0, golsPro: 0, golsContra: 0 };
  for (const m of matchLog || []) {
    if (String(m.opponentId) !== String(clubId)) continue;
    const pro = m.home ? m.gh : m.ga, contra = m.home ? m.ga : m.gh;
    r.jogos++; r.golsPro += pro; r.golsContra += contra;
    if (pro > contra) r.v++; else if (pro < contra) r.d++; else r.e++;
  }
  return r;
}
export function treinadorDaCpu(CAREER, clubId) {
  const perfis = CAREER.perfisCpu || {};
  return { nome: nomeGerado(`tecnico:${clubId}`), estilo: estiloDoTreinador(perfis[String(clubId)]), retrospecto: retrospecto(CAREER.matchLog, clubId) };
}

// G7f.
export const RIVALIDADE = { jogos: 3, vantagem: 2 };
export function rivalidade(matchLog, clubId) {
  const r = retrospecto(matchLog, clubId);
  if (r.jogos < RIVALIDADE.jogos || Math.abs(r.v - r.d) < RIVALIDADE.vantagem) return null;
  return { lado: r.v > r.d ? "voce" : "eles", ...r };
}
export function empresarioDoAtleta(playerId) {
  return { nome: nomeGerado(`empresario:${playerId}`) };
}

// Depois do seu jogo (G7f e G7g): as manchetes novas. Marca a rivalidade em
// CAREER.rivalidades (uma notícia por clube) e devolve as manchetes.
// adv: { id, nome }, grande: aovivo.isBigClub(adv.id); pro/contra: seus gols.
export function noticiasDoConfronto(CAREER, adv, { grande, pro, contra }) {
  const out = [];
  if (grande) {
    const texto = pro > contra ? `Jogo grande: ${CAREER.clubName} derruba ${adv.nome} por ${pro} x ${contra}`
      : pro < contra ? `Jogo grande: ${adv.nome} vence ${CAREER.clubName} por ${contra} x ${pro}`
      : `Jogo grande: ${CAREER.clubName} e ${adv.nome} empatam em ${pro} x ${contra}`;
    const ret = retrospecto(CAREER.matchLog, adv.id);
    out.push(comResumo({ type: "jogo_grande", mine: true, texto },
      `${CAREER.clubName} ${pro} x ${contra} ${adv.nome}.${ret.jogos ? ` Retrospecto na sua carreira: ${ret.v} vitória${ret.v === 1 ? "" : "s"}, ${ret.e} empate${ret.e === 1 ? "" : "s"} e ${ret.d} derrota${ret.d === 1 ? "" : "s"} em ${ret.jogos} jogo${ret.jogos === 1 ? "" : "s"}.` : ""}`));
  }
  CAREER.rivalidades = CAREER.rivalidades || {};
  const id = String(adv.id);
  const riv = !CAREER.rivalidades[id] && rivalidade(CAREER.matchLog, id);
  if (riv) {
    CAREER.rivalidades[id] = { desde: CAREER.seasonYear, lado: riv.lado };
    out.push(comResumo({ type: "rivalidade", mine: true, texto: riv.lado === "voce"
      ? `Nasce uma rivalidade: ${CAREER.clubName} tem ${riv.v} vitórias contra ${riv.d} de ${adv.nome}`
      : `Nasce uma rivalidade: ${adv.nome} tem ${riv.d} vitórias contra ${riv.v} de ${CAREER.clubName}` },
      `Em ${riv.jogos} jogos: ${riv.v} vitória${riv.v === 1 ? "" : "s"} suas, ${riv.e} empate${riv.e === 1 ? "" : "s"} e ${riv.d} derrota${riv.d === 1 ? "" : "s"}; ${riv.golsPro} gols marcados e ${riv.golsContra} sofridos.`));
  }
  return out;
}
