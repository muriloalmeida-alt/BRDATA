// ONBOARDING-001 (07/12/2026): a nova carreira em 5 etapas, uma por tela.
// Pacote docs/carreira-v2/onboarding-mundo/ (prancha e especificação);
// regras O1–O13 em docs/HANDOFF_CLAUDE.md. Componentes da criação de antes
// (ac-opt, ac-club, ac-chip, lg-field, cta) e o interruptor de Mais (mo-toggle).
// - /nova            1. Países (seleção múltipla, por região)
// - /nova/ligas      2. Ligas (por país; a 1ª divisão vem marcada)
// - /nova/competicoes 3. Competições (copas com critério; ligadas por padrão)
// - /nova/clube      4. Clube e treinador (filtros de país e divisão; prévia)
// - /nova/revisao    5. Revisão (cada seção leva à edição; Iniciar carreira)
// O rascunho fica guardado na sessão do navegador ao voltar e ao avançar.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AccessGateway, type ClubOption } from "../adapters/access.ts";
import { SessionGateway } from "../adapters/gateways.ts";
import { moneyShort } from "../domain/home.ts";
import {
  EMPTY_DRAFT, STEPS, byRegion, cleanDraft, configOf, countLabel, countryOf, countrySummary, cupApplies, cupOn, firstOpenStep, leagueOf,
  orderedLeagues, selectionSummary, stepProblem, toggleCountry, toggleLeague, type Draft, type NewCup, type NewOptions,
} from "../domain/newcareer.ts";
import type { Team } from "../domain/types.ts";
import { Crest, Wordmark } from "../ui/components.tsx";
import { IconBack, IconCheck, IconChevron, IconClose } from "../ui/icons.tsx";
import { Link, navigate } from "../ui/router.tsx";
import { NEW, Splash } from "./Access.tsx";
import "./access.css";
import "./games.css"; // mo-toggle

// (NEW: o mesmo de Access.tsx)
const KEY = "tl-nova-carreira";
const stepUrl = (n: number) => `${NEW}${STEPS[n - 1].path}`;

// ---------- rascunho e catálogo ----------
let OPTIONS: NewOptions | null = null;
let DRAFT: Draft | null = null;
function readStored(): unknown { try { const s = sessionStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
function store(d: Draft | null) { try { if (d) sessionStorage.setItem(KEY, JSON.stringify(d)); else sessionStorage.removeItem(KEY); } catch { /* sem armazenamento: fica só em memória */ } }
export function clearNewCareerDraft() { DRAFT = null; store(null); }

// O motor tem uma competição carregada por vez: lista de clubes, prévia,
// contagem e criação vão em fila.
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn, fn);
  chain = p.catch(() => undefined);
  return p;
}

