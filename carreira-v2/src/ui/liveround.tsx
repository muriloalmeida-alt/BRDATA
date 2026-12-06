// AOVIVO-TABELA (05/12/2026) — "Rodada ao vivo": folha por cima da partida
// (o jogo segue correndo) com o placar parcial dos outros jogos e a
// classificação com os placares do momento (domain/liveround.ts). Abre pelo
// botão "Rodada" da partida e pelo menu de Ajustes. Só em jogo do campeonato.
import { useEffect, useState } from "react";
import type { MatchSnapshot } from "../adapters/match.ts";
import type { Team } from "../domain/types.ts";
import { buildLiveRound, liveMinuteOf } from "../domain/liveround.ts";
import { Sheet } from "./dialog.tsx";
import { Crest } from "./components.tsx";

export function LiveRoundSheet({ snap, gh, ga, myId, competitionId, competitionName, teamById, onClose }: {
  snap: MatchSnapshot; gh: number; ga: number; myId: string; competitionId: string; competitionName: string;
  teamById: (id: string | number) => Team; onClose: () => void;
}) {
  const running = snap.fase === "jogando";
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick((n) => n + 1), 250); // o mesmo ritmo do relógio do placar (LiveMinute)
    return () => clearInterval(id);
  }, [running]);
  const r = snap.rodadaAoVivo;
  if (!r || !snap.mandante || !snap.visitante) return null;
  const minute = snap.fase === "encerrada" ? 90 : liveMinuteOf(snap, Date.now());
  const m = buildLiveRound(r, minute, { home: snap.mandante.id, away: snap.visitante.id, gh, ga }, myId, teamById, competitionId);
  const label = snap.fase === "intervalo" ? "Intervalo" : m.started ? `${m.minute}’` : "Antes do apito";
  return (
    <Sheet labelledBy="lr-t" onDismiss={onClose} className="lr">
      <h2 id="lr-t" className="sheet-title">Rodada ao vivo</h2>
      <p className="lr-sub">{competitionName}{snap.rodada ? ` · Rodada ${snap.rodada}` : ""} · <b>{label}</b></p>
      <div className="lr-body">
        <section aria-labelledby="lr-jogos">
          <h3 className="kicker-caps" id="lr-jogos">Jogos da rodada</h3>
          <ul className="tb-res-list lr-games">
            {m.games.map((g, i) => (
              <li key={i} className={`tb-res${g.mine ? " is-me" : ""}`} aria-label={`${g.home.name} ${g.gh} a ${g.ga} ${g.away.name}`}>
                <span className="tb-res-team tb-res-team--home"><span className="tb-name">{g.home.name}</span><Crest team={g.home} size={24} /></span>
                <span className="tb-score" aria-hidden="true">{g.gh} - {g.ga}</span>
                <span className="tb-res-team"><Crest team={g.away} size={24} /><span className="tb-name">{g.away.name}</span></span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="lr-tab">
          <h3 className="kicker-caps" id="lr-tab">Classificação ao vivo</h3>
          <div className="tb-table lr-table" role="table" aria-labelledby="lr-tab">
            <div className="tb-head lr-row" role="row">
              <span role="columnheader">#</span><span role="columnheader">Clube</span>
              <span role="columnheader" className="tb-num" aria-label="Jogos">J</span>
              <span role="columnheader" className="tb-num" aria-label="Saldo de gols">SG</span>
              <span role="columnheader" className="tb-num" aria-label="Pontos">P</span>
            </div>
            {m.rows.map((t) => (
              <div key={String(t.team.id)} className={`tb-row lr-row${t.mine ? " is-me" : ""}`} role="row"
                aria-label={`${t.pos}º ${t.team.name}, ${t.pts} pontos${t.move > 0 ? `, subiu ${t.move}` : t.move < 0 ? `, caiu ${-t.move}` : ""}`}>
                <span className={`tb-pos${t.zone ? ` tb-zone tb-zone--${t.zone}` : ""}`} role="cell">{t.pos}</span>
                <span className="tb-club" role="cell">
                  <Crest team={t.team} size={22} /><span className="tb-name">{t.team.name}</span>
                  {t.move !== 0 && <span className={`lr-move ${t.move > 0 ? "is-up" : "is-down"}`} aria-hidden="true">{t.move > 0 ? `▲${t.move}` : `▼${-t.move}`}</span>}
                </span>
                <span className="tb-num" role="cell">{t.j}</span>
                <span className="tb-num" role="cell">{t.sg > 0 ? `+${t.sg}` : t.sg}</span>
                <span className="tb-num lr-pts" role="cell">{t.pts}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <button type="button" className="cta" data-autofocus onClick={onClose}>Voltar ao jogo</button>
    </Sheet>
  );
}
