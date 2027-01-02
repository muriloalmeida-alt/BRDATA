// CAP03-T01 — Escalação (referencias_anteriores/escalacao.png).
// Campo com a formação real, banco completo, troca de formação (grava na
// hora, como no legado) e toque no jogador → "Quem entra?". Fase 6: "Tática e
// instruções" abre a tática da v2 e "Escalar automaticamente" (com
// confirmação) usa a mesma escalação automática do jogo.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { POSTURES, type PostureId } from "../domain/posture.ts";
import { FORMATIONS, FORMATION_IDS, shortName, tiredStarter, type LineupModel, type PitchSlot } from "../domain/lineup.ts";
import * as taticafases from "../../../public/js/motor/taticafases.js";
import { PitchPlayers } from "../ui/pitch.tsx";
import type { HomeModel } from "../domain/home.ts";
import { CtaLink, Jersey, TabBar, Wordmark, camisaAria, shirtValue } from "../ui/components.tsx";
import { IconArrow, IconBack, IconCheck, IconChevron, IconDown } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import { Sheet } from "../ui/dialog.tsx";
import "./lineup.css";

// Folha de formação (AUD-04): diálogo da ui/dialog.tsx e radiogroup com
// foco "roving" — só a opção marcada entra no Tab; as setas (↑↓←→, Home,
// End) movem o foco entre as opções e Enter/Espaço escolhe. As setas não
// escolhem sozinhas porque escolher grava na hora (como no legado): passar
// por 13 formações não pode virar 13 gravações. Durante a gravação a folha
// não fecha por Escape nem pelo fundo.
function FormationSheet({ current, busy, error, onPick, onClose }: { current: string; busy: boolean; error: string | null; onPick: (f: string) => void; onClose: () => void }) {
  const [focusIdx, setFocusIdx] = useState(Math.max(0, FORMATION_IDS.indexOf(current)));
  const opts = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number) => {
    const n = FORMATION_IDS.length;
    const next = ((i % n) + n) % n;
    setFocusIdx(next);
    opts.current[next]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowRight") { e.preventDefault(); move(focusIdx + 1); }
    else if (k === "ArrowUp" || k === "ArrowLeft") { e.preventDefault(); move(focusIdx - 1); }
    else if (k === "Home") { e.preventDefault(); move(0); }
    else if (k === "End") { e.preventDefault(); move(FORMATION_IDS.length - 1); }
  };
  return (
    <Sheet labelledBy="sheet-title" onDismiss={busy ? undefined : onClose} className="tl">
      <h2 id="sheet-title" className="sheet-title">Formação</h2>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="sheet-list" role="radiogroup" aria-labelledby="sheet-title" aria-busy={busy} onKeyDown={onKey}>
        {FORMATION_IDS.map((f, i) => (
          <button key={f} ref={(el) => { opts.current[i] = el; }} type="button" role="radio" aria-checked={f === current}
            tabIndex={i === focusIdx ? 0 : -1} data-autofocus={f === current ? "" : undefined}
            className={`sheet-opt${f === current ? " is-on" : ""}`} aria-disabled={busy || undefined}
            onFocus={() => setFocusIdx(i)} onClick={() => { if (!busy) onPick(f); }}>
            <span>{f}</span>
            {f === current && <IconCheck className="sheet-check" />}
          </button>
        ))}
      </div>
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}

// ESCALACAO-AUTO (06/12): uma só função automática, "Escalar
// automaticamente": a comissão escala os melhores de cada posição pelo
// overall na formação atual (titulares e banco). Sem modo "completar".
// SEMANA-001 (R06): os mesmos 11 em três desenhos — formação, com bola e sem bola.
export type LineupPhase = "formacao" | "com" | "sem";
export type Phases = { comBola?: string; semBola?: string };
const PHASE_TABS: [LineupPhase, string][] = [["formacao", "Formação"], ["com", "Com bola"], ["sem", "Sem bola"]];
const pct = (x: number) => { const v = Math.round((x - 1) * 100); return v === 0 ? "0%" : `${v > 0 ? "+" : "−"}${Math.abs(v)}%`; };
// "PONTA D" → "ponta D" (a sigla do lado fica maiúscula).
const slotName = (s: string) => s.toLowerCase().replace(/ ([a-z])$/, (_, c: string) => ` ${c.toUpperCase()}`);
export function phaseRows(m: LineupModel, design: string | undefined): PitchSlot[][] {
  if (!design) return m.rows;
  const byIndex = new Map(m.rows.flat().map((s) => [s.index, s]));
  return taticafases.distribuir(FORMATIONS[m.formation], design).map((r) => r.map((i) => byIndex.get(i)!).filter(Boolean));
}
function PhaseSheet({ phase, current, busy, error, onPick, onClose }: { phase: "com" | "sem"; current: string | undefined; busy: boolean; error: string | null; onPick: (d: string | null) => void; onClose: () => void }) {
  const list = phase === "com" ? taticafases.DESENHOS_COM_BOLA : taticafases.DESENHOS_SEM_BOLA;
  return (
    <Sheet labelledBy="ph-t" onDismiss={busy ? undefined : onClose} className="tl">
      <h2 id="ph-t" className="sheet-title">{phase === "com" ? "Desenho com bola" : "Desenho sem bola"}</h2>
      <p className="lu-auto-text">Os mesmos 11 titulares. Cada jogador que troca de linha entre os dois desenhos custa um pouco de organização.</p>
      <div className="sheet-list" role="radiogroup" aria-labelledby="ph-t">
        <button type="button" role="radio" aria-checked={!current} disabled={busy} className={`sheet-opt${!current ? " is-on" : ""}`} onClick={() => onPick(null)}><span>Igual à formação</span>{!current && <IconCheck className="sheet-check" />}</button>
        {list.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={current === d} disabled={busy} className={`sheet-opt${current === d ? " is-on" : ""}`} onClick={() => onPick(d)}><span>{d}</span>{current === d && <IconCheck className="sheet-check" />}</button>
        ))}
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
    </Sheet>
  );
}

