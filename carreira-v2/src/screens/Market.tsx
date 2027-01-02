// Fase 8 (plano de independência) — mercado pela v2:
// - /carreira/mercado: Mercado, busca e filtros (CAP05-T01, complemento 33);
// - /carreira/mercado/alvo?clube=&id=: Perfil do alvo (CAP05-T02, 34 col. 1);
// - /carreira/mercado/proposta?clube=&id=: Fazer proposta (CAP05-T03, 34 col. 2);
// - /carreira/mercado/propostas e /negociacao?id=: Minhas propostas (CAP05-N02,
//   35 col. 1) e Negociação (CAP05-T04, 34 col. 3), com Confirmar compra
//   (CAP05-N07, 37 col. 1) e a concorrência (Comparar);
// - /carreira/mercado/vendas e /vendas/propostas?id=: Minhas vendas (CAP05-N05,
//   36 col. 1) e Escolha a melhor oferta (CAP05-N03, 35 col. 2);
// - Colocar à venda (CAP05-N04, 35 col. 3), folha aberta pela ficha;
// - /carreira/mercado/emprestimo?id= (saída) e ?clube=&id= (entrada) (CAP05-N06, 36);
// - /carreira/mercado/historico: Histórico (CAP05-T07, 37 col. 2 e 3);
// - /carreira/mercado/oferta: proposta pendente por um jogador seu (CAP05-T05, 18).
import { empresarioDoAtleta } from "../../../public/js/motor/bastidores.js";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { MarketGateway, newOpId, type LoanPrep, type OfferPreview, type Preview, type WorldMarket } from "../adapters/market.ts";
import { attrBars, nextTarget, starterVerdict, DEFAULT_TERMS, ENTRY_PCTS, MONTHS, engineTerms, marketWindows, offerCost, tradeOptions, type PayTerms } from "../domain/market.ts";
import { DIVISION, NO_MARKET_FILTERS, foraDaJanelaTexto, leagueNames, marketLeagues, type MarketExtra, ROLE, ROLES, YEARS, buildHistory, buildNegotiation, buildSales, buildTarget, findTarget, initialOffer, installmentsLabel, loanWage, marketFiltersActive, marketList, saleOf, wageHint, yearsLabel,
  type FreeAgent, type HistoryTab, type LoanClause, type LoanDuration, type MarketFilters, type MarketInfo, type Range } from "../domain/market.ts";
import { POSITION } from "../domain/squadplus.ts";
import { moneyShort } from "../domain/home.ts";
import { shortName } from "../domain/lineup.ts";
import type { Career, OfferRole, Player } from "../domain/types.ts";
import { Crest, Jersey } from "../ui/components.tsx";
import { Sheet } from "../ui/dialog.tsx";
import { IconCheck, IconChevron, IconStar } from "../ui/icons.tsx";
import { FavStar } from "../ui/favstar.tsx";
import { isPartner, zeroLoanRule, zeroLoansUsed, ZERO_LOAN_MAX } from "../domain/partners.ts";
import { BASE, Link, goBackTo, navigate } from "../ui/router.tsx";
import { Head, Loading, errText, useRead } from "./Tactics.tsx";
import { POSICOES_LINHA, positionLabel } from "../domain/positions.ts";
import "./home.css";
import "./calendar.css";
import "./match.css";
import "./week.css";
import "./prep.css";
import "./squadplus.css";
import "./market.css";
import "./access.css"; // ac-chip (país e liga)

const M = `${BASE}/mercado`;
type Row = { label: string; value: string; tone?: "pos" | "neg" };
export function Rows({ rows }: { rows: Row[] }) {
  return <dl className="wk-list">{rows.map((r, i) => <div key={`${r.label}-${i}`} className="wk-item"><dt>{r.label}</dt><dd className={r.tone === "pos" ? "is-pos" : r.tone === "neg" ? "is-neg" : undefined}>{r.value}</dd></div>)}</dl>;
}
export function PlayerRow({ name, position, to }: { name: string; position: string; to?: string }) {
  const inner = <><Jersey value="" size={44} /><span className="row-body"><span className="row-title">{name}</span><span className="row-sub">{position}</span></span>{to && <IconChevron className="row-chevron" />}</>;
  return to ? <Link className="row sp-player" to={to}>{inner}</Link> : <div className="row sp-player">{inner}</div>;
}
export function NavRow({ to, title, sub, value }: { to: string; title: string; sub?: string | null; value?: string | null }) {
  return <Link className="row pr-row" to={to}><span className="row-body"><span className="row-title">{title}</span>{sub && <span className="row-sub">{sub}</span>}</span>{value && <span className="row-sub pr-val">{value}</span>}<IconChevron className="row-chevron" /></Link>;
}
// Atalho compacto do Mercado (AUDITORIA-TELAS-006, TL-071): duas colunas
// depois da busca; o número em andamento fica ao lado do nome.
function Short({ to, title, value }: { to: string; title: string; value?: string | null }) {
  return <Link className="row mk-short" to={to}><span className="row-title">{title}</span>{value && <span className="mk-short-n">{value}</span>}</Link>;
}
export function Status({ msg, err }: { msg?: string | null; err?: string | null }) {
  return <>
    <p className="sr-only" role="status" aria-live="polite">{msg || ""}</p>
    {msg && <p className="pr-ok" aria-hidden="true">{msg}</p>}
    {err && <p className="inline-error" role="alert">{err}</p>}
  </>;
}
const digits = (s: string) => s.replace(/\D/g, "");
const ALVO = (clubId: string, id: string) => `${M}/alvo?clube=${encodeURIComponent(clubId)}&id=${encodeURIComponent(id)}`;
const msgOf = (r: { motivo?: string; mensagem?: string }) => r.mensagem || errText(r);
function useInfo() {
  const load = useCallback(() => MarketGateway.info(), []);
  return useRead<MarketInfo>(load);
}

