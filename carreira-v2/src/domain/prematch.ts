// Pré-jogo (CAP04-T01) — o que a confirmação atual mostra antes do jogo
// (legado: renderPreMatchConfirm), com a composição da prancha. Só
// leitura: "Iniciar partida" roda o jogo na versão atual (goToMatch).
import type { Career, Team } from "./types.ts";
import { competitionName, buildHome, matchDay } from "./home.ts";
import { buildLineup, currentLineup, shortName, type LineupModel } from "./lineup.ts";
import { RESERVAS, TITULARES, disponivel, validarEscalacao } from "../../../public/js/motor/escalacao.js";
import { avisoAdversarioMotivado } from "../../../public/js/motor/partida.js";

export interface PreMatchAlert { id: "incompleta" | "indisponivel" | "rodizio" | "motivado"; title: string; sub: string }
export interface PreMatchModel {
  available: boolean; // false = não é semana de jogo da liga (a rota volta ao Início)
  subtitle: string;
  next: null | { home: Team; away: Team; date: string | null };
  formation: string;
  rows: LineupModel["rows"];
  alerts: PreMatchAlert[];
  // Decisão do Murilo (12/11/2026): com pendência na escalação (11 + 11,
  // todos disponíveis, goleiro titular e no banco) a partida não começa.
  // Textos das pendências; vazio = pode começar.
  blocked: string[];
  // AUDITORIA-TELAS-006 (TL-019, referência do Pré-jogo PRE-02/03/05/06):
  // contadores, aviso curto e a ação que resolve só o problema existente.
  starters: { count: number; ok: boolean; why: string | null };
  bench: { count: number; ok: boolean; why: string | null; goalkeeper: boolean };
  issue: null | { title: string; lines: string[] };
  // "completar-banco": titulares válidos, banco não. "completar-escalacao":
  // titulares com problema. "iniciar": tudo válido.
  action: "iniciar" | "completar-banco" | "completar-escalacao";
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function buildPreMatch(career: Career, teamById: (id: string | number) => Team): PreMatchModel {
  const home = buildHome(career, teamById);
  const round = career.currentRound;
  const lineup = buildLineup(career);
  const comp = competitionName(career);
  const me = String(career.clubId);
  const fx = (career.schedule[round] || []).find((m) => String(m.home) === me || String(m.away) === me);
  const alerts: PreMatchAlert[] = [];

  // Mesmos avisos da confirmação atual, mesmos critérios.
  const { starters } = currentLineup(career);
  const filled = starters.filter(Boolean).length;
  if (filled < 11) alerts.push({ id: "incompleta", title: "Escalação incompleta", sub: `${filled}/11 titulares definidos — complete para jogar.` });
  const out = lineup.rows.flat().filter((s) => s.player && s.out).map((s) => `${shortName(s.player!.name)} (${s.out!.toLowerCase()})`);
  if (out.length) alerts.push({ id: "indisponivel", title: out.length > 1 ? "Titulares indisponíveis" : "Titular indisponível", sub: out.join(", ") });
  const week = career.calendar?.weeks?.[career.calendar.idx];
  // SERIED-001: na semana da preliminar da Copa, só joga 2 vezes quem está nela.
  const cup = career.cup;
  const foraDaPreliminar = !!cup?.prelim && week?.r === (cup.prelim.round || 1) && !(cup.ties?.prelim || []).some((t) => String(t.home) === me || String(t.away) === me);
  if (week && week.c && !foraDaPreliminar) {
    const squad = career.squad || [];
    const tired = starters.map((id) => (id ? squad.find((p) => p.id === id) : undefined)).filter((p): p is NonNullable<typeof p> => !!p && (p.condition == null ? 100 : p.condition) < 75);
    alerts.push({
      id: "rodizio", title: "Semana de 2 jogos",
      sub: tired.length ? `Copa do Brasil na quarta. Titulares cansados: ${tired.map((p) => `${shortName(p.name)} (${Math.round(p.condition!)}%)`).join(", ")} — considere rodar o elenco.` : "Copa do Brasil na quarta. Titulares em boa condição.",
    });
  }

  // AVISO-MOTIVADO (decisão do Murilo, 14/11): o bônus do adversário contra a
  // sequência de invencibilidade (só no Brasileirão, que é o jogo do Pré-jogo)
  // aparece antes da partida, com o texto do motor (CLAUDE.md §45).
  const motivado = avisoAdversarioMotivado(career.currentUnbeatenStreak || 0);
  if (motivado) alerts.push({ id: "motivado", title: motivado.titulo, sub: motivado.detalhe });

  // Validação real do motor (a mesma do início da partida).
  const cur = currentLineup(career);
  const squad = career.squad || [];
  const byId = new Map(squad.map((p) => [p.id, p]));
  const v = validarEscalacao(cur, squad, round);
  const tipos = new Set(v.pendencias.map((p) => p.tipo as string));
  const gk = (id: string | null | undefined) => { const p = id ? byId.get(id) : undefined; return !!p && p.group === "G" && disponivel(p, round); };
  const nome = (id: string) => { const p = byId.get(id); return p ? shortName(p.name) : "atleta"; };
  const motivo = (id: string) => { const p = byId.get(id); return p && p.status === "suspenso" ? "suspenso" : "lesionado"; };
  const st = cur.starters.filter(Boolean) as string[];
  const startersOk = !["titulares-incompletos", "sem-goleiro-titular", "titular-indisponivel", "repetido", "fora-do-elenco"].some((t) => tipos.has(t));
  const benchHasGk = cur.bench.some(gk);
  const benchOk = !["banco-incompleto", "banco-sem-goleiro", "reserva-indisponivel"].some((t) => tipos.has(t)) && !tipos.has("repetido") && !tipos.has("fora-do-elenco");
  const lines: string[] = [];
  // Titulares.
  const faltaT = TITULARES - st.length;
  if (faltaT > 0) lines.push(`${faltaT === 1 ? "Falta" : "Faltam"} ${plural(faltaT, "titular", "titulares")}${tipos.has("sem-goleiro-titular") ? ", sendo 1 goleiro" : ""}.`);
  else if (tipos.has("sem-goleiro-titular")) lines.push("Os titulares estão sem goleiro disponível.");
  for (const pd of v.pendencias) if (pd.tipo === "titular-indisponivel") lines.push(`Titular fora: ${pd.ids.map((id) => `${nome(id)} (${motivo(id)})`).join(", ")}.`);
  // Banco: falta de vaga e falta de goleiro numa frase só.
  const faltaR = RESERVAS - cur.bench.length;
  if (faltaR > 0) lines.push(`${faltaR === 1 ? "Falta" : "Faltam"} ${plural(faltaR, "reserva", "reservas")}${!benchHasGk ? ", sendo 1 goleiro" : ""}.`);
  else if (!benchHasGk) lines.push("Substitua 1 reserva por um goleiro disponível.");
  for (const pd of v.pendencias) if (pd.tipo === "reserva-indisponivel") lines.push(`Reserva fora: ${pd.ids.map((id) => `${nome(id)} (${motivo(id)})`).join(", ")}.`);
  for (const pd of v.pendencias) if (pd.tipo === "repetido" || pd.tipo === "fora-do-elenco" || (pd.tipo as string) === "estrangeiros") lines.push(pd.mensagem);
  const incompleta = faltaT > 0 || faltaR > 0 || tipos.has("sem-goleiro-titular") || tipos.has("banco-sem-goleiro");
  const whyT = startersOk ? null : faltaT > 0 ? `faltam ${faltaT}` : tipos.has("sem-goleiro-titular") ? "sem goleiro" : "com pendência";
  const whyR = benchOk ? null : !benchHasGk ? "sem goleiro reserva" : faltaR > 0 ? `faltam ${faltaR}` : "com pendência";

  return {
    available: home.state === "match",
    subtitle: `${comp} · Rodada ${round}`,
    next: fx ? { home: teamById(fx.home), away: teamById(fx.away), date: matchDay(career, round) } : null,
    formation: lineup.formation,
    rows: lineup.rows,
    alerts: alerts.filter((a) => a.id === "rodizio" || a.id === "motivado"),
    blocked: v.pendencias.map((p) => p.mensagem),
    starters: { count: st.length, ok: startersOk, why: whyT },
    bench: { count: cur.bench.length, ok: benchOk, why: whyR, goalkeeper: benchHasGk },
    issue: v.valida ? null : { title: incompleta ? "Escalação incompleta" : "Escalação com pendência", lines: lines.length ? lines : v.pendencias.map((p) => p.mensagem) },
    action: v.valida ? "iniciar" : startersOk ? "completar-banco" : "completar-escalacao",
  };
}
