// CAMPO-001, etapa 3 — o campinho da partida ao vivo (estilo futebol de
// botão): campo vertical visto de cima, as peças dos dois times com a camisa
// de cada atleta e a bola. A cena vem de domain/pitchscene.ts (pura e
// determinística); aqui só se desenha.
//
// Ciclo: a cena anda pelo bloco que a ponte diz estar correndo (`bloco.desde`
// e `bloco.ms`) e, depois dele, pelos lances do bloco (`apresentacao`, etapa
// 4; coreografias em domain/lances.ts). Parado (pausa, intervalo) a cena
// congela no ponto em que ficou, e nenhum quadro é pedido. As peças são
// movidas por `transform` (no compositor), sem refazer a lista a cada quadro.
// Movimento reduzido: a cena muda só a cada batida, sem deslizar.
import { liveMinuteOf } from "../domain/liveround.ts";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MatchSnapshot, LivePlayer } from "../adapters/match.ts";
import { ROLE_WORD, blockProgress, type Scene, type SceneInput, type TeamInput, BEATS_PER_BLOCK } from "../domain/pitchscene.ts";
import { lanceBanner, matchScene, presentationNow, secondHalf } from "../domain/lances.ts";
import { shortName } from "../domain/lineup.ts";
import { liveSlots } from "../domain/match.ts";
import { matchKits, type Kit, type KitTeam } from "../domain/kits.ts";

const toPiece = (p: LivePlayer | null) => (p && !p.expulso && !p.foraDeCampo ? { id: p.id, name: p.nome, camisa: p.camisa ?? null, group: p.goleiroImprovisado ? "G" as const : p.grupo } : null);

export function sceneInputOf(s: MatchSnapshot): SceneInput | null {
  if (!s.escalacao || !s.mandante || !s.visitante) return null;
  // SUBST-001: o goleiro improvisado vai para a vaga do gol (liveSlots).
  const mine: TeamInput = { formation: s.escalacao.formacao, slots: liveSlots(s.escalacao.titulares).map(toPiece) };
  const opp: TeamInput = s.adversario ? { formation: s.adversario.formacao, slots: s.adversario.titulares.map(toPiece) } : { formation: null, slots: [] };
  return { seed: `${s.mandante.id}|${s.visitante.id}|${s.rodada ?? ""}|${s.contexto ?? ""}`, mine, opp };
}

