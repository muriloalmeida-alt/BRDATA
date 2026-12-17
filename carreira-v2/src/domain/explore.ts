// SEMANA-001 (R08): Explorar (busca global) e página do clube. Só leitura
// do save: o seu elenco, os elencos guardados dos outros clubes, as tabelas
// e o registro de transferências.
import type { Career, Player, Team } from "./types.ts";
import { competitionName, moneyShort, sortedStandings } from "./home.ts";
import { shortName } from "./lineup.ts";
import { sortRows } from "../../../public/js/motor/tabela.js";
import { treinadorDaCpu } from "../../../public/js/motor/bastidores.js";

const SIGLA: Record<string, string> = { G: "GOL", D: "DEF", M: "MEI", F: "ATA" };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const SEARCH_MIN = 2;
export const SEARCH_LIMIT = 12;

export interface ExplorePlayer { id: string; name: string; clubId: string; club: string; sub: string; to: string }
export interface ExploreClub { id: string; name: string; sub: string; to: string }
export interface ExploreComp { id: string; name: string; sub: string; to: string }

const playerSub = (p: Player, club: string) => [club, SIGLA[p.group], p.age != null ? `${p.age} anos` : null].filter(Boolean).join(" · ");
const atletaTo = (id: string | number) => `/atleta?id=${encodeURIComponent(String(id))}`;
export const clubTo = (id: string | number) => `/clube-ver?id=${encodeURIComponent(String(id))}`;

// Clubes conhecidos pelo save: tabela da sua divisão, outras divisões e elencos guardados.
export function knownClubIds(career: Career): string[] {
  const ids = new Set<string>([String(career.clubId)]);
  Object.keys(career.standings || {}).forEach((id) => ids.add(id));
  Object.values(career.otherDivisions || {}).forEach((d) => Object.keys(d.standings || {}).forEach((id) => ids.add(id)));
  Object.keys(career.leagueSquads || {}).forEach((id) => ids.add(id));
  return [...ids];
}
function* allPlayers(career: Career): Generator<{ p: Player; clubId: string }> {
  for (const p of career.squad || []) yield { p, clubId: String(career.clubId) };
  for (const [cid, sq] of Object.entries(career.leagueSquads || {})) {
    if (cid === String(career.clubId)) continue;
    for (const p of (sq as Player[]) || []) yield { p, clubId: cid };
  }
}

export function competitions(career: Career): ExploreComp[] {
  const out: ExploreComp[] = [{ id: "liga", name: competitionName(career), sub: `Rodada ${career.currentRound} · classificação`, to: "/tabela" }];
  if (career.cup) out.push({ id: "copa", name: "Copa", sub: "Chave e jogos", to: "/copa" });
  out.push({ id: "estatisticas", name: "Estatísticas", sub: "Artilharia e números do campeonato", to: "/estatisticas?escopo=campeonato" });
  out.push({ id: "premiacoes", name: "Premiações", sub: "Campeões e melhores da temporada", to: "/premiacoes" });
  return out;
}

export function search(career: Career, teamById: (id: string | number) => Team, q: string) {
  const t = norm(q.trim());
  if (t.length < SEARCH_MIN) return null;
  const players: ExplorePlayer[] = [];
  for (const { p, clubId } of allPlayers(career)) {
    if (!norm(p.name || "").includes(t)) continue;
    const club = teamById(clubId).name;
    players.push({ id: String(p.id), name: shortName(p.name), clubId, club, sub: playerSub(p, club), to: atletaTo(p.id) });
    if (players.length >= SEARCH_LIMIT) break;
  }
  const clubs: ExploreClub[] = knownClubIds(career)
    .map((id) => ({ id, team: teamById(id) }))
    .filter(({ team }) => norm(team.name || "").includes(t))
    .slice(0, SEARCH_LIMIT)
    .map(({ id, team }) => ({ id, name: team.name, sub: id === String(career.clubId) ? "Seu clube" : "Clube", to: clubTo(id) }));
  const comps = competitions(career).filter((c) => norm(c.name).includes(t));
  return { players, clubs, comps, empty: !players.length && !clubs.length && !comps.length };
}