function useNewCareer(coachName: string) {
  const [op, setOp] = useState<NewOptions | null>(OPTIONS);
  const [failed, setFailed] = useState(false);
  const [n, setN] = useState(0);
  const [draft, setDraftState] = useState<Draft>(() => DRAFT || EMPTY_DRAFT);
  useEffect(() => {
    if (OPTIONS) return;
    let live = true;
    setFailed(false);
    serial(() => AccessGateway.options()).then((o) => {
      if (!live) return;
      OPTIONS = o;
      const d = DRAFT || cleanDraft(o, readStored());
      DRAFT = { ...d, nome: d.nome || coachName };
      setDraftState(DRAFT);
      setOp(o);
    }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (op && DRAFT && !DRAFT.nome && coachName) { DRAFT = { ...DRAFT, nome: coachName }; setDraftState(DRAFT); } }, [op, coachName]);
  const setDraft = (d: Draft) => { DRAFT = d; store(d); setDraftState(d); };
  return { op, draft, setDraft, failed, retry: () => setN((x) => x + 1) };
}

// ---------- layout comum ----------
function Shell({ step, title, sub, children, foot, notice }: { step: number; title: string; sub?: ReactNode; children: ReactNode; foot: ReactNode; notice?: string | null }) {
  return (
    <div className="ac nc">
      <header className="ac-head">
        {step > 1
          ? <button type="button" className="back-btn back-btn--bare" onClick={() => navigate(stepUrl(step - 1))} aria-label="Voltar"><IconBack /></button>
          : <span />}
        <Wordmark />
        <span className="nc-step" aria-hidden="true">{step} de {STEPS.length}</span>
      </header>
      <div className="nc-progress" role="progressbar" aria-label={`Etapa ${step} de ${STEPS.length}: ${STEPS[step - 1].title}`} aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step}>
        {STEPS.map((s) => <span key={s.n} className={s.n <= step ? "is-on" : undefined} />)}
      </div>
      <p className="ac-kicker">{STEPS[step - 1].title}</p>
      <h1 className="ac-title ac-title--caps nc-title">{title}</h1>
      {sub && <p className="ac-sub">{sub}</p>}
      {notice && <p className="nc-notice" role="status">{notice}</p>}
      {children}
      <div className="ac-foot ac-foot--sticky">{foot}</div>
    </div>
  );
}
function Next({ problem, label, onGo }: { problem: string | null; label: string; onGo: () => void }) {
  return (
    <button type="button" className="cta" aria-disabled={!!problem || undefined} onClick={() => { if (!problem) onGo(); }}>
      {problem || <>{label}<IconChevron className="cta-arrow" /></>}
    </button>
  );
}
function Check({ on, label, sub, onClick, children }: { on: boolean; label: string; sub?: string | null; onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} className={`ac-opt nc-opt${on ? " is-on" : ""}`} onClick={onClick}>
      {children}
      <span className="ac-opt-body"><b>{label}</b>{sub && <span>{sub}</span>}</span>
      <span className="ac-radio nc-box" aria-hidden="true">{on && <IconCheck />}</span>
    </button>
  );
}
function Failed({ retry }: { retry: () => void }) {
  return <div className="state" role="alert">Não foi possível carregar os países e as ligas.<button className="state-btn" onClick={retry}>Tentar novamente</button></div>;
}
// Aviso quando uma remoção desfaz a escolha do clube.
function lostClub(before: Draft, after: Draft): string | null {
  return before.clube && !after.clube ? `${before.clube.nome} era dessa liga: escolha o clube de novo na etapa 4.` : null;
}

// ---------- entrada ----------
export function NewCareer({ path, coachName, onCreated }: { path: string; coachName: string; onCreated: () => Promise<void> }) {
  const s = useNewCareer(coachName);
  const step = STEPS.find((x) => `${NEW}${x.path}` === path)?.n || 0;
  useEffect(() => {
    if (!step) navigate(NEW, { replace: true });
  }, [step]);
  if (s.failed) return <Failed retry={s.retry} />;
  if (!s.op) return <Splash />;
  if (!step) return null;
  // Não abre uma etapa adiante sem as anteriores (link direto, recarregar).
  const open = firstOpenStep(s.op, s.draft, step);
  if (open < step) { queueMicrotask(() => navigate(stepUrl(open), { replace: true })); return null; }
  const props = { op: s.op, draft: s.draft, setDraft: s.setDraft };
  if (step === 1) return <Countries {...props} />;
  if (step === 2) return <Leagues {...props} />;
  if (step === 3) return <Cups {...props} />;
  if (step === 4) return <Club {...props} />;
  return <Review {...props} coachName={coachName} onCreated={onCreated} />;
}
type StepProps = { op: NewOptions; draft: Draft; setDraft: (d: Draft) => void };

// ---------- 1. Países ----------
function Countries({ op, draft, setDraft }: StepProps) {
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <Shell step={1} title="Monte o seu mundo." sub="Escolha os países cujas ligas ficam no Mercado. O resto do mundo segue jogando."
      notice={notice}
      foot={<>
        <p className="nc-summary" aria-live="polite">{draft.paises.length ? selectionSummary(op, draft) : "Nenhum país escolhido."}</p>
        <Next problem={stepProblem(op, draft, 1)} label="Continuar" onGo={() => navigate(stepUrl(2))} />
      </>}>
      {byRegion(op).map((g) => (
        <section key={g.regiao} className="nc-group" aria-labelledby={`nc-r-${g.regiao}`}>
          <h2 className="nc-group-title" id={`nc-r-${g.regiao}`}>{g.nome}</h2>
          <div className="ac-list nc-list">
            {g.paises.map((p) => (
              <Check key={p.codigo} on={draft.paises.includes(p.codigo)} label={p.nome} sub={countrySummary(p)}
                onClick={() => { const d = toggleCountry(op, draft, p.codigo); setNotice(lostClub(draft, d)); setDraft(d); }} />
            ))}
          </div>
        </section>
      ))}
    </Shell>
  );
}