// ---------- Mercado (CAP05-T01) ----------
const PAGE = 40;
function FiltersSheet({ f, info, extra, onApply, onClose }: { f: MarketFilters; info: MarketInfo; extra?: MarketExtra; onApply: (f: MarketFilters) => void; onClose: () => void }) {
  const [d, setD] = useState(f);
  const range = (k: "ovr" | "age" | "val", label: string, money = false) => {
    const r = d[k];
    const put = (side: keyof Range, v: string) => { const n = digits(v); setD({ ...d, [k]: { ...r, [side]: n === "" ? null : Number(n) } }); };
    return (
      <div className="pr-field">
        <span className="pr-label" id={`mf-${k}`}>{label}</span>
        <div className="mk-range" role="group" aria-labelledby={`mf-${k}`}>
          <input className="pr-input" inputMode="numeric" aria-label={`${label}: de`} placeholder={money ? "De R$" : "De"} value={r.min ?? ""} onChange={(e) => put("min", e.target.value)} />
          <span aria-hidden="true">até</span>
          <input className="pr-input" inputMode="numeric" aria-label={`${label}: até`} placeholder={money ? "Até R$" : "Até"} value={r.max ?? ""} onChange={(e) => put("max", e.target.value)} />
        </div>
      </div>
    );
  };
  // ONBOARDING-001: com ligas de outros países no Mercado, filtros de país e liga.
  const { ligas, paises } = marketLeagues(info, extra);
  const world = !!extra && (paises.length > 1 || ligas.some((l) => !DIVISION[l.id]));
  const allClubs = [...info.clubes, ...(extra?.showcase?.clubes || []).filter((c) => !info.clubes.some((x) => x.id === c.id))];
  const clubLeague = (div: string) => ligas.find((l) => l.id === div);
  const clubs = allClubs.filter((c) => (!d.div || c.divisao === d.div) && (!d.country || clubLeague(c.divisao)?.pais === d.country)).slice().sort((a, b) => a.nome.localeCompare(b.nome));
  const divs = [...new Set(info.clubes.map((c) => c.divisao))].filter((x) => DIVISION[x]);
  return (
    <Sheet className="tl" labelledBy="mf-t" onDismiss={onClose}>
      <h2 id="mf-t" className="sheet-title">Filtros</h2>
      <p className="wk-sheet-text">{(() => { const n = marketFiltersActive(d); return n ? `${n} ${n === 1 ? "filtro ativo" : "filtros ativos"}.` : "Nenhum filtro ativo."; })()}</p>
      <div className="sheet-list">
        <h3 className="mk-fgroup">Perfil</h3>
        <div className="pr-field">
          <span className="pr-label" id="mf-pos">Setor</span>
          <div className="pr-seg" role="radiogroup" aria-labelledby="mf-pos">
            {([["todas", "Todas"], ["G", "Goleiro"], ["D", "Defensor"], ["M", "Meio"], ["F", "Atacante"]] as const).map(([v, l]) =>
              <button key={v} type="button" role="radio" aria-checked={d.pos === v} className={`pr-seg-btn${d.pos === v ? " is-on" : ""}`} onClick={() => setD({ ...d, pos: v })}>{l}</button>)}
          </div>
        </div>
        <div className="pr-field">
          <span className="pr-label" id="mf-func">Posição</span>
          <div className="pr-seg" role="radiogroup" aria-labelledby="mf-func">
            {POSICOES_LINHA.map((v) =>
              <button key={v} type="button" role="radio" aria-checked={d.pos === v} aria-label={positionLabel(v)} className={`pr-seg-btn${d.pos === v ? " is-on" : ""}`} onClick={() => setD({ ...d, pos: v })}>{v}</button>)}
          </div>
        </div>
        {range("ovr", "Faixa de overall")}
        {range("age", "Idade")}
        <h3 className="mk-fgroup">Origem</h3>
        {world && (<>
          <div className="pr-field">
            <label className="pr-label" htmlFor="mf-country">País</label>
            <select id="mf-country" className="pr-input" value={d.country || ""} onChange={(e) => setD({ ...d, country: e.target.value, div: "", club: "" })}>
              <option value="">Todos os países</option>
              {paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nome}</option>)}
            </select>
          </div>
          <div className="pr-field">
            <label className="pr-label" htmlFor="mf-league">Liga</label>
            <select id="mf-league" className="pr-input" value={d.div} onChange={(e) => setD({ ...d, div: e.target.value, club: "" })}>
              <option value="">Todas as ligas</option>
              {ligas.filter((l) => !d.country || l.pais === d.country).map((l) => <option key={l.id} value={l.id}>{l.paisNome ? `${l.nome} (${l.paisNome})` : l.nome}</option>)}
            </select>
          </div>
        </>)}
        {!world && info.multi && divs.length > 1 && (
          <div className="pr-field">
            <span className="pr-label" id="mf-div">Divisão</span>
            <div className="pr-seg" role="radiogroup" aria-labelledby="mf-div">
              {[["", "Todas"], ...divs.map((x) => [x, DIVISION[x]])].map(([v, l]) =>
                <button key={v} type="button" role="radio" aria-checked={d.div === v} className={`pr-seg-btn${d.div === v ? " is-on" : ""}`} onClick={() => setD({ ...d, div: v, club: "" })}>{l}</button>)}
            </div>
          </div>
        )}
        <div className="pr-field">
          <label className="pr-label" htmlFor="mf-club">Clube</label>
          <select id="mf-club" className="pr-input" value={d.club} onChange={(e) => setD({ ...d, club: e.target.value })}>
            <option value="">Todos os clubes</option>
            {clubs.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <h3 className="mk-fgroup">Negócio</h3>
        <div className="pr-field">
          <span className="pr-label" id="mf-loan">Disponibilidade</span>
          <div className="pr-seg" role="radiogroup" aria-labelledby="mf-loan">
            {([["todos", "Todos"], ["emprestimo", "Disponível para empréstimo"], ["venda", "Disponível para venda"]] as const).map(([v, l]) => {
              const on = v === "emprestimo" ? !!d.loan : v === "venda" ? !!d.sale : !d.loan && !d.sale;
              return <button key={v} type="button" role="radio" aria-checked={on} className={`pr-seg-btn${on ? " is-on" : ""}`} onClick={() => setD({ ...d, loan: v === "emprestimo", sale: v === "venda" })}>{l}</button>;
            })}
          </div>
        </div>
        {range("val", "Valor", true)}
        <div className="pr-field">
          <span className="pr-label" id="mf-fav">Favoritos</span>
          <div className="pr-seg" role="radiogroup" aria-labelledby="mf-fav">
            {([[false, "Todos"], [true, "Só favoritos"]] as const).map(([v, l]) =>
              <button key={l} type="button" role="radio" aria-checked={!!d.fav === v} className={`pr-seg-btn${!!d.fav === v ? " is-on" : ""}`} onClick={() => setD({ ...d, fav: v })}>{l}</button>)}
          </div>
        </div>
        <h3 className="mk-fgroup">Ordenação</h3>
        <div className="pr-field">
          <span className="pr-label" id="mf-sort">Ordenar por</span>
          <div className="pr-seg" role="radiogroup" aria-labelledby="mf-sort">
            {([["valor", "Valor"], ["overall", "Overall"], ["idade", "Idade"]] as const).map(([v, l]) =>
              <button key={v} type="button" role="radio" aria-checked={d.sort === v} className={`pr-seg-btn${d.sort === v ? " is-on" : ""}`} onClick={() => setD({ ...d, sort: v })}>{l}</button>)}
          </div>
        </div>
      </div>
      <div className="mk-sheet-foot">
        <button type="button" className="cta" onClick={() => onApply(d)}>Aplicar filtros</button>
        <button type="button" className="text-btn" onClick={() => onApply({ ...NO_MARKET_FILTERS, q: d.q })}>Limpar filtros</button>
      </div>
    </Sheet>
  );
}
// Filtros valem durante a visita (como os do Elenco), não são gravados.
let KEPT: MarketFilters = NO_MARKET_FILTERS;
// MER-02: ao abrir um jogador e voltar, a lista volta com a mesma
// quantidade carregada e na mesma rolagem (nesta visita ao jogo).
let KEPT_SHOWN = PAGE;
let KEPT_SCROLL = 0;
// VISUAL-001 (sobras): a ordem da lista na tela, para o "Passar" do alvo.
let KEPT_ORDER: { clubId: string; id: string }[] = [];
// ONBOARDING-001: vitrine e nomes das ligas (null: save anterior).
function useExtra(career: Career): MarketExtra | null | undefined {
  const [x, setX] = useState<MarketExtra | null | undefined>(career.mundoConfig ? undefined : null);
  const key = `${career.clubId}:${career.seasonYear}:${Object.keys(career.leagueSquads || {}).length}`;
  useEffect(() => {
    if (!career.mundoConfig) { setX(null); return; }
    let live = true;
    Promise.all([MarketGateway.showcase(), MarketGateway.leagues()]).then(([sc, op]) => { if (live) setX({ showcase: sc, leagues: leagueNames(op) }); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return x;
}
export function Market({ career, onChanged }: { career: Career; onChanged?: () => Promise<void> | void }) {
  const [info] = useInfo();
  const extra = useExtra(career);
  const [opening, setOpening] = useState<string | null>(null);
  const [openErr, setOpenErr] = useState<string | null>(null);
  // Atleta da vitrine: o clube dele entra no save antes da ficha (O9).
  const openShowcase = async (clubId: string, id: string) => {
    if (opening) return;
    setOpening(clubId); setOpenErr(null);
    KEPT_SCROLL = window.scrollY;
    const r = await MarketGateway.openWorldClub(clubId);
    if (!r.ok) { setOpening(null); setOpenErr(msgOf(r)); return; }
    await onChanged?.();
    setOpening(null);
    navigate(ALVO(clubId, id));
  };
  const [f, setF] = useState<MarketFilters>(KEPT);
  const [sheet, setSheet] = useState(false);
  const [shown, setShownState] = useState(KEPT_SHOWN);
  const setShown = (n: number) => { KEPT_SHOWN = n; setShownState(n); };
  const set = (x: MarketFilters) => { KEPT = x; setF(x); setShown(PAGE); KEPT_SCROLL = 0; };
  const loaded = !!info && info !== "erro";
  // DESEMPENHO-001: a lista (milhares de atletas com muitas ligas) só é
  // refeita quando muda o que ela usa; a busca segue a digitação sem travar.
  const q = useDeferredValue(f.q);
  const list = useMemo(() => (loaded && extra !== undefined ? marketList(career, info as MarketInfo, { ...f, q }, extra || undefined) : []),
    [career, info, extra, loaded, f.country, f.div, f.club, f.loan, f.sale, f.fav, f.pos, f.ovr, f.age, f.val, f.sort, q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (loaded) KEPT_ORDER = list.filter((r) => !r.showcase).map((r) => ({ clubId: String(r.clubId), id: String(r.player.id) })); }, [list, loaded]);
  useEffect(() => {
    if (!loaded || !KEPT_SCROLL) return;
    const y = KEPT_SCROLL; KEPT_SCROLL = 0;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [loaded]);
  const offers = (career.pendingOffersOut || []).length;
  const sales = (career.pendingListings || []).length;
  const loanOffers = (career.loanOffersIn || []).length;
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={`${BASE}/clube`} />
      <h1 className="screen-title">Mercado</h1>
      <span className="tb-bar" aria-hidden="true" />
      <Loading data={extra === undefined && info && info !== "erro" ? null : info}>{() => {
        const i = info as MarketInfo;
        const showDiv = i.multi || !!extra;
        const active = marketFiltersActive(f);
        return (<>
          <div className="sq-tools mk-tools">
            <label className="sr-only" htmlFor="mk-q">Buscar jogador</label>
            <input id="mk-q" className="pr-input sq-search" type="search" placeholder="Buscar jogador ou clube" value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} />
            <button type="button" className="state-btn sq-filter" onClick={() => setSheet(true)} aria-label={`Filtros${active ? `, ${active} ativos` : ""}`}>Filtros{active ? ` (${active})` : ""}</button>
          </div>
          {(() => {
            const nFav = (career.favoritos || []).length;
            return (
              <div className="mk-favbar">
                <button type="button" className={`state-btn mk-favchip${f.fav ? " is-on" : ""}`} aria-pressed={!!f.fav} onClick={() => set({ ...f, fav: !f.fav })}>
                  <IconStar className="mk-favchip-ico" /> Favoritos{nFav ? ` (${nFav})` : ""}
                </button>
              </div>
            );
          })()}
          <p className={`mk-window${i.janela.aberta ? "" : " is-closed"}`}>{i.janela.aberta ? i.janela.texto : `${i.janela.texto} · negociações fechadas agora chegam ${i.janela.chegaEm || "na abertura"}`}</p>
          {career.pendingOffer && (
            <section className="wk-sec mk-po" aria-labelledby="mk-po"><h2 className="kicker-caps" id="mk-po">Proposta recebida</h2>
              <NavRow to={`${M}/oferta`} title={`${career.pendingOffer.clubName} quer ${shortName(career.pendingOffer.playerName)}`} sub={moneyShort(career.pendingOffer.fee)} />
            </section>
          )}
          <nav className="wk-sec mk-shorts" aria-label="Suas negociações">
            <Short to={`${M}/propostas`} title="Minhas propostas" value={offers ? String(offers) : null} />
            <Short to={`${M}/vendas`} title="Minhas vendas" value={sales ? String(sales) : null} />
            <Short to={`${M}/emprestimos`} title="Meus jogadores para empréstimo" value={loanOffers ? `${loanOffers} proposta${loanOffers === 1 ? "" : "s"}` : null} />
            <Short to={`${M}/historico`} title="Histórico de negociações" />
            <Short to={`${M}/agentes-livres`} title="Agentes livres" value={(i.agentesLivres || []).length ? String((i.agentesLivres || []).length) : null} />
            {career.mundoLeve ? <Short to={`${M}/mundo`} title="Clubes de outros países" /> : null}
          </nav>
          {(() => {
            const w = marketWindows(career);
            const r = w.resumo;
            if (!r.encerradas && !r.andamento && !w.anterior) return null;
            return (
              <section className="wk-sec" aria-labelledby="mk-sum"><h2 className="kicker-caps" id="mk-sum">{w.label}</h2>
                <dl className="mk-sum">
                  <div><dt>Entradas</dt><dd>{r.entradas}</dd></div>
                  <div><dt>Saídas</dt><dd>{r.saidas}</dd></div>
                  <div><dt>Empréstimos</dt><dd>{r.emprestimos}</dd></div>
                  <div><dt>Saldo</dt><dd className={r.saldo < 0 ? "is-neg" : r.saldo > 0 ? "is-pos" : ""}>{r.saldoLabel}</dd></div>
                  <div><dt>Em andamento</dt><dd>{r.andamento}</dd></div>
                  <div><dt>Encerradas</dt><dd>{r.encerradas}</dd></div>
                </dl>
                {w.anterior && <p className="wk-note">Janela de início: {w.anterior.entradas} {w.anterior.entradas === 1 ? "entrada" : "entradas"}, {w.anterior.saidas} {w.anterior.saidas === 1 ? "saída" : "saídas"}, saldo {w.anterior.saldoLabel}.</p>}
              </section>
            );
          })()}
          <section className="sq-sec" aria-label="Jogadores">
            {openErr && <p className="inline-error" role="alert">{openErr}</p>}
            {opening && <p className="sr-only" role="status" aria-live="polite">Abrindo o clube…</p>}
            <p className="sq-count">{list.length ? `Mostrando ${Math.min(shown, list.length)} de ${list.length} jogador${list.length === 1 ? "" : "es"}.` : (f.fav && !(career.favoritos || []).length ? "Nenhum favorito ainda. Toque na estrela de um jogador para marcá-lo." : "Nenhum jogador encontrado.")}</p>
            <ul className="mk-list">
              {list.slice(0, shown).map((r) => (
                <li key={`${r.clubId}-${r.player.id}`}>
                  <div className="mk-row">
                  <Link className="row sp-player" to={ALVO(r.clubId, r.player.id)} aria-busy={opening === r.clubId || undefined} onClick={(e) => { if (r.showcase) { e.preventDefault(); void openShowcase(r.clubId, String(r.player.id)); return; } KEPT_SCROLL = window.scrollY; }}>
                    <Jersey value="" size={44} />
                    <span className="row-body"><span className="row-title">{shortName(r.player.name)}</span>
                      <span className="row-sub">{POSITION[r.player.group]} · overall {r.player.overall}{r.player.age != null ? ` · ${r.player.age} anos` : ""}{r.sale ? ` · à venda (${r.sale.motivo.toLowerCase()})` : ""}{r.loanAvailable ? " · disponível para empréstimo" : ""}{r.pendingOfferId ? (r.pendingRefused ? " · proposta recusada" : r.pendingAgreed ? " · acordo fechado" : " · proposta enviada") : ""}</span></span>
                    <IconChevron className="row-chevron" />
                  </Link>
                  <FavStar id={String(r.player.id)} name={shortName(r.player.name)} on={r.fav} onChanged={onChanged} />
                  </div>
                  <dl className="wk-list"><div className="wk-item"><dt>{r.clubName}{r.partner && <span className="mk-partner">Parceiro</span>}{r.division && showDiv ? ` · ${r.division}` : ""} · valor de mercado</dt><dd>{r.player.value != null ? moneyShort(r.player.value) : "—"}</dd></div></dl>
                </li>
              ))}
            </ul>
            {shown < list.length && <button type="button" className="state-btn mk-more" onClick={() => setShown(shown + 60)}>Carregar mais</button>}
          </section>
          {sheet && <FiltersSheet f={f} info={i} extra={extra || undefined} onClose={() => setSheet(false)} onApply={(x) => { set(x); setSheet(false); }} />}
        </>);
      }}</Loading>
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(`${BASE}/clube`)}>Voltar ao clube</button></div>
    </div>
  );
}

// ---------- Perfil do alvo (CAP05-T02) ----------
export function Target({ career, clubId, id, onChanged }: { career: Career; clubId: string; id: string; onChanged?: () => Promise<void> | void }) {
  const [info] = useInfo();
  const [err, setErr] = useState<string | null>(null);
  const p = findTarget(career, clubId, id);
  const club = (career.divisionTeams ? Object.values(career.divisionTeams).flat() : []).find((t) => String(t.id) === clubId);
  useEffect(() => { if (!p) navigate(M, { replace: true }); }, [p]);
  if (!p) return null;
  const next = nextTarget(KEPT_ORDER, clubId, id, (r) => !!findTarget(career, r.clubId, r.id));
  return (
    <div className="wk pr tl tg-page">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Alvo de mercado</h1>
      <span className="tb-bar" aria-hidden="true" />
      <Loading data={info}>{() => {
        const t = buildTarget(career, info as MarketInfo, clubId, p);
        return (<>
          {/* VISUAL-001 (etapa 5): cartão do alvo — overall grande, se vira titular e as barras. */}
          <section className="tg-card" aria-label={`${t.short}, overall ${p.overall}`}>
            <div className="tg-top">
              <span className="tg-ovr"><b>{p.overall}</b><small>OVR</small></span>
              <span className="tg-id"><b className="tg-name">{t.short}</b><span className="tg-meta">{[t.position, p.age != null ? `${p.age} anos` : null, club ? club.name : null].filter(Boolean).join(" · ")}</span></span>
              <FavStar id={String(p.id)} name={t.short} on={(career.favoritos || []).includes(String(p.id))} onChanged={onChanged} />
            </div>
            {(() => { const v = starterVerdict(career, p); return <p className={`tg-verdict tg-verdict--${v.kind}`}><b>{v.label}</b><span>{v.sub}</span></p>; })()}
            <ul className="tg-bars">
              {attrBars(p).map((b) => (
                <li key={b.label}><span className="tg-bar-l">{b.label}</span><span className="tg-bar" aria-hidden="true"><i style={{ width: `${b.value ?? 0}%` }} /></span><b className="tg-bar-v">{b.value ?? "—"}</b></li>
              ))}
            </ul>
          </section>
          <section className="wk-sec">
            {isPartner(career, clubId) && <p className="mk-hint mk-partner-note"><span className="mk-partner">Parceiro</span> Empréstimo a 0% sem taxa; à vista pelo valor de mercado, o clube aceita; e ele não vende para outro clube enquanto a sua proposta estiver aberta.</p>}
            <Rows rows={t.facts.filter((f) => f.label !== "Idade" && f.label !== "Overall")} />
          </section>
          <nav className="wk-sec" aria-label="Mais">
            {t.loan.ok ? <NavRow to={`${M}/emprestimo?clube=${encodeURIComponent(clubId)}&id=${encodeURIComponent(p.id)}`} title="Pedir empréstimo" />
              : <button type="button" className="row pr-row sp-off" aria-disabled="true" onClick={() => setErr(t.loan.why)}><span className="row-body"><span className="row-title">Pedir empréstimo</span><span className="row-sub">{t.loan.why}</span></span></button>}
            <NavRow to={`${BASE}/atleta?id=${encodeURIComponent(p.id)}`} title="Perfil e 32 atributos" />
            <NavRow to={`${BASE}/elenco/comparar?ext=${encodeURIComponent(`${clubId}:${p.id}`)}`} title="Comparar com meu elenco" />
            <NavRow to={`${BASE}/clube-elenco?id=${encodeURIComponent(clubId)}`} title={`Elenco do ${club ? club.name : "clube"}`} />
          </nav>
          <div className="cal-foot">
            <Status err={err} />
            {!t.propose.ok && <p className="sp-why">{t.propose.why}</p>}
            {t.aviso && !t.pendingOfferId && <p className="mk-hint mk-fora">{t.aviso}</p>}
            {t.propose.ok && t.refused && <p className="sp-why">Sua última proposta foi recusada{t.refused.motivo ? `: ${t.refused.motivo}` : "."} Uma nova proposta substitui a anterior.</p>}
            {t.pendingOfferId
              ? <Link className="cta" to={`${M}/negociacao?id=${encodeURIComponent(t.pendingOfferId)}`}>Ver negociação</Link>
              : <button type="button" className="cta" aria-disabled={!t.propose.ok || undefined} onClick={() => { if (t.propose.ok) navigate(`${M}/proposta?clube=${encodeURIComponent(clubId)}&id=${encodeURIComponent(p.id)}`); }}>{t.refused ? "Fazer nova proposta" : "Fazer proposta"}</button>}
            {next && <button type="button" className="tg-pass" onClick={() => navigate(ALVO(next.clubId, next.id), { replace: true })}>Passar · próximo alvo</button>}
            <button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button>
          </div>
        </>);
      }}</Loading>
    </div>
  );
}

// ---------- Fazer proposta (CAP05-T03) ----------
function MoneyInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (<>
    <label className="pr-label" htmlFor={id}>{label}</label>
    <input id={id} className="pr-input" inputMode="numeric" value={value} onChange={(e) => onChange(digits(e.target.value))} />
    {value && <p className="mk-hint">{moneyShort(Number(value))}</p>}
  </>);
}
function Installments({ value, options, onChange }: { value: number; options: number[]; onChange: (n: number) => void }) {
  return (
    <div className="pr-field">
      <span className="pr-label" id="pp-n">Parcelamento da taxa</span>
      <div className="pr-seg" role="radiogroup" aria-labelledby="pp-n">
        {options.map((n) => <button key={n} type="button" role="radio" aria-checked={value === n} className={`pr-seg-btn${value === n ? " is-on" : ""}`} onClick={() => onChange(n)}>{n === 1 ? "À vista" : `${n}x`}</button>)}
      </div>
    </div>
  );
}
export function Propose({ career, clubId, id, onChanged }: { career: Career; clubId: string; id: string; onChanged: () => void }) {
  const [info] = useInfo();
  const p = findTarget(career, clubId, id);
  const [value, setValue] = useState<string | null>(null);
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<{ id: string; valor: number; foraDaJanela?: boolean; chegaEm?: string | null; troca?: { playerId: string; nome: string; credito: number } } | null>(null);
  // FASE1-MER (MER-03/04): o que o atleta recebe — salário, papel e duração.
  const [wage, setWage] = useState<string | null>(null);
  const [role, setRole] = useState<OfferRole>("rotacao");
  const [years, setYears] = useState(3);
  const [pv, setPv] = useState<OfferPreview | null>(null);
  const [opId] = useState(newOpId);
  // SEMANA-001 (R04): cláusulas opcionais (recolhidas por padrão).
  const [bonus, setBonus] = useState("");
  const [bonusGames, setBonusGames] = useState(20);
  const [secret, setSecret] = useState(false);
  const [sellOn, setSellOn] = useState(0);
  const [trade, setTrade] = useState(""); // LACUNAS-001 (G7a): atleta seu na troca
  const v6 = !!(career.economia && career.economia.versao >= 6);
  // MERCADO-001 (economia v5): as condições de pagamento (à vista ou entrada +
  // meses), editadas em "Editar condições".
  const v5 = !!(career.economia && career.economia.versao >= 5);
  const [terms, setTerms] = useState<PayTerms>(DEFAULT_TERMS);
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!p && !sent) navigate(M, { replace: true }); }, [p, sent]);
  const sale = saleOf(info, clubId, id); // VENDA-DISPONIVEL
  useEffect(() => { if (p && value == null && info && info !== "erro") setValue(String(initialOffer(p, info.desconto, saleOf(info, clubId, id)))); }, [p, info, value]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p && wage == null) setWage(String(p.wage || 0)); }, [p, wage]);
  useEffect(() => {
    if (!p || sent || !value || !wage) return;
    let live = true;
    MarketGateway.offerPreview(clubId, id, Number(value) || 0, v5 ? 1 : n, Number(wage) || 0, v5 ? engineTerms(terms, Number(value) || 0) : null).then((r) => { if (live && r.ok) setPv(r); });
    return () => { live = false; };
  }, [clubId, id, value, n, wage, terms, !!p, !!sent]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  const back = ALVO(clubId, id);
  const send = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    const mensal = v5 ? engineTerms(terms, Number(value) || 0) : null;
    const r = await MarketGateway.propose(clubId, id, Number(value) || 0, v5 ? 1 : n, { salario: Number(wage) || 0, papel: role, anos: years, ...(mensal || {}),
      ...(Number(bonus) > 0 ? { bonus: { valor: Number(bonus), jogos: bonusGames } } : {}), ...(secret ? { sigilosa: true } : {}), ...(v6 && sellOn ? { revendaPct: sellOn } : {}), ...(trade ? { troca: trade } : {}) }, opId);
    setBusy(false);
    if (r.ok) { setSent(r); onChanged(); } else setErr(msgOf(r));
  };
  const hint = pv ? wageHint(Number(wage) || 0, pv.sugerido[role], p.wage) : null;
  const cost = v5 && pv ? offerCost(pv.capacidade, years) : null;
  const blocked = !!(cost && cost.bloqueio);
  const trades = tradeOptions(career, Number(value) || 0);
  const tradeSel = trades.find((t) => t.id === trade) || null;
  const payLabel = terms.parcelado ? `Entrada de ${terms.entradaPct}% + ${terms.meses} meses` : "À vista";
  if (sent) return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Proposta enviada.</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">{sent.foraDaJanela ? `Fora da janela: se fechar, ele chega ${sent.chegaEm || "na abertura da janela"}.` : "O clube responde em algumas rodadas."}</p>
      <section className="wk-sec"><PlayerRow name={shortName(p.name)} position={POSITION[p.group]} />
        <Rows rows={[{ label: "Sua proposta", value: moneyShort(sent.valor) }, ...(sent.troca ? [{ label: "Na troca", value: `${shortName(sent.troca.nome)} (abate ${moneyShort(sent.troca.credito)})` }] : []), { label: "Parcelamento", value: v5 ? payLabel : installmentsLabel(n) },
          { label: "Salário oferecido", value: `${moneyShort(Number(wage) || 0)}/mês` }, { label: "Papel prometido", value: ROLE[role] }, { label: "Contrato", value: yearsLabel(years) }]} />
        <p className="wk-note">{info && info !== "erro" ? `A resposta chega em ${info.esperaRodadas} rodadas. ` : ""}O clube decide o valor; o jogador decide o salário, o papel e a duração. Acompanhe em Minhas propostas.</p>
      </section>
      <div className="cal-foot">
        <Link className="cta" to={`${M}/negociacao?id=${encodeURIComponent(sent.id)}`}>Ver negociação</Link>
        <button type="button" className="link-back" onClick={() => navigate(M, { replace: true })}>Voltar ao mercado</button>
      </div>
    </div>
  );
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={back} />
      <h1 className="screen-title">Proposta de compra</h1>
      <span className="tb-bar" aria-hidden="true" />
      <Loading data={info}>{() => (<>
        <section className="wk-sec">
          <PlayerRow name={shortName(p.name)} position={POSITION[p.group]} />
          <Rows rows={[{ label: "Valor de mercado", value: p.value != null ? moneyShort(p.value) : "—" }, { label: "Salário mensal", value: p.wage != null ? moneyShort(p.wage) : "—" }, { label: "Empresário", value: empresarioDoAtleta(p.id).nome }]} />
        </section>
        <section className="wk-sec pr-pad">
          <MoneyInput id="pp-v" label="Sua proposta (R$)" value={value || ""} onChange={setValue} />
          {(info as MarketInfo).desconto > 0 && <p className="mk-hint">Desconto de contratação de {(info as MarketInfo).desconto}% aplicado ao valor sugerido.</p>}
          {sale && <p className="mk-hint">À venda ({sale.motivo.toLowerCase()}): o clube aceita a partir de {moneyShort(sale.valorMinimo)}; prometendo titular ou rotação, ele aceita o salário atual.</p>}
          {v5 ? (
            <div className="pr-field mk-terms">
              <span className="pr-label">Pagamento da taxa</span>
              <button type="button" className="row pr-row" onClick={() => setEditing(true)} aria-haspopup="dialog">
                <span className="row-body"><span className="row-title">{payLabel}</span><span className="row-sub">Editar condições</span></span><IconChevron className="row-chevron" />
              </button>
            </div>
          ) : <Installments value={n} options={(info as MarketInfo).parcelas} onChange={setN} />}
          <p className="wk-note">Propor menos que o valor de mercado é possível, mas o clube pode recusar, pedir mais ou demorar para responder.</p>
        </section>
        <details className="wk-sec pr-pad mk-clauses">
          <summary className="row pr-row"><span className="row-body"><span className="row-title">Cláusulas</span><span className="row-sub">{[Number(bonus) > 0 ? `bônus ${moneyShort(Number(bonus))} com ${bonusGames} jogos` : null, secret ? "sigilosa" : "pública", sellOn ? `revenda ${sellOn}%` : null, tradeSel ? `troca: ${tradeSel.name}` : null].filter(Boolean).join(" · ")}</span></span><IconChevron className="row-chevron" /></summary>
          <MoneyInput id="pp-b" label="Bônus por jogos na temporada (R$, opcional)" value={bonus} onChange={setBonus} />
          <Seg id="pp-bj" label="Jogos para pagar o bônus" value={bonusGames} opts={[10, 20, 30].map((j) => [j, `${j}`] as [number, string])} onChange={setBonusGames} />
          <p className="wk-note">Dinheiro condicionado: só é pago se ele fizer os jogos nesta temporada. O vendedor conta metade do bônus no valor (até metade da proposta).</p>
          {v6 && <Seg id="pp-ro" label="Percentual de revenda ao vendedor" value={sellOn} opts={[0, 10, 15, 20].map((x) => [x, x ? `${x}%` : "Sem"] as [number, string])} onChange={setSellOn} />}
          {v6 && <p className="wk-note">Base: o valor da sua próxima venda dele. Com revenda, o vendedor aceita uma taxa fixa menor.</p>}
          {trades.length > 0 && (
            <div className="pr-field">
              <label className="pr-label" htmlFor="pp-tr">Atleta seu na troca (opcional)</label>
              <select id="pp-tr" className="pr-input" value={trade} onChange={(e) => setTrade(e.target.value)}>
                <option value="">Sem troca</option>
                {trades.map((t) => <option key={t.id} value={t.id}>{t.name} · abate {moneyShort(t.credit)}</option>)}
              </select>
            </div>
          )}
          {tradeSel && <p className="wk-note">{tradeSel.name} vai para o clube vendedor pelo valor de mercado −20%. {(Number(value) || 0) > tradeSel.credit ? `Do caixa sai só ${moneyShort((Number(value) || 0) - tradeSel.credit)}.` : "Ele cobre a proposta inteira; nada sai do caixa."}</p>}
          <Seg id="pp-sg" label="Divulgação" value={secret ? 1 : 0} opts={[[0, "Pública"], [1, "Sigilosa"]] as [number, string][]} onChange={(x) => setSecret(x === 1)} />
          <p className="wk-note">Sigilosa: nenhum concorrente fica sabendo, mas sem disputa o clube pede cerca de 3% a mais.</p>
        </details>
        <section className="wk-sec pr-pad" aria-labelledby="pp-at"><h2 className="kicker-caps" id="pp-at">Para o jogador</h2>
          <MoneyInput id="pp-s" label="Salário mensal oferecido (R$)" value={wage || ""} onChange={setWage} />
          <Seg id="pp-r" label="Papel prometido" value={role} opts={ROLES.map((r) => [r, ROLE[r]] as [OfferRole, string])} onChange={setRole} />
          {hint && <p className={`mk-hint${hint.tone === "neg" ? " is-neg" : ""}`}>{hint.text}</p>}
          <Seg id="pp-y" label="Duração do contrato" value={years} opts={YEARS.map((y) => [y, `${y}`] as [number, string])} onChange={setYears} />
          <p className="wk-note">{role === "titular" ? "Prometer titularidade convence mais, mas ele cobra: no banco, a moral cai mais rápido nesta temporada." : role === "rotacao" ? "Prometer rotação: fora da lista de jogo, a moral cai mais nesta temporada." : "Sem promessa de jogar: ele tende a pedir mais salário."}</p>
        </section>
        {cost && (
          <section className="wk-sec mk-impact mk-cost" aria-labelledby="pp-im"><h2 className="kicker-caps" id="pp-im">Antes de enviar</h2>
            <Rows rows={cost.rows} />
            <p className="wk-note">{cost.detalheMensal}.</p>
            <p className="wk-note">{cost.detalheTotal}.</p>
            {cost.espacos.length > 0 && <Rows rows={cost.espacos.map((e) => ({ label: e.label, value: `${moneyShort(e.antes)} → ${moneyShort(Math.max(0, e.depois))}`, tone: e.depois < 0 ? "neg" as const : undefined }))} />}
            {cost.bloqueio && <p className="inline-error mk-block" role="alert">{cost.bloqueio.texto}</p>}
            {cost.risco && <p className="mk-hint is-neg mk-risk">{cost.risco}</p>}
          </section>
        )}
        {pv && !cost && (
          <section className="wk-sec mk-impact" aria-labelledby="pp-im"><h2 className="kicker-caps" id="pp-im">Antes de enviar</h2>
            <Rows rows={[
              { label: "Pago no fechamento", value: pv.parcelas > 1 ? `${moneyShort(pv.primeira)} (1ª de ${pv.parcelas})` : moneyShort(pv.primeira) },
              { label: "Salário assumido", value: `${moneyShort(pv.salario)}/mês${pv.salarioAtual ? ` (hoje ${moneyShort(pv.salarioAtual)})` : ""}` },
              { label: "Caixa", value: `${moneyShort(pv.caixaAntes)} → ${moneyShort(pv.caixaDepois)}`, tone: pv.caixaDepois < 0 ? "neg" : undefined },
              { label: "Folha salarial mensal", value: `${moneyShort(pv.folhaAntes)} → ${moneyShort(pv.folhaDepois)}`, tone: pv.teto != null && pv.folhaDepois > pv.teto ? "neg" : undefined },
              ...(pv.teto != null ? [{ label: "Teto da folha", value: moneyShort(pv.teto) }] : []),
            ]} />
          </section>
        )}
      </>)}</Loading>
      <div className="cal-foot">
        <Status err={err} />
        {info && info !== "erro" && !info.janela.aberta && <p className="mk-hint mk-fora">{foraDaJanelaTexto(info)}</p>}
        <button type="button" className="cta" aria-disabled={busy || !value || !Number(wage) || blocked || undefined} onClick={() => { if (value && Number(wage) && !blocked) send(); }}>{busy ? "Enviando…" : "Enviar proposta"}</button>
        <button type="button" className="link-back" disabled={busy} onClick={() => goBackTo(back)}>Cancelar</button>
      </div>
      {editing && <TermsSheet terms={terms} value={Number(value) || 0} onClose={() => setEditing(false)} onApply={(t) => { setTerms(t); setEditing(false); }} />}
    </div>
  );
}
// "Editar condições" (MERCADO-001): à vista ou entrada (20%–40% sugeridos,
// até 100%) + saldo em até 24 meses.
function TermsSheet({ terms, value, onClose, onApply }: { terms: PayTerms; value: number; onClose: () => void; onApply: (t: PayTerms) => void }) {
  const [t, setT] = useState<PayTerms>(terms);
  const entrada = Math.round((value * t.entradaPct) / 100 / 1000) * 1000;
  return (
    <Sheet className="tl" labelledBy="ts-t" onDismiss={onClose}>
      <h2 id="ts-t" className="sheet-title">Condições de pagamento</h2>
      <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
      <p className="wk-sheet-text">À vista, ou uma entrada e o saldo em parcelas mensais. O vendedor recebe cada parcela no mês.</p>
      <Seg id="ts-m" label="Forma" value={t.parcelado ? "p" : "v"} opts={[["v", "À vista"], ["p", "Parcelado"]]} onChange={(x) => setT({ ...t, parcelado: x === "p" })} />
      {t.parcelado && (<>
        <Seg id="ts-e" label="Entrada" value={t.entradaPct} opts={ENTRY_PCTS.filter((x) => x < 100).map((x) => [x, `${x}%`] as [number, string])} onChange={(x) => setT({ ...t, entradaPct: x })} />
        <Seg id="ts-n" label="Saldo em" value={t.meses} opts={MONTHS.map((x) => [x, `${x}m`] as [number, string])} onChange={(x) => setT({ ...t, meses: x })} />
        <p className="mk-hint">Entrada de {moneyShort(entrada)} e {t.meses} parcelas de {moneyShort(Math.round((value - entrada) / t.meses))}.</p>
      </>)}
      <button type="button" className="cta sp-sheet-cta" onClick={() => onApply(t)}>Aplicar</button>
      <button type="button" className="text-btn" onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}

// ---------- Minhas propostas (CAP05-N02) ----------
export function MyOffers({ career }: { career: Career }) {
  const list = career.pendingOffersOut || [];
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Minhas propostas</h1>
      <span className="tb-bar" aria-hidden="true" />
      {list.length ? (() => {
        // TL-074: agrupadas pelo que pedem de você.
        const all = list.map((o) => ({ o, n: buildNegotiation(o) }));
        const groups: [string, string, typeof all][] = [
          ["mo-r", "Com resposta do clube", all.filter(({ n }) => !n.agreed && (n.counter || n.askedWage || n.refused))],
          ["mo-w", "Aguardando resposta", all.filter(({ n }) => !n.agreed && !n.counter && !n.askedWage && !n.refused)],
          ["mo-a", "Acordos fechados", all.filter(({ n }) => n.agreed)],
        ];
        return groups.filter(([, , g]) => g.length).map(([gid, label, g]) => (
          <section key={gid} className="wk-sec" aria-labelledby={gid}><h2 className="kicker-caps" id={gid}>{label} <span className="mk-gn">{g.length}</span></h2>
            {g.map(({ o, n }) => (
              <Link key={o.id} className="row pr-row" to={`${M}/negociacao?id=${encodeURIComponent(o.id)}`}>
                <span className="row-body"><span className="row-title">{n.short}</span><span className="row-sub">{n.club} · {n.mine.value}</span></span>
                <span className={`row-sub pr-val mk-st${n.status.tone ? ` is-${n.status.tone}` : ""}`}>{n.status.text}</span><IconChevron className="row-chevron" />
              </Link>
            ))}
          </section>
        ));
      })() : <section className="wk-sec"><p className="wk-note">Nenhuma proposta em andamento. Propostas aceitas, recusadas ou retiradas ficam no histórico.</p></section>}
      <nav className="wk-sec" aria-label="Mais"><NavRow to={`${M}/historico`} title="Histórico de negociações" /></nav>
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button></div>
    </div>
  );
}

