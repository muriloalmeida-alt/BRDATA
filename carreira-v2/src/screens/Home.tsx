// CAP01-T07 / CAP02-T01 — Início. SEMANA-001 (R01, prancha 01): o dia do
// treinador — data e período, faixa da semana, destaque, até 3 decisões,
// próximo jogo, manchetes e "Avançar" (até a próxima novidade relevante),
// com "Avançar até…" como alternativa. Dados reais do save.
import { useState } from "react";
import type { HomeModel } from "../domain/home.ts";
import type { DayModel } from "../domain/day.ts";
import { pauseText } from "../domain/day.ts";
import type { NoticesModel } from "../domain/week.ts";
import { NoticesSheet } from "./Week.tsx";
import { CtaLink, Crest, TabBar, Wordmark } from "../ui/components.tsx";
import { IconArrow, IconCalendar, IconChevron, IconPitch, IconAlert, IconBell, IconGift, IconShield, IconTraining, IconMail, IconSwap, IconTrophy } from "../ui/icons.tsx";
import { BASE, Link, navigate } from "../ui/router.tsx";
import { DayGateway, dayStore } from "../adapters/day.ts";
import { weekStore } from "../adapters/week.ts";
import "./home.css";
import "./week.css";
import "./day.css";

const FORM_WORD = { V: "Vitória", E: "Empate", D: "Derrota" } as const;
const DECISION_ICON: Record<string, (p: { className?: string }) => JSX.Element> = {
  "proposta-recebida": IconMail, "ofertas-anuncio": IconMail, emprestimo: IconSwap, contraproposta: IconSwap, emprego: IconTrophy, amistoso: IconPitch, coletiva: IconMail,
};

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

