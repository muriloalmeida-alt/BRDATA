// INICIO-NOTICIAS-001 (R1, R2, R3 — telas 01–04): as Notícias do clube são
// o Início. Cabeçalho, data e faixa da semana; a manchete do clube com a
// decisão do dia (ação visível sem rolar); o que mais aguarda você, o
// próximo jogo compacto e o histórico com filtros; o botão de avançar fixo,
// com a forma de avançar escolhida uma vez (preferência da conta).
import { useEffect, useRef, useState } from "react";
import type { HomeModel } from "../domain/home.ts";
import type { DailyModel, DayModel, NewsDayModel, NewsFilter, AdvanceMode } from "../domain/day.ts";
import { ADVANCE_MODES, MODE_DEST, NEWS_FILTERS, advanceLabel, modeTitle, pauseText, savedTarget, shortDate } from "../domain/day.ts";
import type { NoticesModel } from "../domain/week.ts";
import type { Career } from "../domain/types.ts";
import { AdvancePrefs, DayGateway, dayStore } from "../adapters/day.ts";
import { weekStore } from "../adapters/week.ts";
import { NoticesSheet } from "./Week.tsx";
import { CtaLink, Crest, TabBar, Wordmark } from "../ui/components.tsx";
import { IconAlert, IconArrow, IconBack, IconBell, IconCalendar, IconCheck, IconChevron, IconGift, IconMail, IconPitch, IconSwap, IconTrophy, IconUsers } from "../ui/icons.tsx";
import { BASE, Link, goBack, navigate } from "../ui/router.tsx";
import { Sheet } from "../ui/dialog.tsx";
import "./home.css";
import "./week.css";
import "./day.css";
import "./newshome.css";

// A faixa da semana (segunda a domingo): hoje em destaque, o dia do jogo com borda.
export function WeekStrip({ strip }: { strip: DayModel["strip"] }) {
  return (
    <ol className="dy-strip" aria-label="Semana">
      {strip.map((d) => (
        <li key={d.dia} className={`dy-day${d.hoje ? " is-today" : ""}${d.passado ? " is-past" : ""}${d.marca ? ` is-${d.marca}` : ""}`}
          aria-current={d.hoje ? "date" : undefined}
          aria-label={`${d.rotulo} ${d.numero}${d.hoje ? ", hoje" : ""}${d.marca === "jogo" ? ", jogo" : d.marca === "amistoso" ? ", amistoso" : d.marca === "copa" ? ", copa" : ""}`}>
          <span aria-hidden="true">{d.rotulo.charAt(0)}</span><b aria-hidden="true">{d.numero}</b>
        </li>
      ))}
    </ol>
  );
}

const FORM_WORD = { V: "Vitória", E: "Empate", D: "Derrota" } as const;
const ITEM_ICON: Record<string, (p: { className?: string }) => JSX.Element> = { clube: IconUsers, mercado: IconMail, competicoes: IconTrophy, mundo: IconCalendar, decisoes: IconCheck };
const MODE_ICON: Record<AdvanceMode, (p: { className?: string }) => JSX.Element> = { dia: IconCalendar, decisao: IconAlert, partida: IconSwap, data: IconCalendar };
const ASSUNTO = "brdata:noticias:assunto";
const lembrar = (k: string) => { try { sessionStorage.setItem(ASSUNTO, k); } catch { /* sem armazenamento */ } };

