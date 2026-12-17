// SEMANA-001 (R01, R02 — telas 02 e 03): "Avançar até…" (ritmo da
// carreira: próxima novidade, amanhã de manhã, próxima partida ou uma
// data) e as Notícias por dia (o que aguarda você, hoje, ontem…, com
// filtros por assunto). Dados reais do save; o relógio é o do motor.
import { useState } from "react";
import type { DayModel, NewsDayModel, NewsFilter } from "../domain/day.ts";
import { NEWS_FILTERS, pauseText, shortDate } from "../domain/day.ts";
import { DayGateway, dayStore, type Destination } from "../adapters/day.ts";
import { weekStore } from "../adapters/week.ts";
import { Crest, TabBar, Wordmark } from "../ui/components.tsx";
import { IconAlert, IconArrow, IconCalendar, IconCheck, IconChevron, IconMail, IconSwap, IconTrophy, IconUsers } from "../ui/icons.tsx";
import { BASE, Link, goBack, navigate } from "../ui/router.tsx";
import type { Team } from "../domain/types.ts";
import { WeekStrip } from "./Home.tsx";
import "./home.css";
import "./week.css";
import "./day.css";

function DayHead({ club }: { club: { name: string; season: number; crest: Team } }) {
  return (
    <header className="home-head">
      <Wordmark />
      <Link className="home-club" to={`${BASE}/clube`} aria-label={`${club.name}, temporada ${club.season}. Ver clube`}>
        <Crest team={club.crest} size={32} />
        <span className="home-club-txt"><b>{club.name.toUpperCase()}</b><span>{club.season}</span></span>
      </Link>
    </header>
  );
}

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const weekday = (iso: string) => DIAS[(new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7];
const longDate = (iso: string) => `${weekday(iso)}, ${shortDate(iso).replace(" ", " de ")}`;

// ---------- Avançar até… (tela 02) ----------
export function AdvanceTo({ m, club, onAdvanced, onExpired }: {
  m: DayModel; club: { name: string; season: number; crest: Team };
  onAdvanced: () => Promise<void> | void; onExpired: () => void;
}) {
  const [choice, setChoice] = useState<Destination>(m.nextDecision ? "evento" : m.matchDay ? "partida" : "dia");
  const [date, setDate] = useState(m.tomorrow);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const options: { id: Destination; title: string; sub: string; Icon: (p: { className?: string }) => JSX.Element }[] = [
    { id: "evento", title: m.nextDecision ? "Próxima decisão" : "Próxima novidade", sub: m.nextDecision ? `Recomendado · ${m.nextDecision.title}${m.nextDecision.dueLabel ? `, ${m.nextDecision.dueLabel}` : ""}` : "Para no primeiro acontecimento relevante", Icon: IconCheck },
    { id: "dia", title: "Amanhã de manhã", sub: longDate(m.tomorrow), Icon: IconCalendar },
    { id: "partida", title: "Próxima partida", sub: m.nextMatch ? longDate(m.nextMatch) : "Sem jogo marcado na liga", Icon: IconSwap },
    { id: "data", title: "Escolher uma data", sub: "Consulte a agenda em Jogos", Icon: IconCalendar },
  ];
  const label = choice === "evento" ? (m.nextDecision ? "Ir à próxima decisão" : "Ir à próxima novidade") : choice === "dia" ? "Avançar até amanhã" : choice === "partida" ? "Ir à próxima partida" : `Avançar até ${shortDate(date)}`;
  async function go() {
    if (busy) return;
    if (choice === "partida" && m.matchDay) { navigate(`${BASE}/pre-jogo`); return; }
    setBusy(true); setErr(null);
    const r = await DayGateway.advance(choice, choice === "data" ? date : undefined);
    setBusy(false);
    if (r.ok) {
      if (r.resumo) weekStore.set(r.resumo);
      dayStore.set({ pause: r.pausa, summary: !!r.resumo });
      await onAdvanced();
      navigate(`${BASE}/`, { replace: true });
      return;
    }
    if (r.motivo === "amistoso") navigate(`${BASE}/amistoso`);
    else if (r.motivo === "partida") navigate(`${BASE}/pre-jogo`);
    else if (r.motivo === "sessao") onExpired();
    else setErr(r.motivo === "data-invalida" ? "Escolha uma data depois de hoje." : "Não foi possível avançar. Tente de novo.");
  }
  return (
    <div className="home dy">
      <DayHead club={club} />
      <h1 className="home-title">Avançar até…</h1>
      <p className="home-sub">{m.short}</p>
      <WeekStrip strip={m.strip} />
      <main className="home-main">
        <h2 className="kicker-caps dy-kicker" id="dy-ritmo">Ritmo da carreira</h2>
        <div className="home-list" role="radiogroup" aria-labelledby="dy-ritmo">
          {options.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} className={`row dy-opt${choice === o.id ? " is-on" : ""}`} onClick={() => setChoice(o.id)}>
              <o.Icon className="row-icon" />
              <span className="row-body"><span className="row-title">{o.title}</span><span className="row-sub">{o.sub}</span></span>
              <IconChevron className="row-chevron" />
            </button>
          ))}
        </div>
        {choice === "data" && (
          <label className="dy-date">
            <span>Data</span>
            <input type="date" value={date} min={m.tomorrow} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <h2 className="kicker-caps dy-kicker">Paradas automáticas</h2>
        <p className="dy-note">O avanço pausa quando chega uma decisão nova, no prazo de uma decisão, antes de um amistoso, de um jogo de copa ou de uma partida do seu clube. Nada vence sozinho: no prazo, você decide ou deixa para depois.</p>
        {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}
      </main>
      <div className="cal-foot dy-foot">
        <button type="button" className="cta" onClick={go} aria-disabled={busy || undefined} aria-busy={busy || undefined}>{busy ? "Avançando…" : label}<IconArrow className="cta-arrow" /></button>
        <button type="button" className="link-back" onClick={() => goBack(`${BASE}/`)}>Voltar ao Início</button>
      </div>
      <TabBar current="inicio" />
    </div>
  );
}

