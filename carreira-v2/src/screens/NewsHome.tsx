// INICIO-NOTICIAS-001 (R1, R2, R3 — telas 01–04): as Notícias do clube são
// o Início. Cabeçalho, data e faixa da semana; a manchete do clube com a
// decisão do dia (ação visível sem rolar); o que mais aguarda você, o
// próximo jogo compacto e o histórico com filtros; o botão de avançar fixo,
// com a forma de avançar escolhida uma vez (preferência da conta).
import { useEffect, useRef, useState } from "react";
import type { HomeModel } from "../domain/home.ts";
import type { DailyModel, DayModel, NewsDayItem, NewsDayModel, NewsFilter, AdvanceMode } from "../domain/day.ts";
import { ADVANCE_MODES, MODE_DEST, NEWS_FILTERS, advanceLabel, homeNews, matchDateLabel, modeTitle, pauseText, savedTarget, shortDate, toggleOpen } from "../domain/day.ts";
import type { HomeNewsItem } from "../domain/day.ts";
import type { NoticesModel } from "../domain/week.ts";
import type { Career } from "../domain/types.ts";
import { AdvancePrefs, DayGateway, dayStore } from "../adapters/day.ts";
import { weekStore } from "../adapters/week.ts";
import { isSunday } from "../domain/weekreview.ts";
import { NoticesSheet } from "./Week.tsx";
import { CtaLink, Crest, TabBar, Wordmark } from "../ui/components.tsx";
import { IconAlert, IconArrow, IconBack, IconBall, IconBell, IconCalendar, IconCheck, IconChevron, IconDown, IconGift, IconList, IconMail, IconPitch, IconPlus, IconShield, IconSwap, IconTactic, IconTraining, IconTrophy, IconUsers } from "../ui/icons.tsx";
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
          <span aria-hidden="true">{d.rotulo.charAt(0) + d.rotulo.slice(1, 3).toLowerCase()}</span><b aria-hidden="true">{d.numero}</b>
        </li>
      ))}
    </ol>
  );
}

const FORM_WORD = { V: "Vitória", E: "Empate", D: "Derrota" } as const;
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
    <Sheet labelledBy="nh-modo-t" describedBy="nh-modo-d" onDismiss={onClose} className="nh-sheet tl">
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
    <Sheet labelledBy="nh-data-t" onDismiss={onClose} className="nh-sheet tl">
      <h2 id="nh-data-t" className="sheet-title">Até que data?</h2>
      <label className="dy-date"><span>Data</span><input type="date" value={date} min={min} onChange={(e) => setDate(e.target.value)} data-autofocus /></label>
      <button type="button" className="cta" onClick={() => onPick(date)}>Avançar até {shortDate(date)}<IconArrow className="cta-arrow" /></button>
      <button type="button" className="text-btn" onClick={onClose}>Agora não</button>
    </Sheet>
  );
}

