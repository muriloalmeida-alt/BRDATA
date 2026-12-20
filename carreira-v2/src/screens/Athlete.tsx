// SEMANA-001 (R03 — telas 05 a 08): perfil único do atleta (/atleta?id=),
// com as abas Geral, Atributos e Comparar, e as Ações do atleta
// (/atleta/acoes?id=). Mesmo perfil para o seu elenco e para o de outro
// clube; as ações mudam conforme o dono.
import type { AthleteModel, CompareModel, AthleteAction } from "../domain/athlete.ts";
import { Crest, TabBar, Wordmark } from "../ui/components.tsx";
import { IconArrow, IconBack, IconCalendar, IconChevron, IconList, IconMail, IconShield, IconStar, IconSwap, IconTraining, IconUsers } from "../ui/icons.tsx";
import { BASE, Link, goBack, navigate } from "../ui/router.tsx";
import type { Team } from "../domain/types.ts";
import "./home.css";
import "./day.css";
import "./athlete.css";

export type AthleteTab = "geral" | "atributos" | "comparar";
const TABS: { id: AthleteTab; label: string }[] = [{ id: "geral", label: "Geral" }, { id: "atributos", label: "Atributos" }, { id: "comparar", label: "Comparar" }];

function Head({ title, sub }: { title: string; sub: string }) {
  return (<>
    <header className="sub-head">
      <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/`)} aria-label="Voltar"><IconBack /></button>
      <Wordmark />
      <span className="sub-head-ctx">Atleta</span>
    </header>
    <h1 className="home-title">{title}</h1>
    <p className="home-sub">{sub}</p>
  </>);
}
function Identity({ m, team }: { m: { name: string; line: string }; team: Team }) {
  return (
    <div className="at-id">
      <Crest team={team} size={56} />
      <span><b className="at-name">{m.name}</b><span className="at-line">{m.line}</span></span>
    </div>
  );
}

export function Athlete({ m, team, tab, compare }: { m: AthleteModel; team: Team; tab: AthleteTab; compare: CompareModel | null }) {
  const q = `${BASE}/atleta?id=${encodeURIComponent(m.id)}`;
  const sub = tab === "atributos" ? `${m.name} · ${m.own ? "seu elenco" : "outro clube"}` : m.own ? "Seu elenco" : "Jogador de outro clube";
  return (
    <div className="home dy at tl">
      <Head title={tab === "atributos" ? "Atributos" : tab === "comparar" ? "Comparar" : "Perfil do atleta"} sub={sub} />
      <main className="home-main">
        {tab === "geral" && (<>
          <Identity m={m} team={team} />
          <dl className="at-stats">
            {m.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
        </>)}
        <nav className="at-tabs" aria-label="Seções do perfil">
          {TABS.map((t) => (
            <Link key={t.id} className={`at-tab${tab === t.id ? " is-on" : ""}`} aria-current={tab === t.id ? "page" : undefined} to={t.id === "geral" ? q : `${q}&aba=${t.id}`}>{t.label}</Link>
          ))}
        </nav>

        {tab === "geral" && (
          <div className="home-list">
            {m.general.map((g) => <div key={g.label} className="row at-kv"><span>{g.label}</span><b>{g.value}</b></div>)}
            {m.aggregate.map((g) => <div key={g.label} className="row at-kv"><span>{g.label}</span><b>{g.value}</b></div>)}
            <Link className="row" to={m.own ? `${BASE}${m.ownTo!.ficha}` : `${q}&aba=atributos`}>
              <IconSwap className="row-icon" />
              <span className="row-body"><span className="row-title">Desempenho</span><span className="row-sub">{m.performance}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
            <Link className="row" to={m.own ? `${BASE}${m.ownTo!.ficha}` : `${BASE}/mercado/alvo?clube=${encodeURIComponent(m.clubId)}&id=${encodeURIComponent(m.id)}`}>
              <IconList className="row-icon" />
              <span className="row-body"><span className="row-title">Contrato e histórico</span><span className="row-sub">{m.contract}</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          </div>
        )}

        {tab === "atributos" && m.attrs.map((g) => (
          <section key={g.grupo} aria-labelledby={`at-g-${g.grupo}`}>
            <h2 className="kicker-caps dy-kicker" id={`at-g-${g.grupo}`}>{g.nome}</h2>
            <ul className="at-bars">
              {g.itens.map((it) => (
                <li key={it.id} className={it.pesa ? undefined : "is-off"}>
                  <span className="at-bar-name">{it.nome}</span>
                  <span className="at-bar" aria-hidden="true"><span style={{ width: `${it.valor}%` }} /></span>
                  <b className="at-bar-val">{it.valor}</b>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {tab === "comparar" && compare && (compare.b ? (<>
          <label className="dy-date at-pick">
            <span>Comparar com</span>
            <select value={compare.b.id} onChange={(e) => navigate(`${q}&aba=comparar&com=${encodeURIComponent(e.target.value)}`, { replace: true })}>
              {compare.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <div className="at-cmp-head"><b>{compare.a.name}</b><b>{compare.b.name}</b></div>
          <ul className="at-cmp">
            {[...compare.summary.map((s) => ({ id: s.label, nome: s.label, a: s.a, b: s.b, strong: true })), ...compare.rows.map((r) => ({ ...r, strong: false }))].map((r) => (
              <li key={r.id} className={r.strong ? "is-sum" : undefined}>
                <b className={r.a > r.b ? "is-up" : undefined}>{r.a}</b>
                <span>{r.nome}</span>
                <b className={r.b > r.a ? "is-up" : undefined}>{r.b}</b>
              </li>
            ))}
          </ul>
        </>) : <p className="wk-note">Sem outro atleta no elenco para comparar.</p>)}
      </main>
      <div className="cal-foot dy-foot">
        <Link className="cta" to={tab === "atributos" ? `${q}&aba=comparar` : `${BASE}/atleta/acoes?id=${encodeURIComponent(m.id)}`}>
          {tab === "atributos" ? "Comparar jogadores" : "Ações do atleta"}<IconArrow className="cta-arrow" />
        </Link>
      </div>
      <TabBar current={m.own ? "elenco" : "inicio"} />
    </div>
  );
}

const ACTION_ICON: Record<string, (p: { className?: string }) => JSX.Element> = {
  proposta: IconMail, emprestimo: IconCalendar, condicoes: IconShield, comparar: IconUsers, clube: IconList, ficha: IconList, conversa: IconMail, treino: IconTraining, vender: IconSwap, observar: IconStar,
};
const NEGOCIO = new Set(["vender", "proposta", "emprestimo", "condicoes"]);
export function AthleteActions({ m, team, own, list, primary }: { m: AthleteModel; team: Team; own: boolean; list: AthleteAction[]; primary: AthleteAction }) {
  const groups = [
    { title: own ? "Dia a dia" : "Conhecer o atleta", neg: false, items: list.filter((a) => !NEGOCIO.has(a.id)) },
    { title: own ? "Vínculo" : "Negociação", neg: true, items: list.filter((a) => NEGOCIO.has(a.id)) },
  ];
  return (
    <div className="home dy at tl aa">
      <Head title="Ações do atleta" sub={own ? "Seu elenco" : "Mercado · Jogador de outro clube"} />
      <main className="home-main">
        <Identity m={m} team={team} />
        {/* AUDITORIA-TELAS-006 (TL-056): ações agrupadas pela consequência;
            negociar (o que mexe no vínculo) fica separado do dia a dia. */}
        <nav aria-label="Ações">
          {groups.map((g) => g.items.length > 0 && (
            <section key={g.title} className="aa-sec" aria-label={g.title}>
              <h2 className="kicker-caps dy-kicker">{g.title}</h2>
              <div className="home-list">
                {g.items.map((a) => {
                  const I = ACTION_ICON[a.id] || IconChevron;
                  return (
                    <Link key={a.id} className={`row${g.neg ? " aa-neg" : ""}`} to={`${BASE}${a.to}`}>
                      <I className="row-icon" />
                      <span className="row-body"><span className="row-title">{a.title}</span><span className="row-sub">{a.sub}</span></span>
                      <IconChevron className="row-chevron" />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>
      </main>
      <div className="cal-foot dy-foot">
        <Link className="cta" to={`${BASE}${primary.to}`}>{primary.title}<IconArrow className="cta-arrow" /></Link>
      </div>
      <TabBar current={own ? "elenco" : "inicio"} />
    </div>
  );
}
