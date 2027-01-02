// Campo com os titulares (Escalação e Pré-jogo). Com `slotHref`, cada
// camisa leva ao "Quem entra?"; sem, é só leitura.
import type { CSSProperties } from "react";
import { conditionOf, conditionTone, shortName, type LineupModel, type PitchSlot } from "../domain/lineup.ts";
import { Jersey, camisaAria, shirtValue } from "./components.tsx";
import { Link } from "./router.tsx";

// Centro horizontal (%) de cada camisa, pelo nº de jogadores na linha —
// medido na referência (3: 23/50/77; 4: 15/38/62/85).
const STEP: Record<number, number> = { 1: 0, 2: 30, 3: 27, 4: 23.5, 5: 18.5 };
const ROW_Y = [21, 45, 67, 89]; // ataque → goleiro (% da altura do campo)

function Slot({ s, x, y, href, ovr, cond }: { s: PitchSlot; x: number; y: number; href?: string; ovr: boolean; cond?: boolean }) {
  const label = s.player
    ? `${s.label}: ${s.player.name}${camisaAria(s.player)}${ovr ? `, overall ${s.player.overall}` : ""}${s.out ? `, ${s.out.toLowerCase()}` : ""}${href ? ". Trocar" : ""}`
    : s.expelled ? `${s.label}: vaga vazia, ${s.expelled} expulso`
    : `${s.label}: vaga vazia${href ? ". Escolher jogador" : ""}`;
  const style: CSSProperties = { left: `${x}%`, top: `${y}%` };
  const body = (<>
      <span className="lu-jersey">
        <Jersey value={s.expelled ? "" : s.player ? shirtValue(s.player) : undefined} gk={s.group === "G"} empty={!s.player} />
        {s.out && <span className="lu-out" aria-hidden="true">!</span>}
        {s.expelled && <span className="lu-red" aria-hidden="true" />}
      </span>
      {/* VISUAL-001: barra de condição física (Escalação). */}
      {cond && s.player && !s.out && (() => { const c = conditionOf(s.player); return <span className={`lu-cbar lu-cbar--${conditionTone(c)}`} aria-hidden="true"><i style={{ width: `${c}%` }} /></span>; })()}
      <span className="lu-name">{s.player ? shortName(s.player.name) : s.expelled ? "Expulso" : s.label}</span>
      {s.player && ovr && <span className="lu-ovr" aria-hidden="true">O-{s.player.overall}</span>}
  </>);
  return href
    ? <Link to={href} className="lu-slot" style={style} aria-label={label}>{body}</Link>
    : <span className="lu-slot lu-slot--ro" style={style} role="listitem" aria-label={label}>{body}</span>;
}

function Pitch() {
  return (
    <svg className="lu-lines" viewBox="0 0 390 414" preserveAspectRatio="none" aria-hidden="true">
      <path d="M32 9H358L390 414H0Z" />
      <path d="M172 9V0h46v9" />
      <path d="M104 9v53h182V9M145 9v23h100V9" />
      <path d="M166 62a40 14 0 0 0 58 0" />
      <path d="M17 182h356" />
      <ellipse cx="195" cy="182" rx="53" ry="43" />
      <path d="M87 414v-80h216v80M133 414v-38h123v38" />
      <path d="M160 334a45 22 0 0 1 70 0" />
      <path d="M166 414v13h58v-13" />
      <path d="M32 18a9 9 0 0 0 9-9M349 9a9 9 0 0 0 9 9M0 404a10 10 0 0 1 10 10M380 414a10 10 0 0 1 10-10" />
    </svg>
  );
}


// CAMPO-009: `ovr={false}` esconde o "O-70" embaixo do jogador (Pré-jogo).
export function PitchPlayers({ rows, slotHref, ovr = true, cond = false }: { rows: LineupModel["rows"]; slotHref?: (index: number) => string; ovr?: boolean; cond?: boolean }) {
  const slots = rows.map((row, ri) => row.map((s, i) => (
    <Slot key={s.index} s={s} href={slotHref?.(s.index)} ovr={ovr} cond={cond} x={50 + (i - (row.length - 1) / 2) * (STEP[row.length] ?? 18)} y={ROW_Y[ri + (4 - rows.length)] ?? 50} />
  )));
  return (<>
    <Pitch />
    {slotHref ? slots : <div role="list" className="lu-ro-list">{slots}</div>}
  </>);
}
