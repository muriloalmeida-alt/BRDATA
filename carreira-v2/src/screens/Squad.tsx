// CAP02-T02 — Elenco (pranchas/05_elenco.png, coluna 1). Lista agrupada
// por posição (Goleiros, Defesa, Meio-campo, Ataque) + seção Base; camisa
// com o número do atleta (04/12/2026; antes, o overall); situação e overall sob o nome; toque abre o Perfil (decisões de
// 01/11). Filtros, busca, ordenação e resumo seguem na versão atual.
import type { SquadModel, SquadRow } from "../domain/squad.ts";
import { Jersey, Wordmark, camisaAria, shirtValue } from "../ui/components.tsx";
import { IconBack, IconChevron, IconStar } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import { useState } from "react";
import type { Career } from "../domain/types.ts";
import { NO_FILTERS, filterSquad, filtersActive, type SquadFilters } from "../domain/squadplus.ts";
import { Sheet } from "../ui/dialog.tsx";
import { POSICOES_LINHA, type Posicao } from "../domain/positions.ts";
import "./week.css";
import "./prep.css";
import "./calendar.css";
import "./squad.css";

const TAG = { venda: "À venda", emprestimo: "Empréstimo" } as const;
const TAG_ARIA = { venda: "à venda", emprestimo: "disponível para empréstimo" } as const;
function Row({ r }: { r: SquadRow }) {
  return (
    <Link className="sq-row" to={`${BASE}/elenco/jogador?id=${encodeURIComponent(r.player.id)}`}
      aria-label={`${r.player.name}${camisaAria(r.player)}${r.posName ? `, ${r.posName.toLowerCase()}` : ""}, overall ${r.player.overall}, ${r.situation.text}${r.pot ? `, potencial estimado ${r.pot}` : ""}${r.tags.map((t) => `, ${TAG_ARIA[t]}`).join("")}${r.fav ? ", favorito" : ""}. Ver perfil`}>
      <Jersey value={shirtValue(r.player)} gk={r.player.group === "G"} size={44} />
      <span className="sq-body">
        <span className="sq-name">{r.short}{r.fav && <IconStar className="sq-fav" />}{r.tags.map((t) => <span key={t} className={`sq-tag sq-tag--${t}`}>{TAG[t]}</span>)}</span>
        <span className={`sq-sit${r.situation.tone ? ` sq-sit--${r.situation.tone}` : ""}`}>{r.pos && <span className="sq-pos">{r.pos} · </span>}{r.situation.text}<span className="sq-ovr"> · O-{r.player.overall}</span>{r.pot && <span className="sq-pot"> · pot. {r.pot}</span>}</span>
      </span>
      <IconChevron className="row-chevron" />
    </Link>
  );
}

// Fase 7: filtros e busca (CAP02-N01, complemento 28 col. 3), só nesta
// visita; com filtro ou busca, a lista vira uma só, na ordem escolhida.
let lastFilters: SquadFilters = NO_FILTERS;
function FiltersSheet({ f, onApply, onClose }: { f: SquadFilters; onApply: (f: SquadFilters) => void; onClose: () => void }) {
  const [d, setD] = useState(f);
  const seg = <K extends "pos" | "sit" | "cat" | "sort">(k: K, label: string, opts: [SquadFilters[K], string][], idk: string = k) => (
    <div className="pr-field">
      <span className="pr-label" id={`ft-${idk}`}>{label}</span>
      <div className="pr-seg" role="radiogroup" aria-labelledby={`ft-${idk}`}>
        {opts.map(([v, l]) => <button key={String(v)} type="button" role="radio" aria-checked={d[k] === v} className={`pr-seg-btn${d[k] === v ? " is-on" : ""}`} onClick={() => setD({ ...d, [k]: v })}>{l}</button>)}
      </div>
    </div>
  );
  return (
    <Sheet labelledBy="ft-t" onDismiss={onClose}>
      <h2 id="ft-t" className="sheet-title">Encontre seu jogador.</h2>
      <p className="wk-sheet-text">Filtre e organize o elenco.</p>
      <div className="sheet-list">
        {seg("pos", "Setor", [["todas", "Todas"], ["G", "Goleiro"], ["D", "Defensor"], ["M", "Meio"], ["F", "Atacante"]])}
        {seg("pos", "Posição", POSICOES_LINHA.map((x) => [x, x] as [Posicao, string]), "funcao")}
        {seg("sit", "Situação", [["todas", "Todas"], ["titular", "Titular"], ["banco", "Banco"], ["lesionado", "Lesionado"], ["suspenso", "Suspenso"], ["venda", "À venda"], ["favoritos", "Favoritos"]])}
        {seg("cat", "Categoria", [["todas", "Todas"], ["profissional", "Profissional"], ["base", "Base"]])}
        {seg("sort", "Ordenar por", [["posicao", "Posição"], ["overall", "Overall"], ["idade", "Idade"], ["condicao", "Condição"], ["contrato", "Contrato"]])}
      </div>
      <button type="button" className="cta" onClick={() => onApply(d)}>Aplicar filtros</button>
      <button type="button" className="text-btn" onClick={() => onApply({ ...NO_FILTERS, q: d.q })}>Limpar filtros</button>
    </Sheet>
  );
}