function reducedMotion(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

function Lines() {
  // 68 × 105 (metros), linhas simplificadas; o seu gol embaixo.
  return (
    <svg className="lp-lines" viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true">
      <rect x="1.5" y="1.5" width="65" height="102" rx="0.6" />
      <path d="M1.5 52.5h65" />
      <circle cx="34" cy="52.5" r="9.15" />
      <circle cx="34" cy="52.5" r="0.5" className="lp-spot" />
      <rect x="13.84" y="1.5" width="40.32" height="16.5" />
      <rect x="24.84" y="1.5" width="18.32" height="5.5" />
      <path d="M26.7 18a9.15 9.15 0 0 0 14.6 0" />
      <circle cx="34" cy="12.5" r="0.5" className="lp-spot" />
      <rect x="13.84" y="87" width="40.32" height="16.5" />
      <rect x="24.84" y="98" width="18.32" height="5.5" />
      <path d="M26.7 87a9.15 9.15 0 0 1 14.6 0" />
      <circle cx="34" cy="92.5" r="0.5" className="lp-spot" />
      <path d="M1.5 3a1.5 1.5 0 0 0 1.5 -1.5M65 1.5a1.5 1.5 0 0 0 1.5 1.5M1.5 102a1.5 1.5 0 0 1 1.5 1.5M65 103.5a1.5 1.5 0 0 1 1.5 -1.5" />
    </svg>
  );
}

export function LivePitch({ snap, mineName, oppName, home, away }: { snap: MatchSnapshot; mineName: string; oppName: string; home?: KitTeam | null; away?: KitTeam | null }) {
  const input = useMemo(() => sceneInputOf(snap), [snap]);
  const mineIsHome = !!snap.souMandante;
  // CAMPO-004: as cores dos dois times (o visitante troca se confundir).
  const kits = useMemo(() => matchKits(home, away, mineIsHome), [home?.c1, home?.c2, home?.c3, away?.c1, away?.c2, away?.c3, mineIsHome]);
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  const ball = useRef<HTMLSpanElement>(null);
  const size = useRef({ w: 0, h: 0 });
  const [picked, setPicked] = useState<string | null>(null);
  const bloco = snap.bloco;
  const pres = snap.apresentacao;
  // Anda com o bloco correndo ou com um lance correndo (etapa 4).
  const running = snap.fase === "jogando" && ((!!bloco && bloco.desde != null) || (!!pres && pres.desde != null));
  // A cena do instante atual (também a do primeiro desenho).
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const sceneNow = (): Scene | null => (input ? matchScene(input, snapRef.current, Date.now(), reducedMotion()) : null);
  const first = sceneNow();

  const paint = (sc: Scene | null) => {
    const { w, h } = size.current;
    if (!sc || !w || !h) return;
    for (const p of sc.pieces) {
      const el = nodes.current.get(p.key);
      if (el) el.style.transform = `translate(${(p.x * w).toFixed(1)}px, ${(p.y * h).toFixed(1)}px)`;
    }
    if (ball.current) ball.current.style.transform = `translate(${(sc.ball.x * w).toFixed(1)}px, ${(sc.ball.y * h).toFixed(1)}px)`;
  };

  // Tamanho do campo (para posicionar em pixels).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => { size.current = { w: el.clientWidth, h: el.clientHeight }; paint(sceneNow()); };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Laço de quadros só com o bloco correndo; parado, um desenho e pronto.
  useLayoutEffect(() => {
    paint(sceneNow());
    if (!running) return;
    let raf = 0;
    const reduce = reducedMotion();
    let lastBeat = -1;
    const tick = () => {
      if (reduce) {
        // Um estado por batida: só redesenha quando a batida muda.
        const p = presentationNow(snapRef.current, Date.now());
        const beat = p ? Math.floor(p.t * 20) + 1000 * p.index : Math.floor(blockProgress(bloco, Date.now()).t * BEATS_PER_BLOCK);
        if (beat !== lastBeat) { lastBeat = beat; paint(sceneNow()); }
      } else paint(sceneNow());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, bloco?.desde, bloco?.indice, bloco?.decorrido, pres?.atual, pres?.desde, pres?.decorrido, input]);

  // Identificação da peça tocada some sozinha.
  useEffect(() => {
    if (!picked) return;
    const t = setTimeout(() => setPicked(null), 2500);
    return () => clearTimeout(t);
  }, [picked]);

  if (!input || !first) return null;
  // Rede acesa no gol (do instante em que a bola entra até o fim do lance).
  const now = presentationNow(snap, Date.now());
  const banner = now ? lanceBanner(snap, now.lance, now.t, mineName, oppName) : null;
  // CAMPO-006: no 2º tempo o seu time ataca para baixo (o campo gira).
  const flip = secondHalf(snap, Date.now());
  const swap = (g: "top" | "bottom" | null) => (g && flip ? (g === "top" ? "bottom" : "top") : g);
  const netOn = banner ? swap(banner.goal) : null;
  const mineF = input.mine.formation, oppF = input.opp.formation;
  const pickedPiece = picked ? first.pieces.find((p) => p.key === picked) : null;
  const listOf = (team: "mine" | "opp") => first.pieces.filter((p) => p.team === team)
    .map((p) => `${shortName(p.name)}, camisa ${p.camisa ?? "sem número"}, ${ROLE_WORD[p.role]}`).join("; ");

  return (
    <section className="lp" style={kitVars(mineIsHome ? kits.home : kits.away, mineIsHome ? kits.away : kits.home)}
      aria-label={`Campo: ${mineName}${mineF ? ` em ${mineF}` : ""}, atacando para ${flip ? "baixo" : "cima"}; ${oppName}${oppF ? ` em ${oppF}` : ""}, atacando para ${flip ? "cima" : "baixo"}.`}>
      <div className="lp-legend" aria-hidden="true">
        <span className="lp-key lp-key--mine"><i />{mineName}{mineF ? <b>{mineF}</b> : null}</span>
        <span className="lp-key lp-key--opp"><i />{oppName}{oppF ? <b>{oppF}</b> : null}</span>
      </div>
      <div className="lp-field" ref={box}>
        <Lines />
        <span className={`lp-goal lp-goal--top${netOn === "top" ? " is-goal" : ""}`} aria-hidden="true" />
        <span className={`lp-goal lp-goal--bottom${netOn === "bottom" ? " is-goal" : ""}`} aria-hidden="true" />
        <div className="lp-pieces" aria-hidden="true">
          {first.pieces.map((p) => (
            <span key={p.key} data-key={p.key} ref={(el) => { if (el) nodes.current.set(p.key, el); else nodes.current.delete(p.key); }}
              className={`lp-piece lp-piece--${p.team}${p.gk ? " is-gk" : ""}${picked === p.key ? " is-picked" : ""}`}
              onClick={() => setPicked(p.key)}>
              <span className="lp-disc">{p.camisa ?? "–"}</span>
            </span>
          ))}
          <span className="lp-ball" ref={ball} />
        </div>
        {/* CAMPO-001 (etapa 4): o destaque do lance, curto, na metade do campo
            oposta à jogada (onde ela não está), sem bloquear toque. */}
        {banner && (
          <p className={`lp-banner lp-banner--${banner.tone} lp-banner--${now!.lance.meu !== flip ? "low" : "high"}`} key={`${now!.lance.id}|${banner.title}`}>
            <b>{banner.title}</b>
            {banner.sub ? <span>{banner.sub}</span> : null}
          </p>
        )}
        {pickedPiece && (
          <p className="lp-tag" role="status">
            {pickedPiece.camisa ?? "–"} · {shortName(pickedPiece.name)} · {ROLE_WORD[pickedPiece.role]}
          </p>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{banner ? `${banner.title}. ${banner.sub}` : ""}</p>
      <div className="sr-only">
        <p>Em campo, {mineName}: {listOf("mine")}.</p>
        {input.opp.slots.length ? <p>{oppName}: {listOf("opp")}.</p> : null}
      </div>
    </section>
  );
}

/** As cores dos times como variáveis de CSS do campinho (match.css). */
function kitVars(mine: Kit, opp: Kit): React.CSSProperties {
  return { "--kit-mine": mine.fill, "--kit-mine-ring": mine.ring, "--kit-mine-text": mine.text, "--kit-opp": opp.fill, "--kit-opp-ring": opp.ring, "--kit-opp-text": opp.text } as React.CSSProperties;
}

/** O minuto que anda junto com a cena enquanto o bloco corre (só visual; o
 *  oficial chega no fim de cada bloco). Parado, mostra o oficial. */
export function LiveMinute({ snap, official }: { snap: MatchSnapshot; official: string }) {
  const b = snap.bloco;
  const running = snap.fase === "jogando" && !!b && b.desde != null && !!b.ms;
  // Pausado no meio do bloco: o minuto do ponto em que parou.
  const frozen = snap.fase === "pausada" && !!b && b.decorrido != null && !!b.ms;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [running, b?.desde]);
  if (!running && !frozen) return <>{official}</>;
  // AOVIVO-TABELA: a mesma conta da Rodada ao vivo (domain/liveround.ts).
  return <>{`${liveMinuteOf(snap, Date.now())}’`}</>;
}