export function Lineup({ m, cta, onFormation, onAutoLineup, phase = "formacao", phases = {}, onPhases, plan, onPlan }: {
  m: LineupModel; cta: HomeModel["cta"]; onFormation: (f: string) => Promise<string | null>;
  onAutoLineup?: (includeBase: boolean) => Promise<string | null>;
  phase?: LineupPhase; phases?: Phases; onPhases?: (p: Phases) => Promise<string | null>;
  // VISUAL-001 (etapa 3): plano de jogo (postura) — null = tática personalizada.
  plan?: PostureId | null; onPlan?: (id: PostureId) => Promise<string | null>;
}) {
  const [planBusy, setPlanBusy] = useState(false);
  const [planErr, setPlanErr] = useState<string | null>(null);
  const pickPlan = async (id: PostureId) => {
    if (!onPlan || planBusy || id === plan) return;
    setPlanBusy(true); setPlanErr(null);
    const err = await onPlan(id);
    setPlanBusy(false);
    if (err) setPlanErr(err);
  };
  const [phSheet, setPhSheet] = useState(false);
  const [phBusy, setPhBusy] = useState(false);
  const [phErr, setPhErr] = useState<string | null>(null);
  const design = phase === "com" ? phases.comBola : phase === "sem" ? phases.semBola : undefined;
  const pickPhase = async (d: string | null) => {
    if (!onPhases || phase === "formacao") return;
    setPhBusy(true); setPhErr(null);
    const next: Phases = { ...phases, [phase === "com" ? "comBola" : "semBola"]: d || undefined };
    const err = await onPhases(next);
    setPhBusy(false);
    if (err) setPhErr(err); else setPhSheet(false);
  };
  const tired = tiredStarter(m);
  const effect = taticafases.modificador({ vagas: FORMATIONS[m.formation], fases: phases, titulares: [] });
  const [sheet, setSheet] = useState(false);
  const [auto, setAuto] = useState(false);
  const [autoBase, setAutoBase] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoErr, setAutoErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pré-jogo → "Banco de reservas" abre a escalação no banco.
  useEffect(() => { if (location.hash === "#banco") document.getElementById("banco")?.scrollIntoView({ block: "start" }); }, []);
  const pick = async (f: string) => {
    if (f === m.formation) { setSheet(false); return; }
    setBusy(true); setError(null);
    const err = await onFormation(f);
    setBusy(false);
    if (err) setError(err); else setSheet(false);
  };

  return (
    <div className="lu tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/`)} aria-label="Voltar"><IconBack /></button>
        <Wordmark />
        <span className="sub-head-ctx">{m.clubName}</span>
      </header>

      <h1 className="screen-title">Escalação</h1>
      <p className="screen-sub">{phase === "formacao" ? "Toque em um jogador para trocar." : phase === "com" ? "Como o time se arma com a bola." : "Como o time se fecha sem a bola."}</p>
      {onPhases && (
        <nav className="lu-phases" aria-label="Desenhos do time">
          {PHASE_TABS.map(([id, label]) => (
            <Link key={id} className={`lu-phase${phase === id ? " is-on" : ""}`} aria-current={phase === id ? "page" : undefined} to={id === "formacao" ? `${BASE}/escalacao` : `${BASE}/escalacao?fase=${id}`} replace>{label}</Link>
          ))}
        </nav>
      )}
      {phase === "formacao" ? (
        <div className="lu-formation">
          <span className="kicker-caps" id="lu-form-label">Formação</span>
          <button type="button" className="lu-form-btn" aria-haspopup="dialog" aria-labelledby="lu-form-label lu-form-val" onClick={() => setSheet(true)}>
            <span id="lu-form-val">{m.formation}</span><IconDown />
          </button>
        </div>
      ) : (
        <div className="lu-formation">
          <span className="kicker-caps" id="lu-form-label">{phase === "com" ? "Com bola" : "Sem bola"}</span>
          <button type="button" className="lu-form-btn" aria-haspopup="dialog" aria-labelledby="lu-form-label lu-form-val" onClick={() => { setPhErr(null); setPhSheet(true); }}>
            <span id="lu-form-val">{design || `${m.formation} (formação)`}</span><IconDown />
          </button>
        </div>
      )}

      {phase === "formacao" && onPlan && (
        <div className="lu-plan">
          <span className="kicker-caps" id="lu-plan-label">Plano de jogo</span>
          <div className="lu-plan-seg" role="radiogroup" aria-labelledby="lu-plan-label" aria-busy={planBusy}>
            {POSTURES.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={plan === p.id} className={`lu-plan-btn lu-plan-btn--${p.id}${plan === p.id ? " is-on" : ""}`} onClick={() => pickPlan(p.id)}>{p.label}</button>
            ))}
          </div>
          {plan == null && <p className="lu-plan-note">Tática personalizada. Escolher um plano ajusta ritmo, pressão e linha.</p>}
          {planErr && <p className="inline-error" role="alert">{planErr}</p>}
        </div>
      )}

      {/* VISUAL-001 (etapa 2): o titular mais cansado, com a troca em um toque. */}
      {phase === "formacao" && tired && (
        <div className="lu-tired" role="status">
          <span className="lu-tired-ic" aria-hidden="true">!</span>
          <span className="lu-tired-t"><b>{tired.name}</b> cansado · {tired.condition}%</span>
          <Link className="lu-tired-go" to={`${BASE}/escalacao/trocar?vaga=${tired.index}`} aria-label={`Trocar ${tired.name}, condição ${tired.condition}%`}>Trocar</Link>
        </div>
      )}
      {m.issues.length > 0 && (
        // FASE1-ESC (ESC-03/04): escalação com pendência (save antigo com
        // banco menor, lesão nova): o que falta e como resolver.
        <section className="lu-issues" role="status" aria-labelledby="lu-issues-t">
          <h2 className="kicker-caps" id="lu-issues-t">Revise a escalação</h2>
          <ul>{m.issues.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="lu-issues-hint">Toque no jogador ou na vaga para trocar. A partida só começa com a escalação completa: 11 titulares (com um goleiro) e 11 reservas (com um goleiro), todos disponíveis.</p>
        </section>
      )}

      {phase === "formacao" && m.foreigners.count > 0 && (
        <p className={`lu-effect lu-note${m.foreigners.count > m.foreigners.max ? " is-neg" : ""}`} role="status">Estrangeiros relacionados: {m.foreigners.count} de {m.foreigners.max} permitidos.</p>
      )}
      {phase === "formacao" && m.outOfPosition.length > 0 && (
        <p className="lu-effect lu-note lu-oop" role="status">Fora de posição: {m.outOfPosition.map((o) => `${o.name} como ${slotName(o.slot)} (−${o.pct}%)`).join(", ")}. Rende menos em campo.</p>
      )}
      <section className="lu-pitch" aria-label={phase === "formacao" ? `Titulares, formação ${m.formation}` : `Titulares, desenho ${phase === "com" ? "com" : "sem"} bola ${design || m.formation}`}>
        {phase === "formacao"
          ? <PitchPlayers rows={m.rows} slotHref={(i) => `${BASE}/escalacao/trocar?vaga=${i}`} cond />
          : <PitchPlayers rows={phaseRows(m, design)} />}
      </section>
      {phase === "formacao" && (
        <p className="lu-legend" aria-hidden="true"><span className="lu-dot lu-dot--ok" />85%+<span className="lu-dot lu-dot--mid" />70–84%<span className="lu-dot lu-dot--low" />abaixo de 70%<span className="lu-legend-k">condição</span></p>
      )}
      {phase !== "formacao" && (
        <div className="lu-foot lu-phase-foot">
          <p className="lu-effect" role="status">Ataque {pct(effect.atk)} · Defesa {pct(effect.def)}{effect.trocas ? ` · ${effect.trocas} ${effect.trocas === 1 ? "jogador troca" : "jogadores trocam"} de linha` : ""}</p>
          <Link className="row lu-legacy" to={`${BASE}/tatica/individual`}>
            <span className="row-body"><span className="row-title">Instruções individuais</span><span className="row-sub">Apoiar, ultrapassar, cortar, segurar ou recompor</span></span>
            <IconChevron className="row-chevron" />
          </Link>
          <Link className="cta cta--inline" to={phase === "com" ? `${BASE}/escalacao?fase=sem` : `${BASE}/escalacao`} replace>{phase === "com" ? "Ver sem bola" : "Voltar à formação"}<IconArrow className="cta-arrow" /></Link>
        </div>
      )}

      {phase === "formacao" && (<>
      <section className="lu-bench" id="banco" aria-labelledby="lu-bench-title">
        <div className="lu-bench-head">
          <h2 className="kicker-caps" id="lu-bench-title">Banco de reservas</h2>
          <Link className="lu-more" to={`${BASE}/elenco`}>Ver elenco<IconArrow /></Link>
        </div>
        {m.bench.length || m.emptyBench ? (
          <div className="lu-bench-grid">
            {m.bench.map(({ player, out }) => (
              <Link key={player.id} to={`${BASE}/escalacao/trocar?reserva=${encodeURIComponent(player.id)}`} className="lu-res"
                aria-label={`Reserva: ${player.name}${camisaAria(player)}, overall ${player.overall}${out ? `, ${out.toLowerCase()}` : ""}. Trocar`}>
                <span className="lu-jersey">
                  <Jersey value={shirtValue(player)} gk={player.group === "G"} />
                  {out && <span className="lu-out" aria-hidden="true">!</span>}
                </span>
                <span className="lu-name">{shortName(player.name)}</span>
                <span className="lu-ovr" aria-hidden="true">O-{player.overall}</span>
              </Link>
            ))}
            {Array.from({ length: m.emptyBench }, (_, i) => (
              <Link key={`vazia-${i}`} to={`${BASE}/escalacao/trocar?reserva=vazia`} className="lu-res lu-res--empty" aria-label="Vaga no banco. Escolher reserva">
                <span className="lu-jersey"><Jersey empty /></span>
                <span className="lu-name">Vaga no banco</span>
              </Link>
            ))}
          </div>
        ) : <p className="lu-empty">Nenhum reserva no banco.</p>}
      </section>

      <div className="lu-foot">
        <CtaLink cta={cta} className="cta cta--inline" />
        {/* VISUAL-001 (sobras): joga a partida direto até o fim, sem o Ao vivo. */}
        {cta.action === "preparar" && m.issues.length === 0 && (
          <Link className="lu-sim" to={`${BASE}/partida?iniciar=1&simular=1`}>Simular partida</Link>
        )}
        <Link className="row lu-legacy" to={`${BASE}/tatica`}>
          <span className="row-body"><span className="row-title">Tática e instruções</span><span className="row-sub">Ritmo, pressão, setores, esquemas e marcação</span></span>
          <IconChevron className="row-chevron" />
        </Link>
        {onAutoLineup && (
          <button type="button" className="row lu-legacy lu-auto" onClick={() => { setAutoErr(null); setAuto(true); }}>
            <span className="row-body"><span className="row-title">Escalar automaticamente</span><span className="row-sub">Os melhores de cada posição pelo overall</span></span>
            <IconChevron className="row-chevron" />
          </button>
        )}
      </div>
      </>)}

      <TabBar current="elenco" />
      {auto && onAutoLineup && (
        <Sheet alert labelledBy="au-t" describedBy="au-d" onDismiss={autoBusy ? undefined : () => setAuto(false)} className="tl">
          <h2 id="au-t" className="sheet-title">Escalar automaticamente</h2>
          <p id="au-d" className="lu-auto-text">A comissão escala os melhores de cada posição pelo overall na formação {m.formation}, titulares e banco, só com jogadores disponíveis.</p>
          <button type="button" role="checkbox" aria-checked={autoBase} className="lu-auto-check" onClick={() => setAutoBase(!autoBase)}>
            {autoBase ? <IconCheck className="lu-auto-ico" /> : <span className="lu-auto-box" aria-hidden="true" />}Incluir jovens da base
          </button>
          {autoErr && <p className="inline-error" role="alert">{autoErr}</p>}
          <button type="button" className="cta" aria-disabled={autoBusy || undefined} onClick={async () => {
            if (autoBusy) return;
            setAutoBusy(true); setAutoErr(null);
            const err = await onAutoLineup(autoBase);
            setAutoBusy(false);
            if (err) setAutoErr(err); else setAuto(false);
          }}>{autoBusy ? "Escalando…" : "Escalar"}</button>
          <button type="button" className="text-btn" data-autofocus disabled={autoBusy} onClick={() => setAuto(false)}>Cancelar</button>
        </Sheet>
      )}
      {phSheet && phase !== "formacao" && <PhaseSheet phase={phase} current={design} busy={phBusy} error={phErr} onPick={pickPhase} onClose={() => { if (!phBusy) setPhSheet(false); }} />}
      {sheet && <FormationSheet current={m.formation} busy={busy} error={error} onPick={pick} onClose={() => { if (!busy) { setSheet(false); setError(null); } }} />}
    </div>
  );
}