// ---------- Negociação (CAP05-T04) + Confirmar compra (CAP05-N07) ----------
function ImpactRows({ pv, buy }: { pv: Preview; buy: boolean }) {
  return <Rows rows={[
    { label: buy ? "Valor da transferência" : "Valor da venda", value: moneyShort(pv.valor) },
    { label: "Parcelas", value: pv.parcelas > 1 ? `${pv.parcelas}x de ${moneyShort(pv.porParcela)}` : "À vista" },
    { label: buy ? "Pago agora" : "Recebido agora", value: moneyShort(pv.primeira) },
  ]} />;
}
function ImpactClub({ pv }: { pv: Preview }) {
  return (
    <section className="wk-sec mk-impact" aria-labelledby="ic-t"><h2 className="kicker-caps" id="ic-t">Impacto no clube</h2>
      <Rows rows={[
        { label: "Caixa", value: `${moneyShort(pv.caixaAntes)} → ${moneyShort(pv.caixaDepois)}`, tone: pv.caixaDepois < 0 ? "neg" : undefined },
        { label: "Folha salarial mensal", value: `${moneyShort(pv.folhaAntes)} → ${moneyShort(pv.folhaDepois)}`, tone: pv.teto != null && pv.folhaDepois > pv.teto ? "neg" : undefined },
      ]} />
    </section>
  );
}
function RaiseSheet({ min, suggested, onClose, onSend }: { min: number; suggested: number; onClose: () => void; onSend: (v: number) => Promise<string | null> }) {
  const [v, setV] = useState(String(suggested));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    const n = Number(v) || 0;
    if (n < min) { setErr(`A nova proposta precisa ser de pelo menos ${moneyShort(min)}.`); return; }
    setBusy(true); setErr(null);
    const e = await onSend(n);
    setBusy(false);
    if (e) setErr(e);
  };
  return (
    <Sheet className="tl" labelledBy="rs-t" onDismiss={busy ? undefined : onClose}>
      <h2 id="rs-t" className="sheet-title">Aumentar proposta</h2>
      <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
      <p className="wk-sheet-text">O clube volta a analisar a proposta nova.</p>
      <MoneyInput id="rs-v" label="Nova proposta (R$)" value={v} onChange={setV} />
      {err && <p className="inline-error" role="alert">{err}</p>}
      <button type="button" className="cta sp-sheet-cta" aria-disabled={busy || undefined} onClick={go}>{busy ? "Enviando…" : "Enviar proposta"}</button>
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}
export function Negotiation({ career, id, onChanged }: { career: Career; id: string; onChanged: () => Promise<void> | void }) {
  const o = (career.pendingOffersOut || []).find((x) => x.id === id) || null;
  const [raise, setRaise] = useState(false);
  const [confirm, setConfirm] = useState<Preview | null>(null);
  const [quit, setQuit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; text: string; name: string } | null>(null);
  const [opId, setOpId] = useState(newOpId);
  useEffect(() => { if (!o && !done) navigate(`${M}/propostas`, { replace: true }); }, [o, done]);
  if (done) return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">{done.ok ? "Reforço contratado." : "Negócio desfeito."}</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">{done.text}</p>
      <div className="cal-foot">
        {done.ok && <Link className="cta" to={`${BASE}/elenco`}>Ver elenco</Link>}
        <button type="button" className="link-back" onClick={() => navigate(M, { replace: true })}>Voltar ao mercado</button>
      </div>
    </div>
  );
  if (!o) return null;
  const n = buildNegotiation(o);
  const target = findTarget(career, o.clubId, o.playerId);
  const openConfirm = async () => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.buyPreview(o.id);
    setBusy(false);
    if (r.ok) setConfirm(r); else setErr(msgOf(r));
  };
  const accept = async () => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.acceptCounter(o.id, opId);
    setBusy(false); setConfirm(null);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setOpId(newOpId());
    await onChanged();
    // O clube aceitou; o jogador pediu mais salário ou recusou: a proposta
    // fica na lista com o motivo e a próxima ação.
    if (!r.comprado && r.atleta) { setMsg(r.mensagem); return; }
    // JANELA-001: fora da janela vira acordo (a tela mostra o acordo).
    if (r.acordo) { setMsg(r.mensagem); return; }
    if (r.comprado && r.coletiva) { navigate(`${BASE}/coletiva?volta=${encodeURIComponent(`${BASE}/elenco`)}`, { replace: true }); return; }
    setDone(r.comprado ? { ok: true, name: n.short, text: `${n.short} chegou do ${n.club}. A compra entrou no caixa e no histórico.` } : { ok: false, name: n.short, text: r.mensagem || "A compra não pôde ser concluída." });
  };
  const acceptWage = async () => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.acceptWage(o.id, opId);
    setBusy(false); setConfirm(null);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setOpId(newOpId());
    await onChanged();
    if (r.comprado && r.coletiva) { navigate(`${BASE}/coletiva?volta=${encodeURIComponent(`${BASE}/elenco`)}`, { replace: true }); return; }
    if (r.acordo) { setMsg(r.mensagem); return; }
    if (!r.comprado && r.mensagem && !/não está mais/.test(r.mensagem)) { setMsg(r.mensagem); return; }
    setDone(r.comprado ? { ok: true, name: n.short, text: `${n.short} chegou do ${n.club}. A compra entrou no caixa e no histórico.` } : { ok: false, name: n.short, text: r.mensagem || "A compra não pôde ser concluída." });
  };
  const withdraw = async () => {
    setBusy(true); setErr(null);
    const r = await (n.open ? MarketGateway.withdraw(o.id) : MarketGateway.dismiss(o.id));
    setBusy(false); setQuit(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    await onChanged();
    navigate(`${M}/propostas`, { replace: true });
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={`${M}/propostas`} />
      <h1 className="screen-title">Negociação</h1>
      <span className="tb-bar" aria-hidden="true" />
      <section className="wk-sec">
        <PlayerRow name={n.short} position={`${target ? POSITION[target.group] : ""}${target ? " · " : ""}${n.club}`} to={target ? ALVO(o.clubId, o.playerId) : undefined} />
      </section>
      <section className="wk-sec" aria-labelledby="ng-m"><h2 className="kicker-caps" id="ng-m">Sua proposta</h2>
        {n.counter
          ? <dl className="mk-vs"><div><dt>Você ofereceu</dt><dd>{n.mine.value}</dd></div><div className="is-alert"><dt>O clube pede</dt><dd>{n.counter}</dd></div></dl>
          : <p className="mk-big">{n.mine.value}</p>}
        <Rows rows={[{ label: "Parcelamento", value: n.mine.installments }, ...(n.mine.trade ? [{ label: "Na troca", value: n.mine.trade }] : []), { label: "Valor de mercado", value: n.market }, { label: "Situação", value: n.status.text }]} />
        {n.wait && <p className="wk-note">{n.wait}</p>}
        {n.agreed && <p className="wk-note mk-acordo">{n.agreed}</p>}
      </section>
      {n.terms && (
        <section className="wk-sec" aria-labelledby="ng-t"><h2 className="kicker-caps" id="ng-t">Para o jogador</h2><Rows rows={n.terms} /></section>
      )}
      {n.counter && (
        <section className="wk-sec" aria-labelledby="ng-c"><h2 className="kicker-caps" id="ng-c">Contraproposta do clube</h2>
          <p className="wk-note">{n.reason || `Para fechar, o clube pede ${n.counter}. Aceite, aumente a sua proposta ou desista.`}</p>
        </section>
      )}
      {!n.counter && n.reason && (
        <section className="wk-sec" aria-labelledby="ng-why"><h2 className="kicker-caps" id="ng-why">{n.refused ? "Por que recusou" : "O que ele pede"}</h2>
          {n.askedWage && <p className="mk-big">{n.askedWage}/mês</p>}
          <p className="wk-note">{n.reason}</p>
        </section>
      )}
      {n.rival && (
        <section className="wk-sec" aria-labelledby="ng-r"><h2 className="kicker-caps" id="ng-r">Proposta concorrente</h2>
          <Rows rows={[{ label: n.rival.club, value: `${n.rival.value} · ${n.rival.installments}` }]} />
          {n.analysis && <p className="wk-note">{n.analysis}</p>}
        </section>
      )}
      <nav className="wk-sec" aria-label="Ações">
        {n.open && <button type="button" className="row pr-row" disabled={busy} onClick={() => setRaise(true)}><span className="row-body"><span className="row-title">Aumentar proposta</span></span><IconChevron className="row-chevron" /></button>}
        {!n.open && !n.agreed && target && <NavRow to={`${M}/proposta?clube=${encodeURIComponent(o.clubId)}&id=${encodeURIComponent(o.playerId)}`} title="Fazer nova proposta" sub={n.refused ? "Mude o valor, o salário, o papel ou a duração" : "Ofereça outro salário, papel ou duração"} />}
        <NavRow to={M} title="Voltar ao mercado" />
      </nav>
      <div className="cal-foot">
        <Status msg={msg} err={err} />
        {n.counter && <button type="button" className="cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) openConfirm(); }}>Aceitar contraproposta</button>}
        {n.askedWage && <button type="button" className="cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) acceptWage(); }}>{busy ? "Concluindo…" : `Aceitar salário pedido (${n.askedWage})`}</button>}
        {!n.agreed && <button type="button" className="link-back mk-quit" disabled={busy} onClick={() => setQuit(true)}>{n.open ? "Desistir" : "Dispensar"}</button>}
      </div>
      {raise && <RaiseSheet min={n.minRaise} suggested={n.suggestedRaise} onClose={() => setRaise(false)} onSend={async (v) => {
        const r = await MarketGateway.raise(o.id, v);
        if (!r.ok) return msgOf(r);
        setRaise(false); setMsg(`Proposta atualizada para ${moneyShort(v)}.`); await onChanged(); return null;
      }} />}
      {confirm && (
        <Sheet className="tl" labelledBy="cc-t" onDismiss={busy ? undefined : () => setConfirm(null)}>
          <h2 id="cc-t" className="sheet-title">Confirmar contratação</h2>
          <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
          <p className="wk-sheet-text">Revise o impacto antes de concluir.</p>
          <PlayerRow name={n.short} position={target ? POSITION[target.group] : n.club} />
          <ImpactRows pv={confirm} buy />
          <ImpactClub pv={confirm} />
          <button type="button" className="cta sp-sheet-cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) accept(); }}>{busy ? "Concluindo…" : "Confirmar"}</button>
          <button type="button" className="text-btn" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
        </Sheet>
      )}
      {quit && (
        <Sheet className="tl" alert labelledBy="qt-t" describedBy="qt-d" onDismiss={busy ? undefined : () => setQuit(false)}>
          <h2 id="qt-t" className="sheet-title">{n.open ? "Desistir?" : "Dispensar?"}</h2>
          <p id="qt-d" className="wk-sheet-text">{n.open ? `Sua proposta por ${n.short} será retirada.` : `A proposta por ${n.short} sai da lista.`}</p>
          <button type="button" className="cta" data-autofocus onClick={() => setQuit(false)}>Continuar negociando</button>
          <button type="button" className="text-btn pr-danger-text" disabled={busy} onClick={withdraw}>{busy ? "…" : n.open ? "Desistir" : "Dispensar"}</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------- Minhas vendas (CAP05-N05) ----------
export function MySales({ career, onChanged }: { career: Career; onChanged: () => Promise<void> | void }) {
  const list = buildSales(career);
  const [ask, setAsk] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const unlist = async () => {
    if (!ask) return;
    setBusy(true); setErr(null);
    const r = await MarketGateway.unlist(ask.id);
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); setAsk(null); return; }
    setMsg(`${ask.name} não está mais à venda.`); setAsk(null); await onChanged();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Minhas vendas</h1>
      <span className="tb-bar" aria-hidden="true" />
      {list.length ? list.map((l) => (
        <section key={l.id} className="wk-sec" aria-label={l.short}>
          <Link className="row sp-player mk-sale" to={`${BASE}/elenco/ficha?id=${encodeURIComponent(l.playerId)}`}>
            <Jersey value="" size={44} />
            <span className="row-body"><span className="row-title">{l.short}</span><span className="row-sub">{l.position} · pedido {l.asking} · mercado {l.market}</span></span>
            <span className={`mk-sale-n${l.offers.length ? " is-on" : ""}`}>{l.offers.length ? `${l.offers.length} ${l.offers.length === 1 ? "proposta" : "propostas"}` : "Sem propostas"}</span>
          </Link>
          {l.offers.length
            ? <NavRow to={`${M}/vendas/propostas?id=${encodeURIComponent(l.id)}`} title="Propostas recebidas" value={`${l.offers.length} · Ver`} />
            : <p className="wk-note">Nenhuma proposta ainda: aguardando interessados.</p>}
          <button type="button" className="row pr-row" disabled={busy} onClick={() => setAsk({ id: l.id, name: l.short })}><span className="row-body"><span className="row-title">Retirar do mercado</span></span><IconChevron className="row-chevron" /></button>
        </section>
      )) : <p className="wk-note pr-pad">Nenhum jogador à venda. Para anunciar, abra a ficha do jogador e escolha "Colocar à venda". Vender é possível mesmo com a janela fechada.</p>}
      <div className="cal-foot">
        <Status msg={msg} err={err} />
        <button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button>
      </div>
      {ask && (
        <Sheet className="tl" alert labelledBy="ul-t" describedBy="ul-d" onDismiss={busy ? undefined : () => setAsk(null)}>
          <h2 id="ul-t" className="sheet-title">Retirar do mercado?</h2>
          <p id="ul-d" className="wk-sheet-text">{ask.name} deixa de estar à venda, e as propostas recebidas são descartadas.</p>
          <button type="button" className="cta" data-autofocus onClick={() => setAsk(null)}>Manter à venda</button>
          <button type="button" className="text-btn pr-danger-text" disabled={busy} onClick={unlist}>{busy ? "…" : "Retirar do mercado"}</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------- Escolha a melhor oferta (CAP05-N03) ----------
export function SaleOffers({ career, id, onChanged }: { career: Career; id: string; onChanged: () => Promise<void> | void }) {
  const l = buildSales(career).find((x) => x.id === id) || null;
  const [pick, setPick] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Preview | null>(null);
  const [rejectAll, setRejectAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sold, setSold] = useState<string | null>(null);
  const [saleOp] = useState(newOpId);
  useEffect(() => { if (!sold && (!l || !l.offers.length)) navigate(`${M}/vendas`, { replace: true }); }, [l, sold]);
  if (sold) return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={`${M}/vendas`} />
      <h1 className="screen-title">Venda concluída.</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">{sold}</p>
      <div className="cal-foot"><button type="button" className="cta" onClick={() => navigate(`${M}/vendas`, { replace: true })}>Voltar às vendas</button></div>
    </div>
  );
  if (!l || !l.offers.length) return null;
  const chosen = l.offers.find((o) => o.id === pick) || null;
  const openConfirm = async () => {
    if (!chosen) { setErr("Escolha uma proposta."); return; }
    setBusy(true); setErr(null);
    const r = await MarketGateway.salePreview(l.id, chosen.id);
    setBusy(false);
    if (r.ok) setConfirm(r); else setErr(msgOf(r));
  };
  const accept = async () => {
    if (!chosen) return;
    setBusy(true); setErr(null);
    const r = await MarketGateway.acceptSale(l.id, chosen.id, saleOp);
    setBusy(false); setConfirm(null);
    if (!r.ok) { setErr(msgOf(r)); return; }
    await onChanged();
    if (!r.vendido) { setErr(r.mensagem || "A venda não pôde ser concluída."); return; }
    if (r.coletiva) { navigate(`${BASE}/coletiva?volta=${encodeURIComponent(`${M}/vendas`)}`, { replace: true }); return; }
    setSold(`${l.short} foi vendido ao ${chosen.club} por ${chosen.value}.`);
  };
  const reject = async (offerId: string | null) => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.rejectSale(l.id, offerId);
    setBusy(false); setRejectAll(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setPick(null); setMsg(offerId ? "Proposta recusada. O anúncio continua." : "Propostas recusadas. O anúncio continua."); await onChanged();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={`${M}/vendas`} />
      <h1 className="screen-title">Ofertas de venda</h1>
      <span className="tb-bar" aria-hidden="true" />
      <section className="wk-sec">
        <PlayerRow name={l.short} position={`${l.position} · pedido ${l.asking}`} />
        <div className="mk-offers" role="radiogroup" aria-label="Propostas">
          {l.offers.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={pick === o.id} className={`row pr-check mk-offer${pick === o.id ? " is-on" : ""}`} onClick={() => setPick(o.id)}>
              <span className="pr-box" aria-hidden="true">{pick === o.id && <IconCheck />}</span>
              <span className="row-body"><span className="row-title">{o.club}</span><span className="row-sub">Valor {o.value} · {o.installments} · agora {o.now}</span>{o.tags.length > 0 && <span className="mk-offer-tags">{o.tags.map((t) => <span key={t} className="mk-offer-tag">{t}</span>)}</span>}</span>
            </button>
          ))}
        </div>
        {chosen && <button type="button" className="text-btn mk-reject" disabled={busy} onClick={() => reject(chosen.id)}>Recusar só a do {chosen.club}</button>}
      </section>
      <div className="cal-foot">
        <Status msg={msg} err={err} />
        <button type="button" className="cta" aria-disabled={busy || !chosen || undefined} onClick={() => { if (!busy) openConfirm(); }}>Escolher proposta</button>
        <button type="button" className="link-back" disabled={busy} onClick={() => setRejectAll(true)}>Recusar todas</button>
      </div>
      {confirm && chosen && (
        <Sheet className="tl" labelledBy="cv-t" onDismiss={busy ? undefined : () => setConfirm(null)}>
          <h2 id="cv-t" className="sheet-title">Confirmar venda</h2>
          <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
          <p className="wk-sheet-text">{l.short} vai para o {chosen.club}.</p>
          <ImpactRows pv={confirm} buy={false} />
          <ImpactClub pv={confirm} />
          <button type="button" className="cta sp-sheet-cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) accept(); }}>{busy ? "Concluindo…" : "Confirmar"}</button>
          <button type="button" className="text-btn" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
        </Sheet>
      )}
      {rejectAll && (
        <Sheet className="tl" alert labelledBy="ra-t" describedBy="ra-d" onDismiss={busy ? undefined : () => setRejectAll(false)}>
          <h2 id="ra-t" className="sheet-title">Recusar todas?</h2>
          <p id="ra-d" className="wk-sheet-text">As {l.offers.length} propostas por {l.short} serão recusadas. O anúncio continua ativo.</p>
          <button type="button" className="cta" data-autofocus onClick={() => setRejectAll(false)}>Cancelar</button>
          <button type="button" className="text-btn pr-danger-text" disabled={busy} onClick={() => reject(null)}>{busy ? "…" : "Recusar todas"}</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------- Colocar à venda (CAP05-N04): folha aberta pela ficha ----------
export function ListSheet({ player, onClose, onDone }: { player: Player; onClose: () => void; onDone: (msg: string) => void }) {
  const [v, setV] = useState(String(player.value || 0));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.list(player.id, Number(v) || 0);
    setBusy(false);
    if (r.ok) onDone(`${shortName(player.name)} à venda por ${moneyShort(r.valor)}. Acompanhe em Minhas vendas.`); else setErr(msgOf(r));
  };
  return (
    <Sheet className="tl" labelledBy="ls-t" onDismiss={busy ? undefined : onClose}>
      <h2 id="ls-t" className="sheet-title">Colocar à venda</h2>
      <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
      <p className="wk-sheet-text">Defina o valor pedido pelo jogador.</p>
      <PlayerRow name={shortName(player.name)} position={POSITION[player.group]} />
      <Rows rows={[{ label: "Valor de mercado", value: player.value != null ? moneyShort(player.value) : "—" }]} />
      <MoneyInput id="ls-v" label="Valor pedido (R$)" value={v} onChange={setV} />
      <p className="mk-hint">Pedir acima do valor de mercado é possível, mas atrai menos interessados.</p>
      {err && <p className="inline-error" role="alert">{err}</p>}
      <button type="button" className="cta sp-sheet-cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) go(); }}>{busy ? "Anunciando…" : "Anunciar"}</button>
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}

// ---------- Empréstimo (CAP05-N06): entrada (clube=) ou saída ----------
export function Seg<T extends string | number>({ id, label, value, opts, onChange }: { id: string; label: string; value: T; opts: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="pr-field">
      <span className="pr-label" id={id}>{label}</span>
      <div className="pr-seg" role="radiogroup" aria-labelledby={id}>
        {opts.map(([v, l]) => <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={`pr-seg-btn${value === v ? " is-on" : ""}`} onClick={() => onChange(v)}>{l}</button>)}
      </div>
    </div>
  );
}
export function Loan({ career, clubId, id, onChanged }: { career: Career; clubId: string | null; id: string; onChanged: () => Promise<void> | void }) {
  const incoming = !!clubId;
  const p = incoming ? findTarget(career, clubId!, id) : (career.squad || []).find((x) => x.id === id) || null;
  const [prep, setPrep] = useState<LoanPrep | null>(null);
  const [prepErr, setPrepErr] = useState<string | null>(null);
  const [dur, setDur] = useState<LoanDuration>("temporada");
  const [pct, setPct] = useState(50);
  const [clause, setClause] = useState<LoanClause>("nenhuma");
  const [cv, setCv] = useState(String(p?.value || 0));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [askPct, setAskPct] = useState<number | null>(null);
  const [loanOp] = useState(newOpId);
  const [info] = useInfo();
  const available = incoming && !!info && info !== "erro" && (info.disponiveisEmprestimo || []).includes(String(id));
  const back = incoming ? ALVO(clubId!, id) : `${BASE}/elenco/ficha?id=${encodeURIComponent(id)}&tela=numeros`;
  useEffect(() => { if (!p && !done) navigate(incoming ? M : `${BASE}/elenco`, { replace: true }); }, [p, done, incoming]);
  // Saída: o clube interessado é sorteado ao abrir, como no jogo.
  useEffect(() => {
    if (incoming || !p) return;
    let live = true;
    MarketGateway.prepareLoanOut(id).then((r) => { if (!live) return; if (r.ok) setPrep(r); else setPrepErr(msgOf(r)); });
    return () => { live = false; };
  }, [incoming, id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (done) return (
    <div className="wk pr tl">
      <Head ctx="Empréstimo" back={incoming ? M : `${BASE}/elenco`} />
      <h1 className="screen-title">Empréstimo fechado.</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">{done}</p>
      <div className="cal-foot"><button type="button" className="cta" onClick={() => navigate(incoming ? `${BASE}/elenco` : M, { replace: true })}>{incoming ? "Ver elenco" : "Ir ao mercado"}</button></div>
    </div>
  );
  if (!p) return null;
  const club = incoming ? (career.divisionTeams ? Object.values(career.divisionTeams).flat() : []).find((t) => String(t.id) === clubId) : null;
  // EMPRESTIMO-003 / PARCEIROS-001: 0% (parceiro aceita; limite de 3).
  const partner = incoming && isPartner(career, clubId!);
  const zeroUsed = zeroLoansUsed(career);
  const send = async (pctNow = pct) => {
    if (busy) return;
    setBusy(true); setErr(null); setAskPct(null);
    const value = clause === "nenhuma" ? 0 : Number(cv) || 0;
    const r = incoming ? await MarketGateway.loanIn(clubId!, id, dur, pctNow, clause, value, loanOp) : await MarketGateway.loanOut(id, dur, clause, value, loanOp);
    setBusy(false);
    if (!r.ok) {
      // FASE1-MER (MER-05): o clube de origem pede um percentual maior.
      const pedido = (r as { pctPedido?: number }).pctPedido;
      if (r.motivo === "contra" && pedido) { setAskPct(pedido); setErr(msgOf(r)); return; }
      setErr(msgOf(r)); return;
    }
    await onChanged();
    const when = dur === "meia" ? "por 6 meses" : "até o fim da temporada";
    const acordo = incoming && (r as { acordo?: boolean }).acordo;
    if (acordo) { setDone(`Acordo fechado: ${shortName(p.name)} chega emprestado do ${club ? club.name : "clube"} ${(r as { chegaEm?: string | null }).chegaEm || "na abertura da janela"}, quando a janela abrir (${when} a partir daí, ${pct === 0 ? "sem salário pago por você" : `com ${pct}% do salário pago por você`}). Acompanhe em Minhas propostas.`); return; }
    setDone(incoming ? `${shortName(p.name)} chega emprestado do ${club ? club.name : "clube"} ${when}, ${pct === 0 ? "sem salário: o clube de origem paga tudo" : `com ${pct}% do salário pago por você`}.`
      : `${shortName(p.name)} vai emprestado para o ${prep!.clube.nome} ${when}. Você recebe ${moneyShort(dur === "meia" ? prep!.taxaMeia : prep!.taxaTemporada)}.`);
  };
  const blocked = !incoming && !prep;
  return (
    <div className="wk pr tl">
      <Head ctx="Empréstimo" back={back} />
      <h1 className="screen-title">Proposta de empréstimo</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">Condições para {incoming ? "entrada" : "saída"} do jogador.</p>
      <section className="wk-sec">
        <PlayerRow name={shortName(p.name)} position={POSITION[p.group]} />
        {incoming
          ? <Rows rows={[{ label: "Clube", value: club ? club.name : "—" }, { label: "Salário cheio", value: p.wage != null ? moneyShort(p.wage) : "—" }]} />
          : prep ? <Rows rows={[{ label: "Clube interessado", value: prep.clube.nome }, { label: "Taxa que você recebe", value: moneyShort(dur === "meia" ? prep.taxaMeia : prep.taxaTemporada) }]} />
            : <p className={prepErr ? "inline-error" : "wk-note"} role={prepErr ? "alert" : "status"}>{prepErr || "Procurando um clube interessado…"}</p>}
      </section>
      {!blocked && (
        <section className="wk-sec pr-pad">
          <Seg id="ln-d" label="Duração do empréstimo" value={dur} opts={[["temporada", "Temporada inteira"], ["meia", "6 meses"]]} onChange={setDur} />
          {incoming && <>
            <Seg id="ln-p" label="Percentual do salário que você paga" value={pct} opts={[[0, "0%"], [50, "50%"], [75, "75%"], [100, "100%"]]} onChange={setPct} />
            <p className="mk-hint">{pct === 0 ? "Você não paga salário: o clube de origem paga tudo, e não há taxa de empréstimo." : `Você paga ${moneyShort(loanWage(p.wage || 0, pct))} por mês.`}</p>
            {pct === 0 && <p className="mk-hint mk-zero">{partner ? "Clube parceiro: o empréstimo a 0% é aceito." : zeroLoanRule(career)} Você tem {zeroUsed} de {ZERO_LOAN_MAX} emprestados a 0%.</p>}
            {available && <p className="mk-hint">Disponível para empréstimo: o clube libera a partir de 50% do salário, se ele for titular ou rotação no seu time.</p>}
          </>}
          <Seg id="ln-c" label="Cláusula de compra ao fim do empréstimo" value={clause} opts={[["nenhuma", "Nenhuma"], ["opcional", "Opcional"], ["obrigatoria", "Obrigatória"]]} onChange={setClause} />
          {clause !== "nenhuma" && <MoneyInput id="ln-v" label="Valor da cláusula (R$)" value={cv} onChange={setCv} />}
        </section>
      )}
      <div className="cal-foot">
        <Status err={err} />
        {incoming && info && info !== "erro" && !info.janela.aberta && <p className="mk-hint mk-fora">{foraDaJanelaTexto(info)}</p>}
        {askPct != null && <button type="button" className="cta" aria-disabled={busy || undefined} onClick={() => { setPct(askPct); send(askPct); }}>{busy ? "Enviando…" : `Aceitar ${askPct}% do salário`}</button>}
        <button type="button" className={askPct != null ? "state-btn" : "cta"} aria-disabled={busy || blocked || undefined} onClick={() => { if (!blocked) send(); }}>{busy ? "Enviando…" : "Propor empréstimo"}</button>
        <button type="button" className="link-back" disabled={busy} onClick={() => goBackTo(back)}>Cancelar</button>
      </div>
    </div>
  );
}

// ---------- Histórico (CAP05-T07) ----------
export function History({ career }: { career: Career }) {
  const [tab, setTab] = useState<HistoryTab>("compras");
  const h = buildHistory(career, tab);
  if (!h.total) return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Histórico de transferências</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="wk-note pr-pad">Ainda não há compras, vendas ou empréstimos.</p>
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button></div>
    </div>
  );
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Histórico de transferências</h1>
      <span className="tb-bar" aria-hidden="true" />
      <div className="pr-tabs mk-tabs3" role="tablist" aria-label="Histórico">
        {([["compras", "Compras"], ["vendas", "Vendas"], ["emprestimos", "Empréstimos"]] as const).map(([t, l]) =>
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`pr-tab${tab === t ? " is-on" : ""}`} onClick={() => setTab(t)}>{l}</button>)}
      </div>
      <section className="wk-sec" role="tabpanel">
        {h.items.length ? <dl className="wk-list">{h.items.map((e, i) => <div key={i} className="wk-item mk-log"><dt>{e.round}</dt><dd>{e.text}</dd></div>)}</dl>
          : <p className="wk-note">Nada nesta aba ainda.</p>}
      </section>
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button></div>
    </div>
  );
}

// ---------- Proposta pendente por um jogador seu (CAP05-T05) ----------
export function PendingOffer({ career, onChanged }: { career: Career; onChanged: () => Promise<void> | void }) {
  const o = career.pendingOffer || null;
  const p = o ? (career.squad || []).find((x) => String(x.id) === String(o.playerId)) || null : null;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { if (!o && !done) navigate(M, { replace: true }); }, [o, done]);
  if (done) return (
    <div className="wk pr tl">
      <Head ctx="Proposta" back={M} />
      <h1 className="screen-title">{done.startsWith("Venda") ? "Venda concluída." : "Proposta recusada."}</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">{done}</p>
      <div className="cal-foot"><button type="button" className="cta" onClick={() => navigate(M, { replace: true })}>Voltar ao mercado</button></div>
    </div>
  );
  if (!o) return null;
  const diff = p?.value != null ? o.fee - p.value : null;
  const answer = async (d: "aceitar" | "recusar") => {
    setBusy(true); setErr(null);
    const r = await MarketGateway.answerPending(d);
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    await onChanged();
    setDone(d === "aceitar" ? `Venda: ${shortName(o.playerName)} foi para o ${o.clubName} por ${moneyShort(o.fee)}.` : `A proposta do ${o.clubName} por ${shortName(o.playerName)} foi recusada.`);
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Proposta" back={M} />
      <h1 className="screen-title">Oferta recebida</h1>
      <span className="tb-bar" aria-hidden="true" />
      <section className="wk-sec">
        <PlayerRow name={shortName(o.playerName)} position={p ? POSITION[p.group] : ""} to={p ? `${BASE}/elenco/jogador?id=${encodeURIComponent(p.id)}` : undefined} />
        {p?.age != null && <Rows rows={[{ label: "Idade", value: `${p.age} anos` }]} />}
      </section>
      <section className="wk-sec" aria-labelledby="po-c"><h2 className="kicker-caps" id="po-c">Clube interessado</h2><Rows rows={[{ label: o.clubName, value: "" }]} /></section>
      <section className="wk-sec" aria-labelledby="po-v"><h2 className="kicker-caps" id="po-v">Valor oferecido</h2>
        <p className="mk-big">{moneyShort(o.fee)}</p>
        <Rows rows={[{ label: "Parcelamento", value: "À vista" },
          ...(p?.value != null ? [{ label: "Valor de mercado", value: moneyShort(p.value) }] : []),
          ...(diff != null ? [{ label: "Diferença para o mercado", value: diff === 0 ? "R$ 0" : `${diff > 0 ? "+" : "−"}${moneyShort(Math.abs(diff))}`, tone: diff > 0 ? "pos" as const : diff < 0 ? "neg" as const : undefined }] : [])]} />
      </section>
      <div className="cal-foot">
        <Status err={err} />
        <button type="button" className="cta" aria-disabled={busy || undefined} onClick={() => { if (!busy) answer("aceitar"); }}>Aceitar</button>
        <button type="button" className="link-back" disabled={busy} onClick={() => answer("recusar")}>Recusar</button>
      </div>
    </div>
  );
}

// ---------- Meus jogadores para empréstimo (EMPRESTIMO-DISPONIVEL, 15/11) ----------
// Seus jogadores marcados como disponíveis e as propostas que eles recebem na
// janela (clubes em que seriam titulares ou rotação). Aceitar empresta para a
// temporada inteira e cobra a taxa; recusar descarta a proposta.
export function LoanListings({ career, onChanged }: { career: Career; onChanged: () => Promise<void> | void }) {
  const listed = (career.squad || []).filter((p) => p.loanListed);
  const offers = career.loanOffersIn || [];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [op] = useState(newOpId);
  const run = async (fn: () => Promise<{ ok: boolean; motivo?: string; mensagem?: string }>, ok: string) => {
    if (busy) return;
    setBusy(true); setErr(null); setMsg(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setMsg(ok); await onChanged();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Empréstimos</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">Quem sai emprestado e quem chegou emprestado.</p>
      <h2 className="kicker-caps mk-io">Saída · disponíveis para empréstimo</h2>
      {listed.length ? listed.map((p) => {
        const mine = offers.filter((o) => String(o.playerId) === String(p.id));
        return (
          <section key={p.id} className="wk-sec" aria-label={shortName(p.name)}>
            <PlayerRow name={shortName(p.name)} position={POSITION[p.group]} to={`${BASE}/elenco/ficha?id=${encodeURIComponent(p.id)}`} />
            {mine.length ? mine.map((o) => (
              <div key={o.id} className="mk-loan-offer">
                <Rows rows={[{ label: "Clube", value: o.clubName }, { label: "Papel lá", value: o.papel === "titular" ? "Titular" : "Rotação" }, { label: "Duração", value: "Temporada inteira" }, { label: "Taxa que você recebe", value: moneyShort(o.fee), tone: "pos" }]} />
                <button type="button" className="row pr-row" disabled={busy} onClick={() => run(() => MarketGateway.acceptLoanOffer(o.id, `${op}_${o.id}`), `${shortName(p.name)} vai emprestado para o ${o.clubName}. Você recebe ${moneyShort(o.fee)}.`)}><span className="row-body"><span className="row-title">Aceitar proposta</span></span><IconChevron className="row-chevron" /></button>
                <button type="button" className="row pr-row" disabled={busy} onClick={() => run(() => MarketGateway.rejectLoanOffer(o.id), `Proposta do ${o.clubName} recusada.`)}><span className="row-body"><span className="row-title">Recusar</span></span><IconChevron className="row-chevron" /></button>
              </div>
            )) : <p className="wk-note">Nenhuma proposta ainda. Elas chegam durante a janela de transferências.</p>}
            <button type="button" className="row pr-row" disabled={busy} onClick={() => run(() => MarketGateway.loanAvailable(p.id, false), `${shortName(p.name)} não está mais disponível para empréstimo.`)}><span className="row-body"><span className="row-title">Tirar da lista de empréstimo</span></span><IconChevron className="row-chevron" /></button>
          </section>
        );
      }) : <p className="wk-note pr-pad">Nenhum jogador seu está disponível para empréstimo. Para marcar, abra a ficha do jogador, toque em "A temporada em números" e ligue "Disponível para empréstimo".</p>}
      {(() => {
        // TL-078: a entrada separada da saída.
        const inbound = (career.squad || []).filter((p) => p.origin === "loan");
        return (<>
          <h2 className="kicker-caps mk-io">Entrada · chegaram emprestados</h2>
          {inbound.length ? <section className="wk-sec" aria-label="Chegaram emprestados">
            {inbound.map((p) => <PlayerRow key={p.id} name={shortName(p.name)} position={`${POSITION[p.group]}${p.loanWagePct != null ? ` · você paga ${p.loanWagePct}% do salário` : ""}`} to={`${BASE}/elenco/ficha?id=${encodeURIComponent(p.id)}`} />)}
          </section> : <p className="wk-note pr-pad">Nenhum jogador emprestado ao seu clube.</p>}
        </>);
      })()}
      <div className="cal-foot">
        <Status msg={msg} err={err} />
        <button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button>
      </div>
    </div>
  );
}

// ---------- Agentes livres (PARIDADE-CPU · E3) ----------
// Jogadores dispensados pela CPU ou sem renovação: você contrata sem taxa de
// transferência, só com o salário que ele pede, por 2 temporadas.
export function FreeAgents({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const [info, reload] = useInfo();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const sign = async (a: FreeAgent) => {
    if (busy) return;
    setBusy(true); setErr(null); setMsg(null);
    const r = await MarketGateway.signFreeAgent(a.id);
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setMsg(`${shortName(a.nome)} contratado, com salário de ${moneyShort(a.salario)}.`);
    await onChanged(); reload();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={M} />
      <h1 className="screen-title">Agentes livres</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">Sem taxa de transferência: só o salário, por 2 temporadas.</p>
      <Loading data={info}>{() => {
        const list = ((info as MarketInfo).agentesLivres || []);
        return list.length ? (
          <section className="wk-sec" aria-label="Jogadores livres"><ul className="mk-list mk-fa">
            {list.map((a) => (
              <li key={a.id}>
                <PlayerRow name={shortName(a.nome)} position={`${POSITION[a.grupo]} · overall ${a.overall}${a.idade != null ? ` · ${a.idade} anos` : ""}${a.lesionado ? " · lesionado" : ""}`} />
                <dl className="wk-list"><div className="wk-item"><dt>Último clube</dt><dd>{a.ultimoClube || "—"}</dd></div><div className="wk-item mk-salary"><dt>Salário pedido</dt><dd>{moneyShort(a.salario)}/mês</dd></div></dl>
                <button type="button" className="row pr-row" disabled={busy} onClick={() => sign(a)}><span className="row-body"><span className="row-title">Contratar sem taxa</span></span><IconChevron className="row-chevron" /></button>
              </li>
            ))}
          </ul></section>
        ) : <p className="wk-note pr-pad">Nenhum jogador livre agora. Eles aparecem quando os clubes dispensam alguém ou não renovam um contrato.</p>;
      }}</Loading>
      <div className="cal-foot">
        <Status msg={msg} err={err} />
        <button type="button" className="link-back" onClick={() => goBackTo(M)}>Voltar ao mercado</button>
      </div>
    </div>
  );
}

// ---------- Clubes de outros países (MUNDO-001, M10c-3, MUN-15) ----------
// /carreira/mercado/mundo (?pais=&liga=): os clubes do mundo por país e liga;
// abrir um clube traz o elenco dele ao save (os jogadores entram no mercado,
// com as regras de sempre) e mostra o elenco.
export function WorldMarketScreen({ pais, liga, onChanged }: { pais: string | null; liga: string | null; onChanged: () => Promise<void> }) {
  const [q, setQ] = useState("");
  const [st, setSt] = useState<{ kind: "loading" } | { kind: "ok"; v: WorldMarket | null } | { kind: "error" }>({ kind: "loading" });
  const [opening, setOpening] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setSt({ kind: "loading" });
    MarketGateway.worldClubs({ pais: pais || undefined, liga: liga || undefined }).then((v) => { if (alive) setSt({ kind: "ok", v }); }, () => { if (alive) setSt({ kind: "error" }); });
    return () => { alive = false; };
  }, [pais, liga]);
  const back = M;
  if (st.kind === "loading") return <div className="state" role="status" aria-live="polite"><div className="state-line" />Carregando os clubes…</div>;
  if (st.kind === "error" || !st.v) return <div className="state" role="alert">{st.kind === "error" ? "Não foi possível carregar os clubes." : "O mundo não está ligado neste save."}<button className="state-btn" onClick={() => navigate(M, { replace: true })}>Voltar ao mercado</button></div>;
  const v = st.v;
  const pc = v.paises.find((x) => x.codigo === pais) || null;
  const go = (p: string | null, l: string | null) => navigate(`${M}/mundo${p ? `?pais=${encodeURIComponent(p)}${l ? `&liga=${encodeURIComponent(l)}` : ""}` : ""}`, { replace: true });
  const lista = v.clubes.filter((c) => !q.trim() || c.nome.toLowerCase().includes(q.trim().toLowerCase()));
  const abrir = async (id: string) => {
    if (opening) return;
    setOpening(id); setErr(null);
    const r = await MarketGateway.openWorldClub(id);
    if (!r.ok) { setOpening(null); setErr(r.motivo === "fora-do-mundo" ? "Esse clube não está no mundo deste save." : errText(r)); return; }
    await onChanged();
    navigate(`${BASE}/clube-elenco?id=${encodeURIComponent(id)}`);
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mercado" back={back} />
      <h1 className="screen-title">Mercado mundial</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">Abra um clube para ver o elenco e negociar.</p>
      <div className="mk-world-chips" role="radiogroup" aria-label="País">
        <button type="button" role="radio" aria-checked={!pc} className={`ac-chip${!pc ? " is-on" : ""}`} onClick={() => go(null, null)}>Todos</button>
        {v.paises.map((p) => <button key={p.codigo} type="button" role="radio" aria-checked={pc?.codigo === p.codigo} className={`ac-chip${pc?.codigo === p.codigo ? " is-on" : ""}`} onClick={() => go(p.codigo, null)}>{p.nome}</button>)}
      </div>
      {pc && (
        <div className="mk-world-chips" role="radiogroup" aria-label="Liga">
          <button type="button" role="radio" aria-checked={!liga} className={`ac-chip${!liga ? " is-on" : ""}`} onClick={() => go(pc.codigo, null)}>Todas</button>
          {pc.ligas.map((l) => <button key={l.id} type="button" role="radio" aria-checked={liga === l.id} className={`ac-chip${liga === l.id ? " is-on" : ""}`} onClick={() => go(pc.codigo, l.id)}>{l.nome}</button>)}
        </div>
      )}
      <div className="sq-tools mk-tools">
        <label className="sr-only" htmlFor="mkw-q">Buscar clube</label>
        <input id="mkw-q" className="pr-input sq-search" type="search" placeholder="Buscar clube" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err && <p className="inline-error" role="alert">{err}</p>}
      <section className="sq-sec" aria-label="Clubes">
        <p className="sq-count">{lista.length ? `${lista.length} clube${lista.length === 1 ? "" : "s"}.` : "Nenhum clube encontrado."}</p>
        <ul className="mk-list">
          {lista.slice(0, 120).map((c) => (
            <li key={c.id}>
              <button type="button" className="row sp-player mk-world-row" disabled={!!opening} onClick={() => abrir(c.id)}>
                <Crest team={{ id: c.id, name: c.nome, short: c.sigla || undefined, logo: c.escudo || undefined }} size={36} />
                <span className="row-body"><span className="row-title">{c.nome}</span><span className="row-sub">{c.ligaNome}{c.noSave ? " · elenco no save" : ""}{opening === c.id ? " · carregando o elenco…" : ""}</span></span>
                <IconChevron className="row-chevron" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