export function Squad({ m, career }: { m: SquadModel; career: Career }) {
  const [f, setF] = useState<SquadFilters>(lastFilters);
  const [sheet, setSheet] = useState(false);
  const set = (x: SquadFilters) => { lastFilters = x; setF(x); };
  const active = filtersActive(f);
  const filtered = active || f.q.trim() ? filterSquad(career, f) : null;
  const all = [...m.groups.flatMap((g) => g.rows), ...m.base];
  const out = all.filter((r) => r.situation.tone === "danger").length;
  const conds = all.map((r) => r.player.condition).filter((c): c is number => typeof c === "number");
  const avg = conds.length ? Math.round(conds.reduce((a, b) => a + b, 0) / conds.length) : null;
  const sum = [`${m.total} ${m.total === 1 ? "jogador" : "jogadores"}`, out ? `${out} fora` : null, avg != null ? `condição média ${avg}%` : null].filter(Boolean).join(" · ");
  return (
    <div className="sq tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/`)} aria-label="Voltar"><IconBack /></button>
        <Wordmark />
        <span />
      </header>
      <h1 className="screen-title sq-title">Elenco</h1>
      {/* AUDITORIA-TELAS-006 (TL-046): resumo, busca primeiro, grupos
          recolhíveis; atalhos de preparação e gestão no fim. */}
      <p className="screen-sub sq-sum">{sum}</p>
      <div className="sq-tools">
        <label className="sr-only" htmlFor="sq-q">Buscar jogador</label>
        <input id="sq-q" className="pr-input sq-search" type="search" placeholder="Buscar jogador" value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} />
        <button type="button" className="state-btn sq-filter" onClick={() => setSheet(true)} aria-label={`Filtros${active ? `, ${active} ativos` : ""}`}>Filtros{active ? ` (${active})` : ""}</button>
      </div>
      {filtered && (
        <section className="sq-sec" aria-label="Resultado">
          <p className="sq-count" role="status">{filtered.length} {filtered.length === 1 ? "jogador" : "jogadores"}</p>
          <div>{filtered.map((r) => <Row key={r.player.id} r={r} />)}</div>
        </section>
      )}
      {!filtered && [...m.groups.map((g) => ({ id: g.group as string, title: g.title, rows: g.rows })), ...(m.base.length ? [{ id: "base", title: "Base", rows: m.base }] : [])].map((g) => (
        <details key={g.id} className="sq-sec" open aria-labelledby={`sq-${g.id}`}>
          <summary className="sq-sum-row"><h2 className="sq-head" id={`sq-${g.id}`}>{g.title}</h2><span className="sq-n">{g.rows.length}</span><IconChevron className="sq-caret" /></summary>
          <div>{g.rows.map((r) => <Row key={r.player.id} r={r} />)}</div>
        </details>
      ))}
      {m.total === 0 && <p className="cal-empty">Sem jogadores.</p>}

      <nav className="sq-prep" aria-label="Gestão do elenco">
        <Link className="row" to={`${BASE}/treino`}><span className="row-body"><span className="row-title">Treino da semana</span><span className="row-sub">Foco, intensidade e grupo de cada dia</span></span><IconChevron className="row-chevron" /></Link>
        <Link className="row" to={`${BASE}/treino/condicao`}><span className="row-body"><span className="row-title">Evolução e condição</span><span className="row-sub">Condição física, fadiga e risco de lesão</span></span><IconChevron className="row-chevron" /></Link>
        <Link className="row sq-legacy" to={`${BASE}/contratos`}>
          <span className="row-body"><span className="row-title">Contratos</span><span className="row-sub">Salários, prazos e renovações</span></span>
          <IconChevron className="row-chevron" />
        </Link>
        {/* FASE1-MER (MER-01): do Elenco direto à busca do Mercado. */}
        <Link className="row sq-legacy" to={`${BASE}/mercado`}>
          <span className="row-body"><span className="row-title">Contratar jogador</span><span className="row-sub">Busque reforços no Mercado</span></span>
          <IconChevron className="row-chevron" />
        </Link>
      </nav>

      <div className="cal-foot"><Link className="cta" to={`${BASE}/escalacao`}>Ajustar escalação</Link></div>
      {sheet && <FiltersSheet f={f} onClose={() => setSheet(false)} onApply={(x) => { set(x); setSheet(false); }} />}
    </div>
  );
}