// A escolha da forma de avançar (tela 02): escolher salva e já avança.
function ModeSheet({ m, onPick, onClose, title = "Avançar até…" }: {
  m: DayModel; onPick: (mode: AdvanceMode, date?: string) => void; onClose: () => void; title?: string;
}) {
  const [dataOn, setDataOn] = useState(false);
  const [date, setDate] = useState(m.tomorrow);
  return (
    <Sheet labelledBy="nh-modo-t" describedBy="nh-modo-d" onDismiss={onClose} className="nh-sheet">
      <h2 id="nh-modo-t" className="sheet-title">{title}</h2>
      <p id="nh-modo-d" className="lv-text">Escolha uma vez como o tempo anda. Você troca quando quiser em Mais → Preferências.</p>
      <div className="home-list" role="list">
        {ADVANCE_MODES.map((o) => {
          const I = MODE_ICON[o.id];
          return (
            <button key={o.id} type="button" role="listitem" className={`row dy-opt${o.id === "data" && dataOn ? " is-on" : ""}`}
              onClick={() => { if (o.id === "data") setDataOn(true); else onPick(o.id); }}>
              <I className="row-icon" />
              <span className="row-body"><span className="row-title">{o.title}</span><span className="row-sub">{o.id === "partida" && m.nextMatch ? `${o.sub} · ${shortDate(m.nextMatch)}` : o.sub}</span></span>
              <IconChevron className="row-chevron" />
            </button>
          );
        })}
      </div>
      {dataOn && (
        <>
          <label className="dy-date"><span>Data</span><input type="date" value={date} min={m.tomorrow} onChange={(e) => setDate(e.target.value)} /></label>
          <button type="button" className="cta" data-autofocus onClick={() => onPick("data", date)}>Avançar até {shortDate(date)}<IconArrow className="cta-arrow" /></button>
        </>
      )}
      <button type="button" className="text-btn" onClick={onClose}>Agora não</button>
    </Sheet>
  );
}

// "Definir nova data": o calendário só abre neste toque.
function DateSheet({ min, onPick, onClose }: { min: string; onPick: (date: string) => void; onClose: () => void }) {
  const [date, setDate] = useState(min);
  return (
    <Sheet labelledBy="nh-data-t" onDismiss={onClose}>
      <h2 id="nh-data-t" className="sheet-title">Até que data?</h2>
      <label className="dy-date"><span>Data</span><input type="date" value={date} min={min} onChange={(e) => setDate(e.target.value)} data-autofocus /></label>
      <button type="button" className="cta" onClick={() => onPick(date)}>Avançar até {shortDate(date)}<IconArrow className="cta-arrow" /></button>
      <button type="button" className="text-btn" onClick={onClose}>Agora não</button>
    </Sheet>
  );
}

// A decisão do dia, dentro da manchete: escolher mostra o efeito; confirmar aplica.
function DailyDecision({ d, onAnswer, onLater }: { d: DailyModel; onAnswer: (id: string) => Promise<string | null>; onLater?: () => Promise<void> }) {
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (d.answer) {
    return (
      <div className="nh-done" role="status">
        <p className="nh-done-k"><IconCheck className="nh-done-i" />{d.answer.by === "comissao" ? "Decidido pela comissão" : "Decidido por você"} · {d.answer.label}</p>
        {d.answer.effect && <p className="nh-done-e">{d.answer.effect}</p>}
      </div>
    );
  }
  if (d.other) return <div className="nh-done" role="status"><p className="nh-done-k"><IconCheck className="nh-done-i" />Você já decidiu hoje: {d.other}</p></div>;
  if (!d.options.length) {
    return (
      <div className="nh-acts">
        {d.route && <Link className="nh-act nh-act--main" to={`${BASE}${d.route}`} onClick={() => d.key && lembrar(`dec:${d.key}`)}>Responder</Link>}
        {onLater && <button type="button" className="nh-act" disabled={busy} onClick={async () => { setBusy(true); await onLater(); setBusy(false); }}>Deixar para depois</button>}
      </div>
    );
  }
  const sel = d.options.find((o) => o.id === pick) || null;
  return (
    <div className="nh-dec">
      <div className="nh-acts" role="radiogroup" aria-label="Decisão do dia">
        {d.options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={pick === o.id} className={`nh-act${pick === o.id ? " is-on" : ""}`} onClick={() => { setPick(o.id); setErr(null); }}>{o.label}</button>
        ))}
      </div>
      {sel && (
        <div className="nh-confirm">
          <p className="nh-effect">{sel.effect}</p>
          <button type="button" className="nh-act nh-act--main" aria-busy={busy || undefined} onClick={async () => {
            if (busy) return;
            setBusy(true); setErr(await onAnswer(sel.id)); setBusy(false);
          }}>{busy ? "Confirmando…" : `Confirmar: ${sel.label}`}</button>
        </div>
      )}
      {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}
    </div>
  );
}