// HOME-REDESIGN-005 (HOME-03): a decisão do dia. Pendente: a pergunta, o
// contexto e as opções no próprio cartão. AUDITORIA-TELAS-006 (TL-120): um
// toque na opção já decide (sem "Confirmar"); o toque duplo não salva duas
// vezes e o erro mantém a decisão pendente, sem sucesso falso. Resolvida: uma linha com check, a opção e o chevron; tocar abre
// o efeito registrado (e, se foi a comissão, isso).
const curtas = (labels: string[]) => labels.length <= 2 && labels.every((l) => l.length <= 18);
function DailyDecision({ d, onAnswer, onLater }: { d: DailyModel; onAnswer: (id: string) => Promise<string | null>; onLater?: () => Promise<void> }) {
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  if (d.answer || d.other) {
    const label = d.answer ? d.answer.label : (d.other as string);
    const detail = [d.answer && d.answer.effect, d.answer && d.answer.by === "comissao" ? "Decidida pela comissão." : null, !d.answer ? "Decidida em outro módulo." : null].filter(Boolean) as string[];
    const inner = (
      <>
        <span className="nh-done-ic" aria-hidden="true"><IconCheck /></span>
        <b className="nh-done-l">{label}</b>
        {detail.length > 0 && <IconDown className={`nh-chev${more ? " is-up" : ""}`} />}
      </>
    );
    return (
      <div className="nh-done" role="status">
        {detail.length ? <button type="button" className="nh-done-row" aria-expanded={more} aria-controls="nh-done-e" onClick={() => setMore(!more)}>{inner}</button> : <div className="nh-done-row">{inner}</div>}
        {detail.length > 0 && more && <div className="nh-done-e" id="nh-done-e">{detail.map((t) => <p key={t}>{t}</p>)}</div>}
      </div>
    );
  }
  // A mais curta lidera; a outra é o contexto.
  const [lead, other] = [d.question, d.headline].filter(Boolean).sort((a, b) => a.length - b.length).concat([""]) as [string, string];
  const ctx = other && other !== lead ? other : null;
  if (!d.options.length) {
    const n = (d.route ? 1 : 0) + (onLater ? 1 : 0);
    return (
      <div className="nh-dec">
        <p className="nh-q">{lead}</p>
        {ctx && <p className="nh-ctx">{ctx}</p>}
        {n > 0 && (
          <div className={`nh-acts ${n === 2 ? "nh-acts--2" : "nh-acts--col"}`}>
            {d.route && <Link className="nh-act nh-act--main" to={`${BASE}${d.route}`} onClick={() => d.key && lembrar(`dec:${d.key}`)}>Responder</Link>}
            {onLater && <button type="button" className="nh-act" disabled={busy} onClick={async () => { setBusy(true); await onLater(); setBusy(false); }}>Deixar para depois</button>}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="nh-dec">
      <p className="nh-q" id="nh-dec-q">{lead}</p>
      {ctx && <p className="nh-ctx">{ctx}</p>}
      <div className={`nh-acts ${curtas(d.options.map((o) => o.label)) ? "nh-acts--2" : "nh-acts--col"}`} role="group" aria-labelledby="nh-dec-q" aria-busy={busy || undefined}>
        {d.options.map((o) => (
          <button key={o.id} type="button" className={`nh-act nh-opt${pick === o.id ? " is-on" : ""}`} aria-disabled={busy || undefined}
            onClick={async () => {
              if (busy) return;
              setPick(o.id); setErr(null); setBusy(true);
              const e = await onAnswer(o.id);
              setBusy(false); setErr(e); if (e) setPick(null);
            }}>{busy && pick === o.id ? "Decidindo…" : o.label}</button>
        ))}
      </div>
      {/* DIARIO-TREINO-005: a decisão com opções e tela própria (o treino da
          semana) também deixa ajustar lá; aplicar na tela responde o dia. */}
      {d.route && <Link className="nh-adj" to={`${BASE}${d.route}`}>{d.route === "/treino" ? "Ajustar no Treino" : "Abrir"}</Link>}
      {/* VISUAL-001 (etapa 2): a mesma decisão em tela cheia, com o efeito de cada opção. */}
      {!d.route && <Link className="nh-full" to={`${BASE}/decisao`}>Ver efeitos</Link>}
      {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}
    </div>
  );
}

// HOME-NOTICIAS-002 (R03): uma manchete; abre no lugar (sem nova página) e só
// quando há algo real a mostrar (desfecho da decisão daquele dia ou atalho).
const LABEL_ICON: Record<string, (p: { className?: string }) => JSX.Element> = {
  "Médico": IconPlus, Mercado: IconSwap, "Competições": IconTrophy, Mundo: IconBall, Clube: IconList, "Comissão": IconUsers, Diretoria: IconShield, SAF: IconShield, "Decisões": IconCheck,
};
function NewsRow({ it, open, onToggle, when }: { it: NewsDayItem; open: boolean; onToggle: (key: string) => void; when?: string }) {
  const I = it.level === "atencao" && it.label !== "Médico" ? IconAlert : LABEL_ICON[it.label] || IconMail;
  const can = !!(it.body || it.link);
  const id = `nh-it-${it.key.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  const head = (
    <>
      <span className="nh-k">{[it.label, when || it.turn].filter(Boolean).join(" · ")}</span>
      <span className="row-title nw-title nh-t">{it.title}</span>
      {it.cat === "decisoes" && it.meta && <span className="row-sub nw-meta">{it.meta}</span>}
    </>
  );
  return (
    <li className={`nw-item nh-item${open ? " is-open" : ""}${it.mine ? " is-mine" : ""}${it.level === "atencao" ? " is-att" : ""}`} data-key={it.key}>
      <span className="nh-ico" aria-hidden="true"><I /></span>
      <div className="nh-item-main">
        {can ? (
          <button type="button" className="nh-item-head" aria-expanded={open} aria-controls={id} onClick={() => onToggle(it.key)}>
            {head}<IconDown className={`nh-chev${open ? " is-up" : ""}`} />
          </button>
        ) : <div className="nh-item-head">{head}</div>}
        {can && open && (
          <div className="nh-item-more" id={id}>
            {it.body && <p>{it.body}</p>}
            {it.link && <Link className="nh-item-link" to={`${BASE}${it.link.to}`}>{it.link.label}<IconChevron className="nh-item-link-i" /></Link>}
          </div>
        )}
      </div>
    </li>
  );
}

// R04: estado de abertura só na sessão do navegador (por save e por dia).
type OpenState = { seen: string[]; hl: string[]; open: string[] };
const OPEN_KEY = (career: Career, today: string | null) => `brdata:noticias:abertas:${career.clubId}:${career.seasonYear}:${today || "-"}`;
function readOpen(k: string): OpenState | null {
  try { const v = JSON.parse(sessionStorage.getItem(k) || "null"); return v && Array.isArray(v.open) && Array.isArray(v.seen) && Array.isArray(v.hl) ? v : null; } catch { return null; }
}
// Guarda só o dia atual (os dias passados saem).
function writeOpen(k: string, v: OpenState) {
  try {
    for (const x of Object.keys(sessionStorage)) if (x !== k && x.startsWith("brdata:noticias:abertas:")) sessionStorage.removeItem(x);
    sessionStorage.setItem(k, JSON.stringify(v));
  } catch { /* sem armazenamento */ }
}

export function NewsHome({ m, career, day, daily, news, filter, history = false, reward, notices, onChanged, onExpired, onNoticesOpened, onPostpone }: {
  m: HomeModel; career: Career; day: DayModel | null; daily: DailyModel | null; news: NewsDayModel; filter: NewsFilter; history?: boolean; reward?: { pending: boolean };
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

  // HOME-07: as últimas notícias reais (sem repetir a manchete da decisão
  // nem o mesmo placar); a primeira que tem conteúdo abre sozinha uma vez
  // por dia, e o que o técnico fechou não reabre.
  const items: HomeNewsItem[] = history ? [] : homeNews(news, daily ? [daily.headline] : [], 5);
  const openKey = OPEN_KEY(career, news.today);
  const [opened, setOpened] = useState<OpenState>(() => readOpen(openKey) || { seen: [], hl: [], open: [] });
  const openKeyRef = useRef(openKey);
  useEffect(() => {
    if (openKeyRef.current !== openKey) { openKeyRef.current = openKey; setOpened(readOpen(openKey) || { seen: [], hl: [], open: [] }); }
  }, [openKey]);
  const firstOpen = items.find((i) => i.body || i.link);
  useEffect(() => {
    if (history || !diaPronto || ended || !firstOpen || opened.seen.length) return;
    const v = { seen: [firstOpen.key], hl: [firstOpen.key], open: opened.open.length ? opened.open : [firstOpen.key] };
    setOpened(v); writeOpen(openKey, v);
  }, [opened, history, diaPronto, ended, firstOpen?.key, openKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (key: string) => setOpened((o) => { const v = { ...o, seen: o.seen.length ? o.seen : [key], open: toggleOpen(o.open, key) }; writeOpen(openKey, v); return v; });

  const pending = !!daily && !daily.closed && !daily.delegated && !daily.match;
  const target = savedTarget(career);
  async function advance(pick?: AdvanceMode, date?: string) {
    if (busy || going.current) return;
    const md = pick || mode;
    if (pending) { hlRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); setErr("Responda à decisão do dia para avançar."); return; }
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

  const header = (
    <header className="home-head nh-head">
      {history
        ? <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/`)} aria-label="Voltar"><IconBack /></button>
        : <Wordmark />}
      {notices && (
        <button type="button" className="home-bell" aria-label={unread ? `Avisos, ${unread} ${unread === 1 ? "novo" : "novos"}` : "Avisos"}
          onClick={() => { setBell(notices); if (unread) onNoticesOpened?.(); }}>
          <IconBell />{unread > 0 && <span className="home-bell-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
        </button>
      )}
      <Link className="home-club" to={`${BASE}/clube`} aria-label={`${m.club.name}, temporada ${m.club.season}. Ver clube`}>
        <Crest team={m.club.crest} size={30} />
      </Link>
    </header>
  );

  // "Ver todas": o histórico completo, com o filtro e os dias.
  if (history) {
    return (
      <div className="home dy nw nh nh--hist tl" data-dia="pronto">
        {header}
        <div className="nh-titlerow"><h1 className="home-title nh-title">Notícias</h1></div>
        <main className="home-main nh-main">
          <label className="nh-filter">
            <span className="sr-only">Filtrar notícias</span>
            <select value={filter} onChange={(e) => { const f = e.target.value as NewsFilter; navigate(`${BASE}/?filtro=${f}`, { replace: true }); }}>
              {NEWS_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}{news.counts[f.id] ? ` (${news.counts[f.id]})` : ""}</option>)}
            </select>
            <IconDown className="nh-filter-i" />
          </label>
          {news.groups.length ? news.groups.map((g) => (
            <section key={g.key} aria-labelledby={`nh-g-${g.key}`} className="nh-news">
              <h2 className="nh-day" id={`nh-g-${g.key}`}>{g.label}</h2>
              <ul className="nh-list">
                {g.items.map((it) => <NewsRow key={it.key} it={it} open={opened.open.includes(it.key)} onToggle={toggle} />)}
              </ul>
            </section>
          )) : <p className="wk-note">{filter === "decisoes" ? "Nenhuma decisão registrada ainda." : `Nenhuma notícia ${filter === "todas" ? "ainda" : "neste filtro"}.`}</p>}
        </main>
        {bell && <NoticesSheet m={bell} decisions={day && !ended ? day.decisions : []} onClose={() => setBell(null)} />}
        <TabBar current="inicio" />
      </div>
    );
  }

  const pause = last && !ended ? pauseText(last.pause) : null;
  const waiting = news.waiting.filter((w) => !daily || w.key !== daily.key);
  // Semana de jogo antes do dia do jogo: sem delegação, o botão avança os
  // dias (o jogo é no domingo); com ela, "Preparar partida" leva até lá.
  // Semana de amistoso: o botão avança os dias até o sábado do amistoso; o
  // amistoso pode ser jogado antes pelo link abaixo do botão.
  const friendlyToday = !!day && day.strip.some((d) => d.hoje && d.marca === "amistoso");
  const cta = m.cta.action === "avancar-semana" || (m.cta.action === "preparar" && !!day && !day.matchDay && !(career.diario && career.diario.delegar))
    || (m.cta.action === "amistoso" && !!day && !friendlyToday);
  const label = pending ? "Decida o dia para avançar" : advanceLabel(mode, career);
  // HOME-06: competição e rodada à direita; a data relativa no cartão.
  const lineParts = m.next ? m.next.line.split(" · ") : [];
  const roundTxt = lineParts.find((x) => /^RODADA /.test(x));
  const dateTxt = day ? matchDateLabel(day.nextMatch, day.today) : null;
  const when = dateTxt || lineParts.filter((x) => !/^RODADA /.test(x)).join(" · ");
  // DIARIO-RITMO-004: dia livre não tem decisão nem boletim.
  const decShown = !!daily && !ended && !daily.free && !(daily.match && !daily.options.length && !daily.route && !daily.answer && !daily.other);
  const status = !daily ? null : daily.closed ? { k: "ok", t: "Resolvida" } : daily.delegated ? { k: "dl", t: "Com a comissão" } : { k: "pend", t: "Pendente" };
  const hasAlerts = waiting.length > 0 || m.alerts.length > 0 || !!m.continental || news.attention.length > 0 || !!reward?.pending || (!!m.optionalFriendly && !ended);

  // VISUAL-001: a contagem vira número grande ("3 / DIAS"); o texto inteiro
  // continua no nó (leitor de tela e testes leem "Jogo em 3 dias").
  const count = day && !ended && day.countdown ? day.countdown : null;
  const countNode = count ? (() => {
    const n = /^Jogo em (\d+) dias$/.exec(count);
    if (n) return <span className="nh-count"><span className="sr-only">Jogo em </span><b>{n[1]}</b><span className="nh-count-u"> dias</span></span>;
    // Dia de jogo: o "Hoje" já está no alto do cartão; no centro, o "VS".
    if (count === "Jogo hoje") return <span className="nh-count nh-count--vs"><span className="sr-only">Jogo hoje</span></span>;
    return <span className="nh-count"><span className="sr-only">Jogo </span><b className="nh-count-w">{count.replace(/^Jogo /, "")}</b></span>;
  })() : null;
  const tiles = [
    { id: "treino", label: "Treino", to: `${BASE}/treino`, I: IconTraining, q: m.quick.treino },
    { id: "time", label: "Time", to: `${BASE}/escalacao`, I: IconTactic, q: m.quick.time },
    { id: "mercado", label: "Mercado", to: `${BASE}/mercado`, I: IconSwap, q: m.quick.mercado },
  ];
  // "+1 dia" ao lado do botão principal quando a forma de avançar é outra.
  const oneDay = cta && !ended && !pending && !!day && !!mode && mode !== "dia";

  return (
    <div className="home dy nw nh tl" data-dia={diaPronto ? "pronto" : "abrindo"}>
      {header}

      <div className="nh-titlerow">
        <h1 className="home-title nh-title">{ended ? "Temporada encerrada." : "Hoje"}</h1>
      </div>
      <p className="home-sub nh-sub">{ended || !day ? m.competition : `${day.fullDate} · ${day.period}`}</p>
      {day && !ended && <WeekStrip strip={day.strip} />}

      <main className="home-main nh-main">
        {ended && <p className="nh-ended">Temporada {m.club.season} concluída</p>}

        {/* VISUAL-001: o próximo jogo em destaque (escudos, contagem, forma). */}
        {!ended && (
          <section aria-labelledby="nh-jogo-t" className="nh-sec nh-hero">
            <div className="nh-sec-head">
              <h2 className="nh-sec-t" id="nh-jogo-t">Próximo jogo</h2>
              {m.next && <span className="nh-sec-r">{[m.competition, roundTxt ? roundTxt.replace("RODADA", "Rodada") : null].filter(Boolean).join(" · ")}</span>}
            </div>
            {m.next ? (
              <div className="nh-game">
                <Link className="nh-game-main" to={`${BASE}/pre-jogo`}>
                  <span className="nh-game-when">{when}{m.next.phase ? ` · ${m.next.phase}` : ""}</span>
                  <span className="nh-game-teams">
                    <span className="nh-gt"><Crest team={m.next.home} size={52} /><b>{m.next.home.name}</b></span>
                    <span className="nh-vs">{countNode ? <><span className="sr-only">contra. </span>{countNode}</> : <span aria-label="contra">×</span>}</span>
                    <span className="nh-gt nh-gt--away"><Crest team={m.next.away} size={52} /><b>{m.next.away.name}</b></span>
                  </span>
                </Link>
                {m.form.length > 0 && (
                  <div className="nh-game-foot">
                    <span className="nh-form-l">Forma</span>
                    <span className="nh-form" role="list" aria-label="Últimos jogos, do mais antigo ao mais recente">
                      {m.form.map((r, i) => <span key={i} role="listitem" className={`nh-chip nh-chip--${r}`} aria-label={FORM_WORD[r]}>{r}</span>)}
                    </span>
                  </div>
                )}
              </div>
            ) : <p className="nh-empty">Nenhum jogo marcado no calendário.</p>}
          </section>
        )}

        {/* HOME-03: a decisão do dia, com as opções no cartão. */}
        {decShown && daily && status && (
          <section ref={hlRef} className={`nh-sec nh-hl nh-hl--${status.k}`} aria-labelledby="nh-dec-t" data-assunto="destaque">
            <div className="nh-sec-head"><h2 className="nh-sec-t" id="nh-dec-t">Decisão do dia</h2><span className={`nh-status nh-status--${status.k}`}>{status.t}</span></div>
            <DailyDecision key={`${daily.date}:${daily.key || ""}`} d={daily} onAnswer={answer}
              onLater={daily.key && !daily.closed && day && day.decisions.some((x) => x.key === daily.key && x.due) ? async () => { await onPostpone(daily.key as string); } : undefined} />
          </section>
        )}
        {pause && <p className="dy-pause" role="status">{pause}</p>}
        {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}

        {/* VISUAL-001: três atalhos do dia e dois números (tabela e caixa). */}
        {!ended && (
          <nav className="nh-tiles" aria-label="Atalhos do dia">
            {tiles.map(({ id, label, to, I, q }) => (
              <Link key={id} className={`nh-tile nh-tile--${q.tone}`} to={to}>
                <I className="nh-tile-i" /><b className="nh-tile-t">{label}</b><span className="nh-tile-s">{q.sub}</span>
              </Link>
            ))}
          </nav>
        )}
        {(m.position !== null || m.cash) && (
          <div className={`nh-stats${m.position !== null && m.cash ? "" : " nh-stats--1"}`}>
            {m.position !== null && (
              <Link className="nh-stat nh-pos" to={`${BASE}/tabela`} aria-label={`${m.position}º na tabela${m.points !== null ? `, ${m.points} pontos` : ""}. Ver tabela`}>
                <span className="nh-stat-k">Tabela</span><b>{m.position}º</b>{m.points !== null && <span className="nh-stat-s">{m.points} pts</span>}
              </Link>
            )}
            {m.cash && (
              <Link className="nh-stat" to={`${BASE}/financas`} aria-label={`Caixa ${m.cash}. Ver finanças`}>
                <span className="nh-stat-k">Caixa</span><b>{m.cash.replace(/^R\$ /, "")}</b>
              </Link>
            )}
          </div>
        )}

        {/* HOME-04: alertas compactos (só quando houver). */}
        {hasAlerts && (
          <ul id="nh-pend" className="nh-alerts" aria-label="Alertas">
            {waiting.map((d) => (
              <li key={d.key} className="nh-al dy-wait" data-assunto={`dec:${d.key}`}>
                <Link className="nh-al-main" to={`${BASE}${d.to}`} onClick={() => lembrar(`dec:${d.key}`)}>
                  <IconAlert className="nh-al-i nh-al-i--gold" /><span className="nh-al-t"><span className="row-title">{d.title}</span><span className="row-sub">{d.sub}{d.dueLabel ? ` · ${d.dueLabel}` : ""}</span></span><IconChevron className="nh-al-c" />
                </Link>
                {d.due && <button type="button" className="dy-later" disabled={later === d.key} onClick={async () => { setLater(d.key); await onPostpone(d.key); setLater(null); }}>Deixar para depois</button>}
              </li>
            ))}
            {m.alerts.map((a) => (
              <li key={a.id} className="nh-al">
                <Link className="nh-al-main" to={a.id === "escalacao" ? `${BASE}/escalacao` : `${BASE}/proposta-clube`}>
                  <IconAlert className="nh-al-i nh-al-i--gold" /><span className="nh-al-t"><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></span><IconChevron className="nh-al-c" />
                </Link>
              </li>
            ))}
            {m.continental && (
              <li className="nh-al">
                <Link className="nh-al-main" to={`${BASE}/partida?iniciar=continental`}>
                  <IconPitch className="nh-al-i" /><span className="nh-al-t"><span className="row-title">{m.continental.home ? "Em casa" : "Fora"} contra {m.continental.opponent}</span><span className="row-sub">{m.continental.line}</span></span><IconChevron className="nh-al-c" />
                </Link>
              </li>
            )}
            {m.optionalFriendly && !ended && (
              <li className="nh-al">
                <Link className="nh-al-main" to={`${BASE}/amistoso`}>
                  <IconPitch className="nh-al-i" /><span className="nh-al-t"><span className="row-title">Amistoso desta semana</span><span className="row-sub">Opcional · {m.optionalFriendly.invites} {m.optionalFriendly.invites === 1 ? "convite" : "convites"}</span></span><IconChevron className="nh-al-c" />
                </Link>
              </li>
            )}
            {reward?.pending && (
              <li className="nh-al">
                <Link className="nh-al-main" to={`${BASE}/recompensa`}>
                  <IconGift className="nh-al-i" /><span className="nh-al-t"><span className="row-title">Recompensa diária</span><span className="row-sub">Disponível hoje</span></span><IconChevron className="nh-al-c" />
                </Link>
              </li>
            )}
            {news.attention.map((a) => (
              <li key={a.id} className="nh-al nw-item--sq">
                <Link className="nh-al-main" to={`${BASE}/elenco`}>
                  <IconAlert className="nh-al-i nh-al-i--red" /><span className="nh-al-t"><span className="row-title">{a.text}</span></span><IconChevron className="nh-al-c" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {cta && m.cta.action === "amistoso" && <CtaLink cta={{ ...m.cta, label: "Jogar o amistoso agora" }} className="text-btn nh-alt" />}
        {last?.summary && !ended && weekStore.get() && !isSunday(career) && <Link className="text-btn dy-summary" to={`${BASE}/semana`}>Ver resumo da semana</Link>}
        {/* AJUSTES-007 (a), TL-117: no domingo, o resumo da semana que fecha. */}
        {!ended && isSunday(career) && <Link className="text-btn dy-summary" to={`${BASE}/semana?domingo=1`}>Ver resumo da semana</Link>}

        {/* HOME-07: as últimas notícias, em linhas; o histórico fica em "Ver todas". */}
        <section className="nh-sec nh-news" aria-labelledby="nh-hist">
          <div className="nh-sec-head">
            <h2 className="nh-sec-t" id="nh-hist">Últimas notícias</h2>
            {news.counts.todas > 0 && <Link className="nh-all" to={`${BASE}/?filtro=todas`}>Ver todas ({news.counts.todas})<IconChevron className="nh-all-i" /></Link>}
          </div>
          {items.length ? (
            <ul className="nh-list">
              {items.map((it) => <NewsRow key={it.key} it={it} when={it.when} open={opened.open.includes(it.key)} onToggle={toggle} />)}
            </ul>
          ) : <p className="nh-empty">Nenhuma notícia ainda.</p>}
          {cta && mode && <p className="nh-mode">Forma de avançar: <b>{modeTitle(mode)}</b>{mode === "data" && target && !target.reached ? ` · até ${shortDate(target.date)}` : ""}{career.diario?.delegar ? " · rotinas com a comissão" : ""} · <Link to={`${BASE}/mais/preferencias`}>Alterar</Link></p>}
        </section>

        {/* HOME-08: a ação principal, fixa acima da barra inferior. */}
        <div className={`nh-ctabar${oneDay ? " nh-ctabar--2" : ""}`}>
          {cta ? (
            <>
              <button type="button" className="cta" onClick={() => advance()} aria-disabled={busy || pending || undefined} aria-busy={busy || undefined}>
                {busy ? "Avançando…" : label}<IconArrow className="cta-arrow" />
              </button>
              {oneDay && <button type="button" className="nh-1dia" onClick={() => advance("dia")} aria-disabled={busy || undefined} aria-label="Avançar um dia">+1 dia</button>}
            </>
          ) : <CtaLink cta={m.cta} className="cta" />}
        </div>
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
    <div className="hb nh-prefs tl">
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