// ---------- 2. Ligas ----------
function Leagues({ op, draft, setDraft }: StepProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const paises = op.paises.filter((p) => draft.paises.includes(p.codigo));
  return (
    <Shell step={2} title="Quais divisões?" sub="Todos os atletas das divisões escolhidas estarão na busca do Mercado."
      notice={notice}
      foot={<>
        <p className="nc-summary" aria-live="polite">{selectionSummary(op, draft)}</p>
        <Next problem={stepProblem(op, draft, 2)} label="Continuar" onGo={() => navigate(stepUrl(3))} />
      </>}>
      {paises.map((p) => (
        <section key={p.codigo} className="nc-group" aria-labelledby={`nc-p-${p.codigo}`}>
          <h2 className="nc-group-title" id={`nc-p-${p.codigo}`}>{p.nome}</h2>
          <div className="ac-list nc-list">
            {p.ligas.map((l) => (
              <Check key={l.id} on={draft.ligas.includes(l.id)} label={l.nome} sub={`${l.divisao}ª divisão · ${l.clubes} clubes`}
                onClick={() => { const d = toggleLeague(draft, l.id); setNotice(lostClub(draft, d)); setDraft(d); }} />
            ))}
          </div>
          {!p.ligas.some((l) => draft.ligas.includes(l.id)) && <p className="inline-error nc-err">Escolha ao menos uma divisão de {p.nome}.</p>}
        </section>
      ))}
    </Shell>
  );
}

