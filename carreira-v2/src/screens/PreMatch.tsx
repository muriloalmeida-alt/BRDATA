// CAP04-T01 — Pré-jogo. AUDITORIA-TELAS-006 (TL-019, referência
// TL_Manager_Pre_Jogo_Claude.md): cabeçalho da Home, "Pré-jogo" com Voltar
// e o confronto; aviso curto só com as pendências reais; contadores de
// titulares e reservas; campo da formação real (toque edita); linha do
// banco; semana, preparação e histórico em linhas compactas; embaixo, a
// ação que resolve só o problema existente ("Completar banco" mantém os
// titulares; "Completar escalação" corrige só as vagas com problema;
// "Iniciar partida" quando tudo está válido) e "Escalar automaticamente"
// como ação secundária (refaz tudo pelos melhores de cada posição).
import { useRef, useState } from "react";
import type { PreMatchModel } from "../domain/prematch.ts";
import { Crest, Wordmark } from "../ui/components.tsx";
import { IconAlert, IconArrow, IconBack, IconCalendar, IconCheck, IconChevron, IconList, IconUsers, IconSwap } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import { PitchPlayers } from "../ui/pitch.tsx";
import "./home.css";
import "./lineup.css";
import "./prematch.css";

type Done = { error: string | null; valid: boolean };
export function PreMatch({ m, myId, onAutoLineup, onComplete }: {
  m: PreMatchModel; myId: string; onAutoLineup: () => Promise<string | null>; onComplete: () => Promise<Done>;
}) {
  const [busy, setBusy] = useState<null | "auto" | "completar">(null);
  const [err, setErr] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const inFlight = useRef(false);
  const run = async (kind: "auto" | "completar") => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(kind); setErr(null);
    try {
      if (kind === "auto") { const e = await onAutoLineup(); setErr(e); setStuck(!!e); }
      else { const r = await onComplete(); setErr(r.error); setStuck(!r.valid && !!r.error); }
    } finally { inFlight.current = false; setBusy(null); }
  };
  const mine = m.next ? (String(m.next.home.id) === String(myId) ? m.next.home : m.next.away) : null;
  const opp = m.next ? (String(m.next.home.id) === String(myId) ? m.next.away : m.next.home) : null;
  const back = () => goBack(`${BASE}/`);
  const ready = m.action === "iniciar";
  const label = m.action === "completar-banco" ? "Completar banco" : "Completar escalação";
  return (
    <div className="pm tl">
      <header className="home-head pm-head">
        <Wordmark />
        {mine && <Link className="home-club" to={`${BASE}/clube`} aria-label={`${mine.name}. Ver clube`}><Crest team={mine} size={30} /></Link>}
      </header>

      <div className="pm-titlerow">
        <h1 className="pm-title">Pré-jogo</h1>
        <button type="button" className="pm-back" onClick={back}><IconBack className="pm-back-ico" />Voltar</button>
      </div>
      <section className="pm-match" aria-label="Confronto">
        {m.next ? (<>
          <p className="pm-vs">
            <span className="home-team"><Crest team={m.next.home} size={20} /><b>{m.next.home.name}</b></span>
            <span className="pm-x" aria-label="contra">×</span>
            <span className="home-team"><Crest team={m.next.away} size={20} /><b>{m.next.away.name}</b></span>
          </p>
          <p className="home-date">{[m.subtitle, m.next.date].filter(Boolean).join(" · ")}</p>
        </>) : <p className="home-date">Sem jogo do seu clube nesta rodada</p>}
      </section>

      {m.issue && (
        <section className="pm-issue" role="status" aria-labelledby="pm-blocked-t">
          <IconAlert className="pm-issue-ico" />
          <div className="pm-issue-body">
            <h2 className="pm-issue-t" id="pm-blocked-t">{m.issue.title}</h2>
            <ul className="pm-blocked">{m.issue.lines.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </section>
      )}

      <div className="pm-counts">
        <Link className={`pm-count${m.starters.ok ? " is-ok" : " is-warn"}`} to={`${BASE}/escalacao`} aria-label={`Titulares ${m.starters.count} de 11${m.starters.why ? `, ${m.starters.why}` : ", completo"}. Editar`}>
          <span className="pm-count-l">Titulares</span>
          <span className="pm-count-v">{m.starters.count}/11{m.starters.ok ? <IconCheck className="pm-count-ico" /> : <IconAlert className="pm-count-ico" />}</span>
          {m.starters.why && <span className="pm-count-why">{m.starters.why}</span>}
        </Link>
        <Link className={`pm-count${m.bench.ok ? " is-ok" : " is-warn"}`} to={`${BASE}/escalacao#banco`} aria-label={`Reservas ${m.bench.count} de 11${m.bench.why ? `, ${m.bench.why}` : ", completo"}. Editar`}>
          <span className="pm-count-l">Reservas</span>
          <span className="pm-count-v">{m.bench.count}/11{m.bench.ok ? <IconCheck className="pm-count-ico" /> : <IconAlert className="pm-count-ico" />}</span>
          {m.bench.why && <span className="pm-count-why">{m.bench.why}</span>}
        </Link>
      </div>

      <div className="pm-lineup-head">
        <h2 className="pm-sec">Escalação titular <span className="pm-formation" aria-label={`Formação ${m.formation}`}>{m.formation}</span></h2>
        <Link className="pm-edit" to={`${BASE}/escalacao`}>Editar escalação<IconChevron className="pm-edit-chev" /></Link>
      </div>
      <Link className="pm-pitch-link" to={`${BASE}/escalacao`} aria-label={`Editar escalação, formação ${m.formation}`}>
        <section className="lu-pitch pm-pitch" aria-hidden="true">
          <PitchPlayers rows={m.rows} ovr={false} />
        </section>
      </Link>

      <nav className="pm-rows" aria-label="Preparação">
        <Link className="row" to={`${BASE}/escalacao#banco`}>
          <IconUsers className="row-icon" />
          <span className="row-body"><span className="row-title">Banco de reservas</span><span className="row-sub">{m.bench.count === 1 ? "1 atleta" : `${m.bench.count} atletas`}{m.bench.goalkeeper ? "" : " · sem goleiro reserva"}</span></span>
          <IconChevron className="row-chevron" />
        </Link>
        {m.alerts.map((a) => (
          <div key={a.id} className="row pm-info">
            {a.id === "rodizio" ? <IconCalendar className="row-icon" /> : <IconAlert className="row-icon" />}
            <span className="row-body"><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></span>
          </div>
        ))}
        {opp && (
          // SEMANA-001 (R07): análise do adversário, regras e sugestão da comissão.
          <Link className="row" to={`${BASE}/preparacao`}>
            <IconList className="row-icon" />
            <span className="row-body"><span className="row-title">Preparação</span><span className="row-sub">Adversário, regras e comissão</span></span>
            <IconChevron className="row-chevron" />
          </Link>
        )}
        {opp && (
          <Link className="row" to={`${BASE}/retrospecto?id=${encodeURIComponent(String(opp.id))}`}>
            <IconSwap className="row-icon" />
            <span className="row-body"><span className="row-title">Histórico do duelo</span><span className="row-sub">Jogos contra o {opp.name}</span></span>
            <IconChevron className="row-chevron" />
          </Link>
        )}
      </nav>

      <div className="pm-foot">
        {err && <p className="pm-blocked-err" role="alert">{err}</p>}
        {ready
          ? <Link className="cta pm-cta" to={`${BASE}/partida?iniciar=1`}>Iniciar partida<IconArrow className="cta-arrow" /></Link>
          : stuck
            ? <Link className="cta pm-cta pm-cta--elenco" to={`${BASE}/elenco`}>Ver elenco<IconArrow className="cta-arrow" /></Link>
            : <button type="button" className="cta pm-cta" aria-busy={busy === "completar" || undefined} aria-disabled={!!busy || undefined} onClick={() => run("completar")}>{busy === "completar" ? "Completando…" : label}<IconArrow className="cta-arrow" /></button>}
        <button type="button" className="pm-auto" aria-busy={busy === "auto" || undefined} aria-disabled={!!busy || undefined} onClick={() => run("auto")}>
          <IconUsers className="pm-auto-ico" />{busy === "auto" ? "Escalando…" : "Escalar automaticamente"}
        </button>
        {!ready && <p className="pm-lock">Início da partida bloqueado até a escalação ficar completa.</p>}
      </div>
    </div>
  );
}