export function NewsHome({ m, career, day, daily, news, filter, reward, notices, onChanged, onExpired, onNoticesOpened, onPostpone }: {
  m: HomeModel; career: Career; day: DayModel | null; daily: DailyModel | null; news: NewsDayModel; filter: NewsFilter; reward?: { pending: boolean };
  notices?: NoticesModel; onChanged: () => Promise<void> | void; onExpired: () => void; onNoticesOpened?: () => void;
  onPostpone: (key: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<AdvanceMode | null>(AdvancePrefs.get());
  const [sheet, setSheet] = useState<"modo" | "data" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [last, setLast] = useState(dayStore.get());
  const [later, setLater] = useState<string | null>(null);
  const [bell, setBell] = useState<NoticesModel | null>(null);
  const hlRef = useRef<HTMLElement>(null);
  const going = useRef(false); // toque duplo: o 2º toque chega antes do novo render
  const ended = m.state === "ended";
  const unread = notices ? notices.unread : 0;

  // O diário de hoje existe ao abrir (uma vez por data; o motor não repete).
  // data-dia="pronto" na tela marca o fim desse pedido (os testes esperam
  // por ele antes de mexer no save).
  const [diaPronto, setDiaPronto] = useState(false);
  useEffect(() => {
    if (ended || !day) { setDiaPronto(true); return; }
    let vivo = true;
    setDiaPronto(false);
    DayGateway.ensure().then(async (r) => {
      if (vivo && r.ok && (r.criada || r.mudou)) await onChanged();
      if (vivo) setDiaPronto(true);
    });
    return () => { vivo = false; };
  }, [day?.today, ended]); // eslint-disable-line react-hooks/exhaustive-deps
  // Voltar de uma negociação devolve ao assunto.
  useEffect(() => {
    let k: string | null = null;
    try { k = sessionStorage.getItem(ASSUNTO); sessionStorage.removeItem(ASSUNTO); } catch { /* sem armazenamento */ }
    if (!k) return;
    const el = document.querySelector(`[data-assunto="${CSS.escape(k)}"]`);
    if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("is-back"); }
  }, []);

  const pending = !!daily && !daily.closed && !daily.delegated && !daily.match;
  const target = savedTarget(career);
  async function advance(pick?: AdvanceMode, date?: string) {
    if (busy || going.current) return;
    const md = pick || mode;
    if (pending) { hlRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); setErr("Responda à decisão do dia para avançar."); return; }
    if (!md) { setSheet("modo"); return; }
    if (md === "data" && !date && (!target || target.reached)) { setSheet("data"); return; }
    setBusy(true); going.current = true; setErr(null); setSheet(null);
    const r = await DayGateway.advance(MODE_DEST[md], md === "data" && date ? date : undefined);
    if (r.ok) {
      if (r.resumo) weekStore.set(r.resumo);
      const v = { pause: r.pausa, summary: !!r.resumo };
      dayStore.set(v); setLast(v);
      // O botão só volta depois de a tela mostrar o novo dia (sem toque duplo no dia velho).
      await onChanged();
      setBusy(false); going.current = false;
      window.scrollTo(0, 0);
      if (r.pausa && r.pausa.tipo === "partida" && md === "partida") navigate(`${BASE}/pre-jogo`);
      return;
    }
    setBusy(false); going.current = false;
    if (r.motivo === "data-chegou") { await onChanged(); setSheet("data"); }
    else if (r.motivo === "amistoso") navigate(`${BASE}/amistoso`);
    else if (r.motivo === "partida") navigate(`${BASE}/pre-jogo`);
    else if (r.motivo === "sessao") onExpired();
    else setErr(r.motivo === "em-andamento" ? "Aguarde: o dia ainda está avançando." : r.motivo === "data-invalida" ? "Escolha uma data depois de hoje." : "Não foi possível avançar. Tente de novo.");
  }
  async function pickMode(md: AdvanceMode, date?: string) {
    setMode(md);
    void AdvancePrefs.set(md); // salva (conta + cópia local) e já avança no mesmo gesto
    await advance(md, date);
  }
  async function answer(id: string): Promise<string | null> {
    const r = await DayGateway.answer(id);
    if (r.ok || r.motivo === "ja-respondida") { setErr(null); await onChanged(); return null; }
    if (r.motivo === "sessao") { onExpired(); return null; }
    return r.motivo === "indisponivel" ? "Essa opção não vale mais. Escolha outra." : "Não foi possível registrar. Tente de novo.";
  }

  const pause = last && !ended ? pauseText(last.pause) : null;
  const waiting = news.waiting.filter((w) => !daily || w.key !== daily.key);
  const opp = m.next ? (String(m.next.home.id) === String(m.club.crest.id) ? m.next.away : m.next.home) : null;
  const sub = ended || !day ? m.competition : `${day.title} · ${day.sub}`;
  // Semana de jogo antes do dia do jogo: sem delegação, o botão avança os
  // dias (o jogo é no domingo); com ela, "Preparar partida" leva até lá.
  // Semana de amistoso: o botão avança os dias até o sábado do amistoso; o
  // amistoso pode ser jogado antes pelo link abaixo do botão.
  const friendlyToday = !!day && day.strip.some((d) => d.hoje && d.marca === "amistoso");
  const cta = m.cta.action === "avancar-semana" || (m.cta.action === "preparar" && !!day && !day.matchDay && !(career.diario && career.diario.delegar))
    || (m.cta.action === "amistoso" && !!day && !friendlyToday);
  const label = pending ? "Decida o dia para avançar" : advanceLabel(mode, career);

  return (
    <div className="home dy nw nh" data-dia={diaPronto ? "pronto" : "abrindo"}>
      <header className="home-head">
        <Wordmark />
        {notices && (
          <button type="button" className="home-bell" aria-label={unread ? `Avisos, ${unread} ${unread === 1 ? "novo" : "novos"}` : "Avisos"}
            onClick={() => { setBell(notices); if (unread) onNoticesOpened?.(); }}>
            <IconBell />{unread > 0 && <span className="home-bell-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
          </button>
        )}
        <Link className="home-club" to={`${BASE}/clube`} aria-label={`${m.club.name}, temporada ${m.club.season}. Ver clube`}>
          <Crest team={m.club.crest} size={32} />
          <span className="home-club-txt"><b>{m.club.name.toUpperCase()}</b><span>{m.club.season}</span></span>
        </Link>
      </header>

      <h1 className="home-title">{ended ? "Temporada encerrada." : "Notícias"}</h1>
      <p className="home-sub">{sub}</p>
      {day && !ended && <WeekStrip strip={day.strip} />}

      {/* Manchete do clube + decisão do dia (no dia de jogo, o jogo). */}
      {daily && !ended ? (
        <section ref={hlRef} className={`home-match dy-hl nh-hl${daily.match ? " nh-hl--jogo" : ""}`} aria-labelledby="nh-hl-t" data-assunto="destaque">
          <div className="home-match-photo" aria-hidden="true" />
          <div className="dy-hl-body">
            <p className="dy-hl-kicker">{daily.match ? "Dia de jogo" : daily.origin === "evento" ? "Seu clube · hoje" : "Comissão técnica · hoje"}</p>
            {daily.match && m.next ? (
              <>
                <div className="home-teams nh-teams" id="nh-hl-t">
                  <span className="home-team"><Crest team={m.next.home} size={48} /><b>{m.next.home.name}</b></span>
                  <span className="home-vs" aria-label="contra">×</span>
                  <span className="home-team"><Crest team={m.next.away} size={48} /><b>{m.next.away.name}</b></span>
                </div>
                <p className="home-date">{m.next.line}</p>
                <div className="nh-acts"><Link className="nh-act" to={`${BASE}/escalacao`}>Escalação</Link></div>
              </>
            ) : <p className="dy-hl-title nh-hl-title" id="nh-hl-t">{daily.headline}</p>}
            {!daily.integrated && daily.title && !daily.match && <p className="nh-q-k">Decisão do dia · {daily.title}</p>}
            {(!daily.match || daily.options.length > 0) && <p className="dy-hl-sub">{daily.question}</p>}
            <DailyDecision key={daily.date} d={daily} onAnswer={answer} onLater={daily.key && !daily.closed && day && day.decisions.some((x) => x.key === daily.key && x.due) ? async () => { await onPostpone(daily.key as string); } : undefined} />
          </div>
        </section>
      ) : (
        <section className="home-match" aria-label="Próximo jogo">
          <div className="home-match-photo" aria-hidden="true" />
          <div className="home-match-body home-match-empty"><p className="home-date">{ended ? `Temporada ${m.club.season} concluída` : m.next ? m.next.line : "Sem jogo do seu clube nesta rodada"}</p></div>
        </section>
      )}

      <main className="home-main">
        {pause && <p className="dy-pause" role="status">{pause}</p>}
        {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}
        {cta ? (
          <button type="button" className="cta" onClick={() => advance()} aria-disabled={busy || pending || undefined} aria-busy={busy || undefined}>
            {busy ? "Avançando…" : label}<IconArrow className="cta-arrow" />
          </button>
        ) : <CtaLink cta={m.cta} className="cta" />}
        {cta && m.cta.action === "amistoso" && <CtaLink cta={{ ...m.cta, label: "Jogar o amistoso agora" }} className="text-btn nh-alt" />}
        {cta && mode && <p className="nh-mode">Forma de avançar: <b>{modeTitle(mode)}</b>{mode === "data" && target && !target.reached ? ` · até ${shortDate(target.date)}` : ""}{career.diario?.delegar ? " · rotinas com a comissão" : ""} · <Link to={`${BASE}/mais/preferencias`}>Alterar</Link></p>}
        {last?.summary && !ended && weekStore.get() && <Link className="text-btn dy-summary" to={`${BASE}/semana`}>Ver resumo da semana</Link>}

        {/* Demais pendências. */}
        {(waiting.length > 0 || m.alerts.length > 0 || m.continental || news.attention.length > 0 || reward?.pending || (m.optionalFriendly && !ended)) && (
          <section id="nh-pend" aria-labelledby="nh-pend-t">
            <h2 className="kicker-caps dy-kicker" id="nh-pend-t">Aguardam você</h2>
            <ul className="home-list dy-list">
              {waiting.map((d) => (
                <li key={d.key} className="row dy-wait" data-assunto={`dec:${d.key}`}>
                  <IconAlert className="row-icon" />
                  <Link className="row-body" to={`${BASE}${d.to}`} onClick={() => lembrar(`dec:${d.key}`)}><span className="row-title">{d.title}</span><span className="row-sub">{d.sub}{d.dueLabel ? ` · ${d.dueLabel}` : ""}</span></Link>
                  {d.due && <button type="button" className="dy-later" disabled={later === d.key} onClick={async () => { setLater(d.key); await onPostpone(d.key); setLater(null); }}>Deixar para depois</button>}
                </li>
              ))}
              {m.alerts.map((a) => (
                <li key={a.id} className="row dy-wait">
                  <IconAlert className="row-icon dy-att" />
                  <Link className="row-body" to={a.id === "escalacao" ? `${BASE}/escalacao` : `${BASE}/proposta-clube`}><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></Link>
                </li>
              ))}
              {m.continental && (
                <li className="row dy-wait">
                  <IconPitch className="row-icon" />
                  <Link className="row-body" to={`${BASE}/partida?iniciar=continental`}><span className="row-title">{m.continental.home ? "Em casa" : "Fora"} contra {m.continental.opponent}</span><span className="row-sub">{m.continental.line}</span></Link>
                </li>
              )}
              {m.optionalFriendly && !ended && (
                <li className="row dy-wait">
                  <IconPitch className="row-icon" />
                  <Link className="row-body" to={`${BASE}/amistoso`}><span className="row-title">Amistoso desta semana</span><span className="row-sub">Opcional · {m.optionalFriendly.invites} {m.optionalFriendly.invites === 1 ? "convite" : "convites"}</span></Link>
                </li>
              )}
              {reward?.pending && (
                <li className="row dy-wait">
                  <IconGift className="row-icon" />
                  <Link className="row-body" to={`${BASE}/recompensa`}><span className="row-title">Recompensa diária</span><span className="row-sub">Disponível hoje</span></Link>
                </li>
              )}
              {news.attention.map((a) => <li key={a.id} className="row nw-item--sq"><IconAlert className="row-icon dy-att" /><span className="row-body"><span className="row-title">{a.text}</span><span className="row-sub">Atenção · elenco</span></span></li>)}
            </ul>
          </section>
        )}

        {/* Próximo jogo, compacto (no dia de jogo ele já é a manchete). */}
        {m.next && opp && !(daily && daily.match) && (
          <section aria-labelledby="nh-jogo-t">
            <h2 className="kicker-caps dy-kicker" id="nh-jogo-t">Próximo jogo · {m.competition}</h2>
            <div className="home-list">
              <Link className="row nh-next" to={`${BASE}/pre-jogo`}>
                <Crest team={opp} size={40} />
                <span className="row-body"><span className="row-title"><span className="home-team nh-inline"><b>{m.next.home.name}</b></span> × <span className="home-team nh-inline"><b>{m.next.away.name}</b></span></span><span className="row-sub home-date">{m.next.line}</span>{m.next.phase && <span className="row-sub home-phase">{m.next.phase}</span>}</span>
                <IconChevron className="row-chevron" />
              </Link>
              {(m.position !== null || m.form.length > 0) && (
                <div className="row home-stats">
                  {m.position !== null && <Link className="home-pos" to={`${BASE}/tabela`} aria-label={`${m.position}º na tabela. Ver tabela`}><b>{m.position}<sup>º</sup></b><span>na tabela</span></Link>}
                  {m.form.length > 0 && (
                    <span className="home-form">
                      <span className="home-form-label">Últimos jogos</span>
                      <span className="home-form-chips" role="list" aria-label="Últimos jogos, do mais antigo ao mais recente">
                        {m.form.map((r, i) => <span key={i} role="listitem" className={`chip chip--${r}`} aria-label={FORM_WORD[r]}>{r}</span>)}
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* O histórico: filtros, hoje, ontem… */}
        <h2 className="kicker-caps dy-kicker" id="nh-hist">Manchetes</h2>
        <nav className="dy-filters nh-filters" aria-label="Filtrar notícias">
          {NEWS_FILTERS.map((f) => (
            <Link key={f.id} className={`dy-chip${filter === f.id ? " is-on" : ""}`} aria-current={filter === f.id ? "page" : undefined} replace
              to={`${BASE}/${f.id === "todas" ? "" : `?filtro=${f.id}`}`}>{f.label}{news.counts[f.id] ? ` ${news.counts[f.id]}` : ""}</Link>
          ))}
        </nav>
        {news.groups.length ? news.groups.map((g) => (
          <section key={g.key} aria-labelledby={`nh-g-${g.key}`}>
            <h3 className="kicker-caps dy-kicker" id={`nh-g-${g.key}`}>{g.label}</h3>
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
        )) : <p className="wk-note">{filter === "decisoes" ? "Nenhuma decisão registrada ainda." : `Nenhuma notícia ${filter === "todas" ? "ainda" : "neste filtro"}.`}</p>}
      </main>

      {bell && <NoticesSheet m={bell} decisions={day && !ended ? day.decisions : []} onClose={() => setBell(null)} />}
      <TabBar current="inicio" />
      {sheet === "modo" && day && <ModeSheet m={day} onPick={pickMode} onClose={() => setSheet(null)} />}
      {sheet === "data" && day && <DateSheet min={day.tomorrow} onPick={(dt) => advance("data", dt)} onClose={() => setSheet(null)} />}
    </div>
  );
}

// Mais → Preferências: forma de avançar e delegação de rotinas.
export function PreferencesScreen({ career, onChanged }: { career: Career; onChanged: () => Promise<void> | void }) {
  const [mode, setMode] = useState<AdvanceMode | null>(AdvancePrefs.get());
  const [deleg, setDeleg] = useState(!!(career.diario && career.diario.delegar));
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="hb nh-prefs">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/mais`)} aria-label="Voltar"><IconBack /></button>
        <Wordmark />
        <span className="sub-head-ctx">Mais</span>
      </header>
      <h1 className="screen-title">Preferências</h1>
      <span className="tb-bar" aria-hidden="true" />
      <main className="home-main">
        <h2 className="kicker-caps dy-kicker" id="nh-fa">Forma de avançar</h2>
        <div className="home-list" role="radiogroup" aria-labelledby="nh-fa">
          {ADVANCE_MODES.map((o) => {
            const I = MODE_ICON[o.id];
            return (
              <button key={o.id} type="button" role="radio" aria-checked={mode === o.id} className={`row dy-opt${mode === o.id ? " is-on" : ""}`}
                onClick={async () => { setMode(o.id); await AdvancePrefs.set(o.id); setMsg(`Forma de avançar: ${o.title}.`); }}>
                <I className="row-icon" />
                <span className="row-body"><span className="row-title">{o.title}</span><span className="row-sub">{o.sub}</span></span>
                {mode === o.id && <IconCheck className="row-chevron" />}
              </button>
            );
          })}
        </div>
        <p className="dy-note">Vale para esta conta em todos os aparelhos. A data de "Até uma data" é escolhida no próprio botão de avançar.</p>
        <h2 className="kicker-caps dy-kicker" id="nh-dl">Rotinas do dia</h2>
        <div className="home-list">
          <button type="button" role="switch" aria-checked={deleg} className={`row dy-opt${deleg ? " is-on" : ""}`} aria-labelledby="nh-dl-t" aria-describedby="nh-dl-d"
            onClick={async () => {
              const v = !deleg;
              const r = await DayGateway.setDelegation(v);
              if (!r.ok) { setMsg("Não foi possível salvar. Tente de novo."); return; }
              setDeleg(v); setMsg(v ? "A comissão decide as rotinas do dia que você deixar sem resposta." : "Você responde todas as decisões do dia.");
              await onChanged();
            }}>
            <IconUsers className="row-icon" />
            <span className="row-body"><span className="row-title" id="nh-dl-t">Delegar rotinas à comissão</span><span className="row-sub" id="nh-dl-d">{deleg ? "Ligado · a comissão escolhe a opção que não mexe nos seus ajustes; fica registrado no histórico" : "Desligado · o dia só fecha com a sua resposta"}</span></span>
            <span className={`nh-switch${deleg ? " is-on" : ""}`} aria-hidden="true" />
          </button>
        </div>
        <p className="dy-note">Propostas, compromissos, bloqueios e partidas sempre esperam você.</p>
        {msg && <p className="dy-pause" role="status">{msg}</p>}
      </main>
      <TabBar current="mais" />
    </div>
  );
}
