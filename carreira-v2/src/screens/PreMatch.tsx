// CAP04-T01 — Pré-jogo (referencias_anteriores/pre_jogo.png).
// Confronto, titulares (campo só leitura, com nome — decisão de 01/11),
// avisos da confirmação atual como linhas de alerta e "Iniciar partida", que
// abre a Partida da v2 (A4). ESCALACAO-ORG (06/12): "Editar" no título da
// escalação (e o toque no campinho) abre a Escalação. ESCALACAO-AUTO (06/12):
// "Escalar automaticamente" (os melhores de cada posição pelo overall) fica
// sempre à mostra; com pendência, vira o botão principal.
import { useRef, useState } from "react";
import type { PreMatchModel } from "../domain/prematch.ts";
import { Crest, Wordmark } from "../ui/components.tsx";
import { IconAlert, IconArrow, IconBack, IconChevron, IconUsers } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import { PitchPlayers } from "../ui/pitch.tsx";
import "./home.css";
import "./lineup.css";
import "./prematch.css";

export function PreMatch({ m, myId, onAutoLineup }: { m: PreMatchModel; myId: string; onAutoLineup: () => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inFlight = useRef(false);
  const auto = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setErr(null);
    try { setErr(await onAutoLineup()); } finally { inFlight.current = false; setBusy(false); }
  };
  const opp = m.next ? (String(m.next.home.id) === String(myId) ? m.next.away : m.next.home) : null;
  const back = () => goBack(`${BASE}/`);
  return (
    <div className="pm">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={back} aria-label="Voltar"><IconBack /></button>
        <Wordmark />
        <span className="sub-head-ctx">Pré-jogo</span>
      </header>

      <h1 className="screen-title">É hora de jogar.</h1>
      <p className="screen-sub">{m.subtitle}</p>

      <section className="home-match pm-match" aria-label="Confronto">
        <div className="home-match-photo" aria-hidden="true" />
        {m.next ? (
          <div className="home-match-body">
            <div className="home-teams">
              <span className="home-team"><Crest team={m.next.home} size={56} /><b>{m.next.home.name}</b></span>
              <span className="home-vs" aria-label="contra">×</span>
              <span className="home-team"><Crest team={m.next.away} size={56} /><b>{m.next.away.name}</b></span>
            </div>
            {m.next.date && <p className="home-date">{m.next.date}</p>}
          </div>
        ) : (
          <div className="home-match-body home-match-empty"><p className="home-date">Sem jogo do seu clube nesta rodada</p></div>
        )}
      </section>

      <div className="pm-lineup-head">
        <h2 className="kicker-caps">Sua escalação</h2>
        <span className="pm-formation" aria-label={`Formação ${m.formation}`}>{m.formation.split("").join(" ")}</span>
        <Link className="pm-edit" to={`${BASE}/escalacao`}>Editar<IconChevron className="pm-edit-chev" /></Link>
      </div>
      <Link className="pm-pitch-link" to={`${BASE}/escalacao`} aria-label={`Editar escalação, formação ${m.formation}`}>
        <section className="lu-pitch pm-pitch" aria-hidden="true">
          <PitchPlayers rows={m.rows} ovr={false} />
        </section>
      </Link>

      {m.blocked.length > 0 && (
        <section className="lu-issues pm-blocked" role="status" aria-labelledby="pm-blocked-t">
          <h2 className="kicker-caps" id="pm-blocked-t">Complete a escalação para jogar</h2>
          <ul>{m.blocked.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="lu-issues-hint">A partida só começa com 11 titulares (com um goleiro) e 11 reservas (com um goleiro), todos disponíveis. "Escalar automaticamente" escala os melhores de cada posição pelo overall.</p>
        </section>
      )}

      <div className="pm-foot">
        {err && <p className="pm-blocked-err" role="alert">{err}</p>}
        <nav aria-label="Ações">
          {m.blocked.length === 0 && (
            <button type="button" className="row pm-auto" aria-disabled={busy || undefined} onClick={auto}>
              <IconUsers className="row-icon" />
              <span className="row-body"><span className="row-title">{busy ? "Escalando…" : "Escalar automaticamente"}</span><span className="row-sub">Os melhores de cada posição pelo overall</span></span>
              <IconChevron className="row-chevron" />
            </button>
          )}
          {m.alerts.map((a) => (
            <Link key={a.id} className="row" to={`${BASE}/escalacao`}>
              <IconAlert className="row-icon" />
              <span className="row-body"><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          ))}
          {opp && (
            // SEMANA-001 (R07): análise do adversário, regras e sugestão da comissão.
            <Link className="row" to={`${BASE}/preparacao`}>
              <span className="row-body"><span className="row-title">Preparação</span><span className="row-sub">Adversário, regras do jogo e sugestão da comissão</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          {opp && (
            <Link className="row" to={`${BASE}/retrospecto?id=${encodeURIComponent(String(opp.id))}`}>
              <span className="row-body"><span className="row-title">Histórico do duelo</span><span className="row-sub">Seus jogos contra o {opp.name} nesta carreira</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
        </nav>
        {m.blocked.length > 0
          ? <button type="button" className="cta pm-cta" aria-disabled={busy || undefined} onClick={auto}>{busy ? "Escalando…" : "Escalar automaticamente"}</button>
          : <Link className="cta pm-cta" to={`${BASE}/partida?iniciar=1`}>Iniciar partida<IconArrow className="cta-arrow" /></Link>}
        <button type="button" className="text-btn" onClick={back}>Voltar</button>
      </div>
    </div>
  );
}