// ---------- 3. Competições ----------
function cupNote(op: NewOptions, draft: Draft, c: NewCup): string {
  const applies = cupApplies(op, draft, c);
  if (applies === false) return "Não se aplica ao seu clube.";
  const quem = c.so === "BR" ? "clube do Brasil" : c.so === "europa" ? "clube da Europa" : "clube da América do Sul";
  return `${c.criterio}. Com ${quem}.`;
}
function Cups({ op, draft, setDraft }: StepProps) {
  return (
    <Shell step={3} title="Quais copas?" sub="Ligada, o seu clube disputa quando se classificar. Desligada, ele fica fora e a vaga passa ao próximo. As copas acontecem com ou sem as ligas no Mercado."
      foot={<Next problem={null} label="Continuar" onGo={() => navigate(stepUrl(4))} />}>
      <div className="ac-list nc-list">
        {op.copas.map((c) => {
          const on = cupOn(draft, c.id);
          return (
            <button key={c.id} type="button" role="switch" aria-checked={on} className={`mo-toggle nc-cup${cupApplies(op, draft, c) === false ? " is-na" : ""}`}
              onClick={() => setDraft({ ...draft, copas: { ...draft.copas, [c.id]: !on } })}>
              <span className="nc-cup-body"><b>{c.nome}</b><span>{cupNote(op, draft, c)}</span></span>
              <span className="mo-switch" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

// ---------- 4. Clube e treinador ----------
const asTeam = (c: { id: string; nome: string; sigla: string | null; escudo: string | null }): Team => ({ id: c.id, name: c.nome, short: c.sigla || undefined, logo: c.escudo || undefined });
type Preview = { elenco: number; orcamento: number | null; objetivo: string | null };
function Club({ op, draft, setDraft }: StepProps) {
  const ligas = orderedLeagues(op, draft);
  const paises = op.paises.filter((p) => draft.paises.includes(p.codigo));
  const [liga, setLiga] = useState(() => (draft.clube && ligas.includes(draft.clube.liga) ? draft.clube.liga : ligas[0]));
  const pais = countryOf(op, liga);
  // A lista guarda a liga dela: ao trocar de divisão, a anterior não aparece.
  const [loaded, setLoaded] = useState<{ liga: string; v: ClubOption[] | "erro" } | null>(null);
  const clubs = loaded && loaded.liga === liga ? loaded.v : null;
  const [n, setN] = useState(0);
  const [pv, setPv] = useState<Preview | null | "erro">(null);
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    serial(() => AccessGateway.chooseCompetition(liga)).then((r) => { if (live) setLoaded({ liga, v: r.ok ? r.clubes : "erro" }); }, () => { if (live) setLoaded({ liga, v: "erro" }); });
    return () => { live = false; };
  }, [liga, n]);
  const clubId = draft.clube && draft.clube.liga === liga ? draft.clube.id : null;
  useEffect(() => {
    if (!clubId || !Array.isArray(clubs)) { setPv(null); return; }
    let live = true;
    setPv(null);
    serial(async () => { await AccessGateway.chooseCompetition(liga); return AccessGateway.clubPreview(clubId); })
      .then((r) => { if (live) setPv(r.ok ? { elenco: r.elenco, orcamento: r.orcamento, objetivo: r.objetivo } : "erro"); }, () => { if (live) setPv("erro"); });
    return () => { live = false; };
  }, [clubId, clubs]); // eslint-disable-line react-hooks/exhaustive-deps
  const problem = stepProblem(op, draft, 4);
  const pick = (c: ClubOption) => setDraft({ ...draft, clube: { id: c.id, liga, nome: c.nome, sigla: c.sigla, escudo: c.escudo } });
  const submit = (e: FormEvent) => { e.preventDefault(); setTouched(true); if (problem) { if (draft.clube) input.current?.focus(); return; } navigate(stepUrl(5)); };
  return (
    <Shell step={4} title="Qual será o seu clube?" sub="Os clubes das divisões que você escolheu."
      foot={<button type="submit" form="nc-club" className="cta" aria-disabled={!!problem || undefined}>{problem && (!draft.clube || touched) ? problem : <>Revisar<IconChevron className="cta-arrow" /></>}</button>}>
      <form id="nc-club" className="ac-form nc-name" onSubmit={submit} noValidate>
        <label className="lg-field"><span>Nome do treinador</span>
          <span className="ac-input">
            <input ref={input} type="text" autoComplete="name" maxLength={60} value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} />
            {draft.nome && <button type="button" className="ac-clear" aria-label="Limpar nome" onClick={() => { setDraft({ ...draft, nome: "" }); input.current?.focus(); }}><IconClose /></button>}
          </span>
        </label>
      </form>
      {paises.length > 1 && (
        <div className="ac-countries" role="radiogroup" aria-label="País">
          {paises.map((p) => {
            const on = pais?.codigo === p.codigo;
            return <button key={p.codigo} type="button" role="radio" aria-checked={on} className={`ac-chip${on ? " is-on" : ""}`}
              onClick={() => { if (!on) setLiga(ligas.find((l) => countryOf(op, l)?.codigo === p.codigo) || liga); }}>{p.nome}</button>;
          })}
        </div>
      )}
      {pais && pais.ligas.filter((l) => ligas.includes(l.id)).length > 1 && (
        <div className="ac-countries nc-divs" role="radiogroup" aria-label="Divisão">
          {pais.ligas.filter((l) => ligas.includes(l.id)).map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={l.id === liga} className={`ac-chip${l.id === liga ? " is-on" : ""}`} onClick={() => setLiga(l.id)}>{l.nome}</button>
          ))}
        </div>
      )}
      {clubs === null && <div className="state" role="status" aria-live="polite"><div className="state-line" />Carregando os clubes…</div>}
      {clubs === "erro" && <div className="state" role="alert">Não foi possível carregar os clubes de {leagueOf(op, liga)?.nome}.<button className="state-btn" onClick={() => { setLoaded(null); setN((x) => x + 1); }}>Tentar novamente</button></div>}
      {Array.isArray(clubs) && (
        <div className="ac-list" role="radiogroup" aria-label={`Clubes: ${leagueOf(op, liga)?.nome || ""}`}>
          {clubs.map((c) => {
            const on = c.id === clubId;
            return (
              <div key={c.id}>
                <button type="button" role="radio" aria-checked={on} className={`ac-club${on ? " is-on" : ""}`} onClick={() => pick(c)}>
                  <Crest team={asTeam(c)} size={44} />
                  <span className="ac-opt-body"><b>{c.nome}</b>{c.cidade && <span>{c.cidade}</span>}</span>
                  <span className="ac-ring" aria-hidden="true" />
                </button>
                {on && (
                  <dl className="nc-preview" aria-live="polite">
                    {pv === null && <div><dt>Prévia</dt><dd>Carregando…</dd></div>}
                    {pv === "erro" && <div><dt>Prévia</dt><dd>Indisponível agora</dd></div>}
                    {pv && pv !== "erro" && (<>
                      <div><dt>Elenco</dt><dd>{pv.elenco} atletas</dd></div>
                      <div><dt>Orçamento</dt><dd>{pv.orcamento != null ? moneyShort(pv.orcamento) : "—"}</dd></div>
                      <div><dt>Objetivo</dt><dd>{pv.objetivo || "A diretoria define ao começar"}</dd></div>
                    </>)}
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

// ---------- 5. Revisão ----------
function ReviewSec({ title, to, children }: { title: string; to: string; children: ReactNode }) {
  return (
    <section className="ac-sec nc-rev" aria-label={title}>
      <div className="nc-rev-head"><h2 className="ac-kicker">{title}</h2><Link className="nc-edit" to={to} aria-label={`Editar ${title.toLowerCase()}`}>Editar</Link></div>
      {children}
    </section>
  );
}
function Review({ op, draft, coachName, onCreated }: StepProps & { coachName: string; onCreated: () => Promise<void> }) {
  const clube = draft.clube!;
  const config = configOf(op, draft);
  const [count, setCount] = useState<number | null | "erro">(null);
  const [n, setN] = useState(0);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const cfgKey = JSON.stringify([config, clube.id]);
  useEffect(() => {
    let live = true;
    setCount(null);
    serial(() => AccessGateway.marketCount(config, clube.id, clube.liga)).then((r) => { if (live) setCount(r.ok ? r.atletas : "erro"); }, () => { if (live) setCount("erro"); });
    return () => { live = false; };
  }, [cfgKey, n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (creating) return <Splash label="Criando sua carreira…" />;
  const start = async () => {
    if (busy.current) return;
    busy.current = true; setError(null);
    try {
      const nome = draft.nome.trim();
      if (nome !== coachName) await SessionGateway.updateName(nome);
      setCreating(true);
      const r = await serial(async () => {
        const loaded = await AccessGateway.chooseCompetition(clube.liga);
        if (!loaded.ok) return loaded;
        return AccessGateway.createCareer(clube.id, config);
      });
      if (!r.ok) throw new Error(r.motivo || "falha");
      clearNewCareerDraft();
      await onCreated();
      navigate(`${NEW}/pronto`, { replace: true });
    } catch {
      setCreating(false);
      setError("Não foi possível iniciar a carreira. Suas escolhas continuam aqui; verifique a conexão e tente de novo.");
    } finally {
      busy.current = false;
    }
  };
  const liga = leagueOf(op, clube.liga);
  const pais = countryOf(op, clube.liga);
  const ligas = orderedLeagues(op, draft).map((id) => leagueOf(op, id)!).filter(Boolean);
  const copasOn = op.copas.filter((c) => cupOn(draft, c.id) && cupApplies(op, draft, c) !== false);
  const copasOff = op.copas.filter((c) => !cupOn(draft, c.id) && cupApplies(op, draft, c) !== false);
  return (
    <Shell step={5} title="Tudo pronto?" sub="Confira antes de começar."
      foot={<>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <button type="button" className="cta" onClick={start}>Iniciar carreira<IconChevron className="cta-arrow" /></button>
      </>}>
      <ReviewSec title="Clube" to={stepUrl(4)}>
        <div className="ac-clubline nc-clubline">
          <Crest team={asTeam(clube)} size={56} />
          <span><b>{clube.nome}</b><span>{liga?.nome}{pais ? ` · ${pais.nome}` : ""}</span></span>
        </div>
        <p className="nc-rev-text">Treinador: {draft.nome.trim()}</p>
      </ReviewSec>
      <ReviewSec title="Países" to={stepUrl(1)}>
        <p className="nc-rev-text">{op.paises.filter((p) => draft.paises.includes(p.codigo)).map((p) => p.nome).join(", ")}</p>
      </ReviewSec>
      <ReviewSec title="Divisões" to={stepUrl(2)}>
        <ul className="nc-rev-list">{ligas.map((l) => <li key={l.id}>{l.nome} <span>· {countryOf(op, l.id)?.nome}</span></li>)}</ul>
      </ReviewSec>
      <ReviewSec title="Competições" to={stepUrl(3)}>
        <p className="nc-rev-text">{copasOn.length ? copasOn.map((c) => c.nome).join(", ") : "Nenhuma copa"}</p>
        {copasOff.length > 0 && <p className="nc-rev-sub">Fora: {copasOff.map((c) => c.nome).join(", ")}</p>}
      </ReviewSec>
      <section className="ac-sec nc-rev" aria-label="Atletas no Mercado">
        <h2 className="ac-kicker">Atletas no Mercado</h2>
        {count === null && <p className="nc-rev-text" role="status">Contando…</p>}
        {count === "erro" && <p className="nc-rev-text">Não foi possível contar agora.<button type="button" className="state-btn nc-retry" onClick={() => setN((x) => x + 1)}>Tentar novamente</button></p>}
        {typeof count === "number" && <p className="nc-rev-count"><b>{countLabel(count)}</b> atletas únicos na busca, sem o seu elenco.</p>}
      </section>
    </Shell>
  );
}