export function Home({ m, day, reward, notices, onNoticesOpened, onAdvanced, onExpired }: {
  m: HomeModel; day?: DayModel | null; reward?: { pending: boolean };
  notices?: NoticesModel; onNoticesOpened?: () => void;
  onAdvanced?: () => Promise<void> | void; onExpired?: () => void;
}) {
  // A folha guarda os avisos como estavam ao abrir: os novos continuam
  // destacados mesmo depois de marcados como lidos.
  const [bell, setBell] = useState<NoticesModel | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [last, setLast] = useState(dayStore.get());
  const unread = notices ? notices.unread : 0;
  const ended = m.state === "ended";
  const title = ended ? "Temporada encerrada." : day ? day.title : "Vamos para o jogo.";
  const sub = ended || !day ? m.competition : `${m.competition} · ${day.sub}`;
  const top = day && !ended ? day.decisions[0] : null;

  async function advance() {
    if (busy) return;
    setBusy(true); setErr(null);
    const r = await DayGateway.advance("evento");
    if (r.ok) {
      if (r.resumo) weekStore.set(r.resumo);
      const v = { pause: r.pausa, summary: !!r.resumo };
      dayStore.set(v); setLast(v);
      await onAdvanced?.();
    } else if (r.motivo === "amistoso") navigate(`${BASE}/amistoso`);
    else if (r.motivo === "partida") navigate(`${BASE}/pre-jogo`);
    else if (r.motivo === "sessao") onExpired?.();
    else setErr(r.motivo === "em-andamento" ? "Aguarde: o dia ainda está avançando." : "Não foi possível avançar. Tente de novo.");
    setBusy(false);
  }

  const pause = last ? pauseText(last.pause) : null;
  return (
    <div className="home">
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

      <h1 className="home-title">{title}</h1>
      <p className="home-sub">{sub}</p>
      {day && !ended && <WeekStrip strip={day.strip} />}

      {top ? (
        <Link className="home-match dy-hl" to={`${BASE}${top.to}`} aria-label={`${top.title}. ${top.sub}${top.dueLabel ? `, ${top.dueLabel}` : ""}`}>
          <div className="home-match-photo" aria-hidden="true" />
          <div className="dy-hl-body">
            <p className="dy-hl-kicker">Decisão{top.dueLabel ? ` · ${top.dueLabel}` : ""}</p>
            <p className="dy-hl-title">{top.title}</p>
            <p className="dy-hl-sub">{top.sub}</p>
          </div>
        </Link>
      ) : (
        <section className="home-match" aria-label="Próximo jogo">
          <div className="home-match-photo" aria-hidden="true" />
          {m.next ? (
            <div className="home-match-body">
              <div className="home-teams">
                <span className="home-team"><Crest team={m.next.home} size={60} /><b>{m.next.home.name}</b></span>
                <span className="home-vs" aria-label="contra">×</span>
                <span className="home-team"><Crest team={m.next.away} size={60} /><b>{m.next.away.name}</b></span>
              </div>
              <p className="home-date">{m.next.line}</p>
              {m.next.phase && <p className="home-phase">{m.next.phase}</p>}
            </div>
          ) : (
            <div className="home-match-body home-match-empty">
              <p className="home-date">{ended ? `Temporada ${m.club.season} concluída` : "Sem jogo do seu clube nesta rodada"}</p>
            </div>
          )}
        </section>
      )}

      <main className="home-main">
        {pause && !ended && <p className="dy-pause" role="status">{pause}</p>}
        {err && <p className="dy-pause dy-pause--err" role="alert">{err}</p>}
        {m.cta.action === "avancar-semana" ? (
          <button type="button" className="cta" onClick={advance} aria-disabled={busy || undefined} aria-busy={busy || undefined}>
            {busy ? "Avançando…" : "Avançar"}<IconArrow className="cta-arrow" />
          </button>
        ) : <CtaLink cta={m.cta} className="cta" />}
        {!ended && <Link className="text-btn home-skip" to={`${BASE}/avancar`}>Avançar até…</Link>}
        {last?.summary && !ended && weekStore.get() && <Link className="text-btn dy-summary" to={`${BASE}/semana`}>Ver resumo da semana</Link>}

        <nav className="home-list" aria-label="Ações">
          {day && !ended && day.decisions.map((d) => {
            const I = DECISION_ICON[d.kind] || IconAlert;
            return (
              <Link key={d.key} className="row dy-dec" to={`${BASE}${d.to}`}>
                <I className="row-icon" />
                <span className="row-body"><span className="row-title">{d.title}</span><span className="row-sub">{d.sub}{d.dueLabel ? ` · ${d.dueLabel}` : ""}</span></span>
                <IconChevron className="row-chevron" />
              </Link>
            );
          })}
          {m.alerts.filter((a) => a.id === "escalacao" || !day || ended).map((a) => (
            <Link key={a.id} className="row" to={a.id === "escalacao" ? `${BASE}/escalacao` : `${BASE}/proposta-clube`}>
              <IconAlert className="row-icon" />
              <span className="row-body"><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          ))}
          {top && m.next && (
            <Link className="row" to={`${BASE}/pre-jogo`}>
              <Crest team={String(m.next.home.id) === String(m.club.crest.id) ? m.next.away : m.next.home} size={40} />
              <span className="row-body"><span className="row-title">{m.next.home.name} × {m.next.away.name}</span><span className="row-sub home-date">{m.next.line}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          {m.continental && (
            <Link className="row" to={`${BASE}/partida?iniciar=continental`}>
              <IconPitch className="row-icon" />
              <span className="row-body"><span className="row-title">{m.continental.home ? "Em casa" : "Fora"} contra {m.continental.opponent}</span><span className="row-sub">{m.continental.line}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          <Link className="row" to={`${BASE}/escalacao`}>
            <IconPitch className="row-icon" />
            <span className="row-body"><span className="row-title">Ajustar escalação</span><span className="row-sub">Escolha quem entra em campo</span></span>
            <IconChevron className="row-chevron" />
          </Link>
          {m.optionalFriendly && (!day || ended) && (
            <Link className="row" to={`${BASE}/amistoso`}>
              <IconPitch className="row-icon" />
              <span className="row-body"><span className="row-title">Amistoso desta semana</span><span className="row-sub">Opcional · {m.optionalFriendly.invites} {m.optionalFriendly.invites === 1 ? "convite" : "convites"}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          {reward && (
            <Link className="row" to={`${BASE}/recompensa`}>
              <IconGift className="row-icon" />
              <span className="row-body"><span className="row-title">Recompensa diária</span><span className="row-sub">{reward.pending ? "Disponível hoje" : "Recebida hoje"}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          <Link className="row" to={`${BASE}/treino`}>
            <IconTraining className="row-icon" />
            <span className="row-body"><span className="row-title">Treino da semana</span><span className="row-sub">Foco, intensidade e grupo de cada dia</span></span>
            <IconChevron className="row-chevron" />
          </Link>
          <Link className="row" to={`${BASE}/clube`}>
            <IconShield className="row-icon" />
            <span className="row-body"><span className="row-title">Clube</span><span className="row-sub">Diretoria, finanças, mercado e estrutura</span></span>
            <IconChevron className="row-chevron" />
          </Link>
          <Link className="row" to={`${BASE}/calendario`}>
            <IconCalendar className="row-icon" />
            <span className="row-body"><span className="row-title">Ver calendário</span></span>
            <IconChevron className="row-chevron" />
          </Link>

          {(m.position !== null || m.form.length > 0) && (
            <div className="row home-stats">
              {m.position !== null && (
                <Link className="home-pos" to={`${BASE}/tabela`} aria-label={`${m.position}º na tabela. Ver tabela`}><b>{m.position}<sup>º</sup></b><span>na tabela</span></Link>
              )}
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

          {m.objective && (
            <Link className="row" to={`${BASE}/diretoria`}>
              <span className="row-body"><span className="row-kicker">Objetivo</span><span className="row-title">{m.objective}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          {m.cash && (
            <Link className="row" to={`${BASE}/financas`}>
              <span className="row-body"><span className="row-title">Finanças</span></span>
              <span className="row-value">{m.cash}</span>
              <IconChevron className="row-chevron" />
            </Link>
          )}
          <Link className="row" to={`${BASE}/noticias`}>
            <IconMail className="row-icon" />
            <span className="row-body"><span className="row-kicker row-kicker--caps">Notícias do clube</span><span className={m.news ? "row-title home-news" : "row-sub"}>{m.news || "Nenhuma notícia ainda"}</span></span>
            <IconChevron className="row-chevron" />
          </Link>
          {day && day.headlines.some((h) => h.title !== m.news) && (
            <ul className="dy-heads" aria-label="Manchetes">
              {day.headlines.filter((h) => h.title !== m.news).slice(0, 4).map((h) => <li key={h.key} className={h.mine ? "is-mine" : undefined}><span>{h.title}</span>{h.meta && <small>{h.meta}</small>}</li>)}
            </ul>
          )}
        </nav>
      </main>

      <TabBar current="inicio" />
      {bell && <NoticesSheet m={bell} decisions={day && !ended ? day.decisions : []} onClose={() => setBell(null)} />}
    </div>
  );
}