// ---------- Notícias (tela 03) ----------
const ITEM_ICON: Record<string, (p: { className?: string }) => JSX.Element> = { clube: IconUsers, mercado: IconMail, competicoes: IconTrophy, mundo: IconCalendar, decisoes: IconCheck };
export function NewsDay({ m, club, filter, onPostpone }: {
  m: NewsDayModel; club: { name: string; season: number; crest: Team }; filter: NewsFilter;
  onPostpone: (key: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="home dy nw">
      <DayHead club={club} />
      <h1 className="home-title">Notícias</h1>
      <p className="home-sub">{m.short}</p>
      <nav className="dy-filters" aria-label="Filtrar notícias">
        {NEWS_FILTERS.map((f) => (
          <Link key={f.id} className={`dy-chip${filter === f.id ? " is-on" : ""}`} aria-current={filter === f.id ? "page" : undefined}
            to={`${BASE}/noticias${f.id === "todas" ? "" : `?filtro=${f.id}`}`}>{f.label}{m.counts[f.id] ? ` ${m.counts[f.id]}` : ""}</Link>
        ))}
      </nav>
      <main className="home-main">
        {(m.waiting.length > 0 || m.attention.length > 0) && (
          <section aria-labelledby="dy-wait">
            <h2 className="kicker-caps dy-kicker" id="dy-wait">Aguardam você</h2>
            <ul className="home-list dy-list">
              {m.waiting.map((d) => (
                <li key={d.key} className="row dy-wait">
                  <IconAlert className="row-icon" />
                  <Link className="row-body" to={`${BASE}${d.to}`}><span className="row-title">{d.title}</span><span className="row-sub">{d.sub}{d.dueLabel ? ` · ${d.dueLabel}` : ""}</span></Link>
                  {d.due && <button type="button" className="dy-later" disabled={busy === d.key} onClick={async () => { setBusy(d.key); await onPostpone(d.key); setBusy(null); }}>Deixar para depois</button>}
                </li>
              ))}
              {m.attention.map((a) => <li key={a.id} className="row nw-item--sq"><IconAlert className="row-icon dy-att" /><span className="row-body"><span className="row-title">{a.text}</span><span className="row-sub">Atenção · elenco</span></span></li>)}
            </ul>
          </section>
        )}
        {m.groups.length ? m.groups.map((g) => (
          <section key={g.key} aria-labelledby={`dy-g-${g.key}`}>
            <h2 className="kicker-caps dy-kicker" id={`dy-g-${g.key}`}>{g.label}</h2>
            <ul className="home-list dy-list">
              {g.items.map((it) => {
                const I = it.level === "atencao" ? IconAlert : ITEM_ICON[it.cat] || IconMail;
                return (
                  <li key={it.key} className={`row nw-item${it.mine ? " is-mine" : ""}`}>
                    <I className={`row-icon${it.level === "atencao" ? " dy-att" : ""}`} />
                    <span className="row-body"><span className="row-title nw-title">{it.title}</span><span className="row-sub nw-meta">{it.cat === "decisoes" ? it.meta : [it.level === "atencao" ? "Atenção" : null, it.meta || null, NEWS_FILTERS.find((f) => f.id === it.cat)?.label].filter(Boolean).join(" · ")}</span></span>
                  </li>
                );
              })}
            </ul>
          </section>
        )) : <p className="wk-note">{filter === "decisoes" ? (m.waiting.length ? "As decisões em aberto estão acima. Quando você decidir, adiar ou deixar vencer, elas ficam registradas aqui." : "Nenhuma decisão registrada ainda.") : `Nenhuma notícia ${filter === "todas" ? "ainda" : "neste filtro"}.`}</p>}
      </main>
      <div className="cal-foot dy-foot">
        <button type="button" className="cta" onClick={() => navigate(`${BASE}/`)}>Voltar ao Início<IconArrow className="cta-arrow" /></button>
      </div>
      <TabBar current="inicio" />
    </div>
  );
}

export { pauseText };
