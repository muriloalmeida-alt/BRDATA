// SEMANA-001 (R07, R08): Preparação do jogo, Explorar (busca global) e
// página do clube.
// - /preparacao: análise do adversário, regras do jogo e a sugestão da
//   comissão (um desenho de fase), aplicável e desfeita aqui;
// - /explorar: destaques, clubes e tabela; com busca, jogadores, clubes e
//   competições do save;
// - /clube-ver?id=: números do clube e atalhos.
import { useDeferredValue, useMemo, useState } from "react";
import { PrepGateway } from "../adapters/prep.ts";
import { exploreHome, buildClubPage, search, SEARCH_MIN } from "../domain/explore.ts";
import type { Career, Team } from "../domain/types.ts";
import { Crest } from "../ui/components.tsx";
import { IconArrow, IconBack, IconCalendar, IconChevron, IconList, IconMail, IconPitch, IconTrophy, IconUsers } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import { Head, Loading, errText, useRead } from "./Tactics.tsx";
import "./home.css";
import "./calendar.css";
import "./week.css";
import "./prep.css";
import "./athlete.css";
import "./day.css";
import "./explore.css";

type TeamById = (id: string | number) => Team;

// ---------- Preparação ----------
interface PrepData {
  adversario: { id: string; nome: string; casa: boolean; rodada: number; formacao: string | null; postura: string | null; pontoForte: string; pontoFraco: string; desfalques: number; desfalquesNomes: string[]; destaque: { nome: string; overall: number } | null; ultimos: ("V" | "E" | "D")[] };
  regras: { banco: number; substituicoes: number; pendencias: number };
  sugestao: { titulo: string; texto: string; fases: { comBola?: string; semBola?: string }; aplicada: boolean };
  fases: { comBola?: string; semBola?: string };
}
const readPrep = () => PrepGateway.prep<PrepData>();
export function Preparation({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const [data, reload] = useRead(readPrep);
  const [undo, setUndo] = useState<PrepData["fases"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return <Loading data={data}>{() => {
    const d = data as PrepData;
    const a = d.adversario;
    const set = async (fases: PrepData["fases"], next: string, keepUndo: PrepData["fases"] | null) => {
      if (busy) return;
      setBusy(true); setErr(null);
      const r = await PrepGateway.savePhases({ comBola: fases.comBola || null, semBola: fases.semBola || null });
      setBusy(false);
      if (!r.ok) { setErr(errText(r)); return; }
      setUndo(keepUndo); setMsg(next); reload(); await onChanged();
    };
    const apply = () => set({ ...d.fases, ...d.sugestao.fases }, "Sugestão aplicada aos desenhos do time.", d.fases);
    const revert = () => undo && set(undo, "Sugestão desfeita.", null);
    const fasesText = [d.fases.comBola ? `Com bola ${d.fases.comBola}` : null, d.fases.semBola ? `Sem bola ${d.fases.semBola}` : null].filter(Boolean).join(" · ") || "Igual à formação";
    return (
      <div className="home dy at tl pp">
        <header className="sub-head">
          <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/pre-jogo`)} aria-label="Voltar"><IconBack /></button>
          <span className="sub-head-ctx">Pré-jogo</span>
        </header>
        <h1 className="home-title">Preparação</h1>
        <p className="home-sub">{a.casa ? "Em casa" : "Fora"} contra o {a.nome} · Rodada {a.rodada}</p>
        {/* AUDITORIA-TELAS-006 (TL-057): ordem de preparação — confronto,
            regras, conselho da comissão e atalhos da tática. */}
        <main className="home-main">
          <h2 className="kicker-caps dy-kicker">Adversário</h2>
          <div className="home-list">
            <div className="row at-kv"><span>Formação provável</span><b>{a.formacao || "—"}</b></div>
            {a.postura && <div className="row at-kv"><span>Postura esperada</span><b>{a.postura[0].toUpperCase() + a.postura.slice(1)}</b></div>}
            <div className="row at-kv"><span>Ponto forte</span><b>{a.pontoForte}</b></div>
            <div className="row at-kv"><span>Desfalques</span><b>{a.desfalques ? `${a.desfalques} ${a.desfalques === 1 ? "titular" : "titulares"}` : "Nenhum"}</b></div>
            {a.destaque && <div className="row at-kv"><span>Destaque</span><b>{a.destaque.nome} · {a.destaque.overall}</b></div>}
            <div className="row at-kv"><span>Últimos jogos</span><b className="pp-form">{a.ultimos.length ? a.ultimos.map((r, i) => <span key={i} className={`pp-r pp-r--${r}`}>{r}</span>) : "—"}</b></div>
          </div>
          <h2 className="kicker-caps dy-kicker">Regras deste jogo</h2>
          <div className="home-list">
            <div className="row at-kv"><span>Banco permitido</span><b>Até {d.regras.banco} atletas</b></div>
            <div className="row at-kv"><span>Substituições</span><b>{d.regras.substituicoes} trocas</b></div>
            <div className="row at-kv"><span>Inscrições</span><b>{d.regras.pendencias ? `${d.regras.pendencias} ${d.regras.pendencias === 1 ? "pendência" : "pendências"}` : "Todos aptos"}</b></div>
          </div>
          <section className="pp-hl" aria-labelledby="pp-s">
            <span className="kicker-caps">Comissão técnica</span>
            <h2 className="pp-hl-title" id="pp-s">{d.sugestao.titulo}</h2>
            <p className="pp-hl-sub">{d.sugestao.texto}</p>
          </section>
          <div className="home-list">
            <Link className="row" to={`${BASE}/escalacao?fase=${d.sugestao.fases.comBola ? "com" : "sem"}`}>
              <IconPitch className="row-icon" />
              <span className="row-body"><span className="row-title">Revisar desenhos do time</span><span className="row-sub">{fasesText}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
            <Link className="row" to={`${BASE}/retrospecto?id=${encodeURIComponent(a.id)}&volta=${encodeURIComponent(`${BASE}/preparacao`)}`}>
              <IconList className="row-icon" />
              <span className="row-body"><span className="row-title">Histórico do confronto</span><span className="row-sub">Seus jogos contra o {a.nome}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          </div>
        </main>
        <div className="cal-foot dy-foot">
          <p className="sr-only" role="status" aria-live="polite">{msg || ""}</p>
          {msg && <p className="pr-ok" aria-hidden="true">{msg}</p>}
          {err && <p className="inline-error" role="alert">{err}</p>}
          {undo ? (
            <button type="button" className="cta" aria-disabled={busy || undefined} onClick={revert}>{busy ? "Desfazendo…" : "Desfazer sugestão"}</button>
          ) : d.sugestao.aplicada ? (
            <Link className="cta" to={`${BASE}/pre-jogo`}>Ir para o pré-jogo<IconArrow className="cta-arrow" /></Link>
          ) : (
            <button type="button" className="cta" aria-disabled={busy || undefined} onClick={apply}>{busy ? "Aplicando…" : "Aplicar sugestão"}<IconArrow className="cta-arrow" /></button>
          )}
        </div>
      </div>
    );
  }}</Loading>;
}

// ---------- Explorar ----------
function Item({ to, title, sub, team }: { to: string; title: string; sub: string; team?: Team }) {
  return (
    <Link className="row ex-row" to={`${BASE}${to}`}>
      {team ? <span className="ex-crest"><Crest team={team} size={36} /></span> : null}
      <span className="row-body"><span className="row-title">{title}</span><span className="row-sub">{sub}</span></span>
      <IconChevron className="row-chevron" />
    </Link>
  );
}
export function Explore({ career, teamById, q0 }: { career: Career; teamById: TeamById; q0: string }) {
  const [q, setQ] = useState(q0);
  const dq = useDeferredValue(q);
  const res = useMemo(() => search(career, teamById, dq), [career, teamById, dq]);
  const home = useMemo(() => exploreHome(career, teamById), [career, teamById]);
  const typing = q.trim().length > 0 && q.trim().length < SEARCH_MIN;
  return (
    <div className="home dy at tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/mais`)} aria-label="Voltar"><IconBack /></button>
        <span className="sub-head-ctx">Mais</span>
      </header>
      <h1 className="home-title">Explorar</h1>
      <p className="home-sub">Busca global · ligas do seu save</p>
      <main className="home-main">
        <div className="ex-search">
          <label className="sr-only" htmlFor="ex-q">Buscar jogador, clube ou competição</label>
          <input id="ex-q" className="pr-input" type="search" placeholder="Buscar jogador, clube ou competição" value={q}
            onChange={(e) => { setQ(e.target.value); history.replaceState(history.state, "", e.target.value ? `${BASE}/explorar?q=${encodeURIComponent(e.target.value)}` : `${BASE}/explorar`); }} />
        </div>
        {typing && <p className="wk-note">Digite pelo menos {SEARCH_MIN} letras.</p>}
        {res ? (res.empty ? <p className="wk-note" role="status">Nada encontrado para “{q.trim()}”.</p> : (<>
          {res.players.length > 0 && <><h2 className="kicker-caps dy-kicker">Jogadores</h2><div className="home-list">{res.players.map((p) => <Item key={p.id} to={p.to} title={p.name} sub={p.sub} team={teamById(p.clubId)} />)}</div></>}
          {res.clubs.length > 0 && <><h2 className="kicker-caps dy-kicker">Clubes</h2><div className="home-list">{res.clubs.map((c) => <Item key={c.id} to={c.to} title={c.name} sub={c.sub} team={teamById(c.id)} />)}</div></>}
          {res.comps.length > 0 && <><h2 className="kicker-caps dy-kicker">Competições</h2><div className="home-list">{res.comps.map((c) => <Item key={c.id} to={c.to} title={c.name} sub={c.sub} />)}</div></>}
        </>)) : (<>
          {home.highlights.length > 0 && <><h2 className="kicker-caps dy-kicker">Jogadores em destaque</h2><div className="home-list">{home.highlights.map((p) => <Item key={p.id} to={p.to} title={p.name} sub={p.sub} team={teamById(p.clubId)} />)}</div></>}
          <h2 className="kicker-caps dy-kicker">Clubes</h2>
          <div className="home-list">{home.clubs.map((c) => <Item key={c.id} to={c.to} title={c.name} sub={c.sub} team={teamById(c.id)} />)}</div>
          {home.table.length > 0 && (<>
            <h2 className="kicker-caps dy-kicker">{home.tableTitle}</h2>
            <div className="home-list">
              {home.table.map((r) => <Link key={r.id} className={`row at-kv ex-tab${r.mine ? " is-mine" : ""}`} to={`${BASE}/tabela`}><span>{r.pos}º {r.name}</span><b>{r.pts} pts · {r.sg > 0 ? "+" : ""}{r.sg}</b></Link>)}
            </div>
          </>)}
          <h2 className="kicker-caps dy-kicker">Competições</h2>
          <div className="home-list">{home.comps.map((c) => <Item key={c.id} to={c.to} title={c.name} sub={c.sub} />)}</div>
        </>)}
      </main>
      <div className="cal-foot dy-foot">
        <Link className="cta" to={`${BASE}/mercado`}>Abrir Mercado<IconArrow className="cta-arrow" /></Link>
      </div>
    </div>
  );
}

// ---------- Clube ----------
const ROW_ICON = { elenco: IconUsers, transferencias: IconMail, jogos: IconCalendar, confrontos: IconTrophy } as const;
export function ClubPage({ career, teamById, id }: { career: Career; teamById: TeamById; id: string }) {
  const m = buildClubPage(career, teamById, id);
  return (
    <div className="home dy at tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/explorar`)} aria-label="Voltar"><IconBack /></button>
        <span className="sub-head-ctx">Clube</span>
      </header>
      <div className="at-id ex-id">
        <Crest team={m.crest} size={48} />
        <span><b className="at-name">{m.name}</b><span className="at-line">{m.sub}</span></span>
      </div>
      <main className="home-main">
        <dl className="at-stats">
          {m.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
        </dl>
        {m.coach && (
          <section className="wk-sec" aria-labelledby="ex-coach">
            <h2 className="kicker-caps dy-kicker" id="ex-coach">Técnico</h2>
            <p className="ex-coach"><b>{m.coach.name}</b>{m.coach.rivalry && <span className="ex-rival"> · {m.coach.rivalry}</span>}</p>
            <p className="wk-note">{m.coach.style}.</p>
            <p className="wk-note">{m.coach.record}.</p>
          </section>
        )}
        <nav className="home-list" aria-label="Clube">
          {m.rows.map((r) => {
            const I = ROW_ICON[r.id as keyof typeof ROW_ICON] || IconList;
            return (
              <Link key={r.id} className="row" to={`${BASE}${r.to}`}>
                <I className="row-icon" />
                <span className="row-body"><span className="row-title">{r.title}</span><span className="row-sub">{r.sub}</span></span>
                <IconChevron className="row-chevron" />
              </Link>
            );
          })}
        </nav>
      </main>
      <div className="cal-foot dy-foot">
        <Link className="cta" to={`${BASE}/explorar`}>Explorar clubes<IconArrow className="cta-arrow" /></Link>
      </div>
    </div>
  );
}