// Sem busca: destaques (artilheiros da liga, senão os melhores), seu clube e
// o próximo/último adversário, e o topo da tabela.
export function exploreHome(career: Career, teamById: (id: string | number) => Team) {
  const me = String(career.clubId);
  const ligaIds = new Set(Object.keys(career.standings || {}));
  const pool = [...allPlayers(career)].filter(({ clubId }) => ligaIds.has(clubId));
  const byGoals = pool.filter(({ p }) => (p.goalsSeason || 0) > 0).sort((a, b) => (b.p.goalsSeason || 0) - (a.p.goalsSeason || 0) || b.p.overall - a.p.overall);
  const top = (byGoals.length >= 2 ? byGoals : pool.slice().sort((a, b) => b.p.overall - a.p.overall)).slice(0, 3);
  const highlights: ExplorePlayer[] = top.map(({ p, clubId }) => {
    const club = teamById(clubId).name;
    return { id: String(p.id), name: shortName(p.name), clubId, club, sub: byGoals.length >= 2 ? `${club} · ${p.goalsSeason} ${(p.goalsSeason || 0) === 1 ? "gol" : "gols"}` : playerSub(p, club), to: atletaTo(p.id) };
  });
  const round = career.currentRound;
  const fx = (career.schedule?.[round] || []).find((m) => String(m.home) === me || String(m.away) === me);
  const opp = fx ? String(String(fx.home) === me ? fx.away : fx.home) : null;
  const clubs: ExploreClub[] = [{ id: me, name: teamById(me).name, sub: "Seu clube", to: clubTo(me) }];
  if (opp) clubs.push({ id: opp, name: teamById(opp).name, sub: "Próximo adversário", to: clubTo(opp) });
  const table = sortedStandings(career).slice(0, 3).map((r, i) => ({ pos: i + 1, id: String(r.id), name: teamById(r.id).name, pts: r.pts, sg: r.sg, mine: String(r.id) === me }));
  return { highlights, clubs, table, tableTitle: `${competitionName(career)} · Rodada ${Math.max(1, round - 1)}`, comps: competitions(career) };
}

// Página do clube: números, elenco, transferências, jogos e confrontos.
export function buildClubPage(career: Career, teamById: (id: string | number) => Team, id: string) {
  const me = String(career.clubId);
  const mine = id === me;
  const team = teamById(id);
  const squad = mine ? career.squad || [] : ((career.leagueSquads || {})[id] as Player[] | undefined) || [];
  let pos: number | null = null, where = competitionName(career);
  const rows = sortedStandings(career);
  const i = rows.findIndex((r) => String(r.id) === id);
  if (i >= 0) pos = i + 1;
  else for (const [div, d] of Object.entries(career.otherDivisions || {})) {
    const k = sortRows(d.standings || {}).findIndex((r: { id: string | number }) => String(r.id) === id);
    if (k >= 0) { pos = k + 1; where = competitionName(career, div); break; }
  }
  const name = team.name || "";
  const logs = (career.transferLog || []).filter((l) => mine ? /^Você /.test(l.text) : l.text.includes(name));
  const entradas = logs.filter((l) => mine ? /^Você (contratou|acionou a cláusula e comprou|pegou)/.test(l.text) : new RegExp(`(para o|ao) ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(l.text)).length;
  const saidas = logs.filter((l) => mine ? /^Você (vendeu|emprestou)/.test(l.text) : new RegExp(`(do|da) ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(l.text)).length;
  const value = squad.reduce((t, p) => t + (p.value || 0), 0);
  // LACUNAS-001 (G7e/f): o técnico do clube da CPU e a rivalidade com você.
  const t = mine ? null : treinadorDaCpu(career, id);
  const riv = mine ? null : ((career as { rivalidades?: Record<string, { desde: number; lado: string }> }).rivalidades || {})[id] || null;
  const coach = t ? {
    name: t.nome, style: t.estilo.texto,
    record: t.retrospecto.jogos ? `Contra você: ${t.retrospecto.v}V ${t.retrospecto.e}E ${t.retrospecto.d}D (${t.retrospecto.golsPro} x ${t.retrospecto.golsContra} nos gols)` : "Ainda não enfrentou você",
    rivalry: riv ? `Rival desde ${riv.desde}` : null,
  } : null;
  return {
    id, name, mine, crest: team, coach,
    sub: mine ? "Seu clube" : pos ? `${where}` : "Clube",
    stats: [
      { label: "Atletas", value: squad.length ? String(squad.length) : "—" },
      { label: mine || pos ? where.split(" ")[0] : "Posição", value: pos ? `${pos}º` : "—" },
      mine ? { label: "Caixa", value: moneyShort(career.finances?.cash ?? 0) } : { label: "Elenco", value: value ? moneyShort(value) : "—" },
    ],
    rows: [
      { id: "elenco", title: mine ? "Elenco e comissão" : "Elenco", sub: squad.length ? `${squad.length} atletas` : "Elenco não carregado", to: mine ? "/elenco" : `/clube-elenco?id=${encodeURIComponent(id)}` },
      { id: "transferencias", title: "Transferências", sub: `${entradas} ${entradas === 1 ? "entrada" : "entradas"} · ${saidas} ${saidas === 1 ? "saída" : "saídas"}`, to: mine ? "/mercado/historico" : "/mercado" },
      { id: "jogos", title: mine ? "Jogos e calendário" : "Classificação", sub: pos ? `${where} · ${pos}º lugar` : where, to: mine ? "/calendario" : "/tabela" },
      ...(mine ? [] : [{ id: "confrontos", title: "Histórico de confrontos", sub: "Seus jogos contra eles", to: `/retrospecto?id=${encodeURIComponent(id)}&volta=${encodeURIComponent(clubTo(id))}` }]),
    ],
  };
}
