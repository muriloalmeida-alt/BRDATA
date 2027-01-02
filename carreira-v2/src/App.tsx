import { continentalSummary, worldSummary } from "./domain/continental.ts";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CareerGateway, ClubCatalogGateway, HttpError, SessionGateway, type SessionUser } from "./adapters/gateways.ts";
import { consumeInvite } from "./adapters/invite.ts";
import { buildHome } from "./domain/home.ts";
import { buildLineup, buildSubstitute, currentLineup, shortName, type LineupChange, type Recomposicao, type SwapTarget } from "./domain/lineup.ts";
// FASE1-ESC: resultado de gravar a escalação (ver save).
export type SaveOutcome = string | null | { recompose: Recomposicao };
import type { Career, Player, Team } from "./domain/types.ts";
import { NewsHome, PreferencesScreen } from "./screens/NewsHome.tsx";
import { postureAxes, postureOf } from "./domain/posture.ts";
import { DecisionScreen } from "./screens/Decision.tsx";
import { Lineup } from "./screens/Lineup.tsx";
import { Substitute } from "./screens/Substitute.tsx";
import { PreMatch } from "./screens/PreMatch.tsx";
import { buildPreMatch } from "./domain/prematch.ts";
import { Table } from "./screens/Table.tsx";
import { buildCup, buildTable } from "./domain/table.ts";
import { Calendar } from "./screens/Calendar.tsx";
import { buildCalendar } from "./domain/calendar.ts";
import { Squad } from "./screens/Squad.tsx";
import { Profile } from "./screens/Profile.tsx";
import { buildProfile, buildSquad } from "./domain/squad.ts";
import { buildFicha } from "./domain/squadplus.ts";
import { Board } from "./screens/Board.tsx";
import { buildBoard } from "./domain/board.ts";
import { Finance } from "./screens/Finance.tsx";
import { BankScreen } from "./screens/Bank.tsx";
import { buildFinance } from "./domain/finance.ts";
import { Match } from "./screens/Match.tsx";
import { BASE, goBackTo, navigate, useLocation, useScreenFocus } from "./ui/router.tsx";
import { engine } from "./adapters/engine.ts";
import { FirstEntryScreen, LoginScreen, NEW, Splash } from "./screens/Access.tsx";
import { NewCareer } from "./screens/NewCareer.tsx";
import { DailyReward } from "./screens/DailyReward.tsx";
import { ClubHub, GamesHub, MoreMenu } from "./screens/Hubs.tsx";
import { LoginSheet } from "./ui/session.tsx";
import { Sheet } from "./ui/dialog.tsx";
import { online } from "./ui/online.ts";
import { pedirArmazenamentoPersistente, travarAba } from "./adapters/local.ts";
import { rewardPending } from "./domain/reward.ts";
import { autoOpen, wizardPending, wizardStepOf } from "./domain/onboarding.ts";
import { Tutorial, WizardBar } from "./screens/Onboarding.tsx";
import { buildFriendly, buildNotices } from "./domain/week.ts";
import { FriendlyPre, WeekDone, WeekReview } from "./screens/Week.tsx";
import { buildWeekReview } from "./domain/weekreview.ts";
import { ClubPage, Explore, Preparation } from "./screens/Explore.tsx";
import { Athlete, AthleteActions, type AthleteTab } from "./screens/Athlete.tsx";
import { buildAthlete, buildAthleteCompare, athleteActions } from "./domain/athlete.ts";
import { buildDaily, buildDay, buildNewsDay, type NewsFilter } from "./domain/day.ts";
import { AdvancePrefs, DayGateway } from "./adapters/day.ts";
import { WeekGateway, weekStore } from "./adapters/week.ts";
import { PostMatch } from "./screens/PostMatch.tsx";
import { ClubOffer, CoachProfile, Dismissal, History, NewSeason, SeasonEnd } from "./screens/Season.tsx";
import { buildClubOffer, buildSeasonEnd, dismissalPending, seasonEnded } from "./domain/season.ts";
import { TacticsAxes, TacticsHub, TacticsIndividual, TacticsMarking, TacticsSchemes, TacticsSectors, errText } from "./screens/Tactics.tsx";
import { Evolution, IndividualList, IndividualPlan, TrainingCondition, TrainingWeek } from "./screens/Training.tsx";
import { PrepGateway } from "./adapters/prep.ts";
import { ClubRoster, Compare, Contracts, Ficha, PressStandalone, Talk } from "./screens/SquadPlus.tsx";
import { AwardsScreen, CupScreen, ContinentalScreen, WorldScreen, H2HScreen, StatsScreen } from "./screens/Games.tsx";
import { AchievementsScreen, BudgetScreen, WageCapScreen, VerbaScreen, EditProfileScreen, HelpScreen, PurchaseHistoryScreen, RankingScreen, SavesScreen, SettingsScreen, ShopScreen } from "./screens/More.tsx";
import { BaseScreen, HireScoutScreen, LedgerScreen, MissionScreen, ProspectsScreen, ScoutsScreen, SponsorsScreen, StadiumScreen, StaffScreen, SuggestionsScreen, TrainingCenterScreen, PartnersScreen } from "./screens/Club.tsx";
import { FreeAgents, WorldMarketScreen, LoanListings, History as MarketHistory, Loan, Market, MyOffers, MySales, Negotiation, PendingOffer, Propose, SaleOffers, Target } from "./screens/Market.tsx";

// Tutorial, assistente e recompensa diária: a abertura automática roda no
// máximo uma vez por carregamento da v2 (sair pelo "Voltar" não reabre).
let autoDone = false;
// Conta cuja carreira esta aba segura (travarAba, OFFLINE-001).
let abaTravada: string | null = null;
// Cargas que falharam seguidas nesta abertura (CONEXAO-IDB).
let falhas = 0;

type Data = { career: Career; teamById: (id: string | number) => Team; user: SessionUser };
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "outra-aba"; conta: string } | { kind: "login" } | { kind: "nova"; user: SessionUser } | { kind: "ready"; data: Data };

const SAVE_ERROR = "Não foi possível salvar. Tente de novo.";

// Sessão → carreira ativa → tela da rota. Fase 2 (plano de independência):
// sem sessão, o login é da própria v2; sem carreira, a criação também
// (/carreira/nova…). Sessão que expira durante o uso abre a folha de login
// sobre a tela atual. Nada mais manda para a versão anterior.
export function App() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const loc = useLocation();
  // AUD-05: foco no título a cada troca de tela. Trocar só a divisão da
  // Tabela não é troca de tela: o foco fica na aba escolhida.
  useScreenFocus(loc.path + loc.search.replace(/[?&]divisao=[^&]*/, ""));

  const [expired, setExpired] = useState(false);
  // OFFLINE-001: a cópia no servidor não foi por sessão expirada (ou outra
  // conta no navegador). O progresso já está salvo no aparelho: aviso que
  // pode ser fechado, uma vez por abertura do app.
  const [backup, setBackup] = useState<null | "sessao" | "outra-conta">(null);
  // OFFLINE-001: a conta avançou em outro aparelho e este também jogou
  // (nada é sobrescrito sozinho): aviso, uma vez por abertura, que leva a Saves.
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    let dispensado = false;
    let conflitoVisto = false;
    const on = (ev: Event) => {
      const copia = (ev as CustomEvent<{ copia: string }>).detail?.copia;
      if (copia === "conflito") { if (!conflitoVisto) { conflitoVisto = true; setConflict(true); } return; }
      if (dispensado || (copia !== "sessao" && copia !== "outra-conta")) return;
      setBackup(copia);
    };
    const fechar = () => { dispensado = true; setBackup(null); };
    window.addEventListener("brdata:copia", on);
    window.addEventListener("brdata:copia-dispensada", fechar);
    return () => { window.removeEventListener("brdata:copia", on); window.removeEventListener("brdata:copia-dispensada", fechar); };
  }, []);
  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const user = await SessionGateway.current();
      if (!user) { setState({ kind: "login" }); return; }
      // OFFLINE-001: uma aba por carreira (o save mora no aparelho).
      if (abaTravada !== user.id) {
        const ok = await travarAba(user.id, () => { abaTravada = null; setState({ kind: "outra-aba", conta: user.id }); });
        if (!ok) { setState({ kind: "outra-aba", conta: user.id }); return; }
        abaTravada = user.id;
      }
      consumeInvite(); // convite de amigo guardado (fase 11): usa assim que a conta é conhecida
      const career = await CareerGateway.loadActive();
      if (!career) { setState({ kind: "nova", user }); return; }
      const teamById = await ClubCatalogGateway.forCareer(career);
      // OFFLINE-001: app fechado no meio de uma partida da liga → ela volta
      // pausada no mesmo minuto (o motor a retoma ao abrir).
      if (await CareerGateway.matchInProgress()) { autoDone = true; navigate(`${BASE}/partida`, { replace: true }); }
      falhas = 0;
      AdvancePrefs.init(user); // INICIO-NOTICIAS-001 (R1): a forma de avançar da conta
      setState({ kind: "ready", data: { career, teamById, user } });
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) { setState({ kind: "login" }); return; }
      falhas += 1;
      setState({ kind: "error", message: "Não foi possível carregar." });
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  // CONEXAO-IDB: "Tentar novamente" refaz a carga; se ela já falhou de novo
  // depois de uma tentativa, recarrega o app inteiro (o mesmo que fechar e
  // abrir), em vez de deixar o técnico preso na tela de erro.
  const tentarDeNovo = useCallback(() => { if (falhas >= 2) { location.reload(); return; } load(); }, [load]);

  // Grava uma mudança de escalação (relê → aplica → PUT). Devolve a
  // mensagem de erro para a tela, null se gravou, ou a recomposição do banco
  // a confirmar junto (FASE1-ESC).
  const save = useCallback(async (change: LineupChange): Promise<SaveOutcome> => {
    try {
      const r = await CareerGateway.updateLineup(change);
      if ("recompose" in r) return { recompose: r.recompose };
      if ("blocked" in r) return r.blocked;
      if ("conflict" in r) {
        const fresh = await CareerGateway.loadActive().catch(() => null);
        if (fresh) setState((s) => s.kind === "ready" ? { kind: "ready", data: { ...s.data, career: fresh } } : s);
        return r.conflict;
      }
      setState((s) => s.kind === "ready" ? { kind: "ready", data: { ...s.data, career: r.career } } : s);
      return null;
    } catch (e) {
      // Sessão expirada: a folha de login da v2 abre sobre a tela; a tela
      // fecha a própria folha (null) para não empilhar duas. Nada foi gravado.
      if (e instanceof HttpError && e.status === 401) { setExpired(true); return null; }
      return SAVE_ERROR;
    }
  }, []);

  // Depois da partida (gravada pela ponte), relê o save sem trocar de tela.
  const reloadCareer = useCallback(async () => {
    const fresh = await CareerGateway.loadActive().catch(() => null);
    // MUNDO-001 (M10c-3): clubes de fora que entraram no save (mercado e
    // copas) passam a ter nome e escudo.
    const teamById = fresh ? await ClubCatalogGateway.forCareer(fresh).catch(() => null) : null;
    if (fresh) setState((s) => s.kind === "ready" ? { kind: "ready", data: { ...s.data, career: fresh, ...(teamById ? { teamById } : {}) } } : s);
  }, []);

  // Recompensa recebida: relê a sessão (dia da sequência) e o save.
  const refreshAfterReward = useCallback(async () => {
    const user = await SessionGateway.current().catch(() => null);
    const fresh = await CareerGateway.loadActive().catch(() => null);
    setState((s) => s.kind === "ready" ? { kind: "ready", data: { ...s.data, career: fresh || s.data.career, user: user || s.data.user } } : s);
  }, []);

  // O que abre sozinho ao entrar, uma vez por carregamento e fora da
  // criação de carreira e da partida, nesta ordem (como na versão
  // anterior): tutorial de boas-vindas (1ª carreira da conta) → assistente
  // de início (carreira nova, na pré-temporada) → recompensa diária (se
  // ainda não recebida hoje). Ao fechar um, segue para o próximo.
  const readyData = state.kind === "ready" ? state.data : null;
  const nextAuto = useCallback((d: { user: SessionUser; career: Career }) => autoOpen({
    tutorialSeen: d.user.onboardingSeen !== false,
    wizard: wizardPending(d.career),
    // OFFLINE-001: a recompensa é serviço da conta (só com rede): sem rede ou
    // sem conta, não abre sozinha.
    reward: !d.user.offline && !d.user.local && online() && rewardPending(d.user.dailyLogin),
  }), []);
  useEffect(() => {
    if (!readyData || autoDone) return;
    if (loc.path.startsWith(NEW) || loc.path === `${BASE}/partida` || loc.path === `${BASE}/recompensa` || loc.path === `${BASE}/boas-vindas` || wizardStepOf(loc.search)) return;
    autoDone = true;
    const to = nextAuto(readyData);
    if (to) navigate(to);
  }, [readyData, loc.path, loc.search, nextAuto]);
  // Ao fechar o tutorial ou concluir o assistente: segue a fila (ou volta ao Início).
  const continueAuto = useCallback((patch: { user?: Partial<SessionUser>; career?: Partial<Career> }) => {
    setState((s) => {
      if (s.kind !== "ready") return s;
      const d = { ...s.data, user: { ...s.data.user, ...patch.user }, career: { ...s.data.career, ...patch.career } };
      const to = nextAuto(d);
      queueMicrotask(() => navigate(to || `${BASE}/`, { replace: true }));
      return { kind: "ready", data: d };
    });
  }, [nextAuto]);

  // OFFLINE-001: a rede voltou → a cópia pendente vai ao servidor já.
  useEffect(() => {
    const on = () => { CareerGateway.backupNow().catch(() => {}); AdvancePrefs.sync().catch(() => {}); };
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);

  // OFFLINE-001: com a carreira no aparelho, pede ao navegador para não
  // apagar os dados do jogo sozinho (uma vez por abertura).
  useEffect(() => { if (state.kind === "ready") pedirArmazenamentoPersistente(); }, [state.kind]);

  // Fase 1: com a carreira carregada, o motor começa a abrir em segundo
  // plano (a 1ª partida não espera a carga da página do motor). Uma vez só.
  // Fase 2: também na criação de carreira (o motor cria a carreira).
  const ready = state.kind === "ready" || state.kind === "nova";
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => engine.preload(), 1500);
    return () => clearTimeout(t);
  }, [ready]);

  const data = state.kind === "ready" ? state.data : null;
  const home = useMemo(() => data && buildHome(data.career, data.teamById), [data]);

  if (state.kind === "loading") return <Splash />;
  if (state.kind === "outra-aba") {
    const conta = state.conta;
    return (
      <div className="state" role="alert">
        A carreira está aberta em outra aba ou janela. Para não perder progresso, ela só pode ser jogada em uma por vez.
        <button className="state-btn" onClick={async () => {
          engine.reset();
          if (await travarAba(conta, () => { abaTravada = null; setState({ kind: "outra-aba", conta }); }, true)) { abaTravada = conta; load(); }
        }}>Jogar aqui</button>
      </div>
    );
  }
  if (state.kind === "login") return <LoginScreen onLoggedIn={load} />;
  if (state.kind === "nova") {
    // Sem carreira: a nova carreira em 5 etapas (ONBOARDING-001).
    return <NewCareer path={loc.path} coachName={state.user.name || ""} onCreated={load} />;
  }
  if (state.kind === "error" || !data || !home) {
    return <div className="state" role="alert">{state.kind === "error" ? state.message : "Não foi possível carregar."}<button className="state-btn" onClick={tentarDeNovo}>Tentar novamente</button></div>;
  }

  const sessionSheet = expired ? (
    <LoginSheet account={data.user.id} onLoggedIn={() => { setExpired(false); reloadCareer(); }} />
  ) : backup && !data.user.local ? (
    <LoginSheet account={data.user.id}
      title={backup === "sessao" ? "Sua sessão expirou." : "Outra conta está conectada."}
      lead="Seu progresso está salvo neste aparelho. Entre de novo para guardar a cópia na sua conta."
      onClose={() => window.dispatchEvent(new Event("brdata:copia-dispensada"))}
      onLoggedIn={async () => { setBackup(null); await CareerGateway.backupNow(); }} />
  ) : conflict && loc.path !== `${BASE}/saves` && loc.path !== `${BASE}/partida` ? (
    <Sheet labelledBy="cf-t" describedBy="cf-d" onDismiss={() => setConflict(false)}>
      <h2 id="cf-t" className="sheet-title">A cópia da conta é diferente.</h2>
      <p id="cf-d" className="lv-text">Sua carreira avançou em outro aparelho, e este aparelho também jogou. Nada foi apagado: você segue jogando a deste aparelho. Em Saves, escolha qual vale na conta.</p>
      <button type="button" className="cta" data-autofocus onClick={() => { setConflict(false); navigate(`${BASE}/saves`); }}>Ver em Saves</button>
      <button type="button" className="text-btn" onClick={() => setConflict(false)}>Agora não</button>
    </Sheet>
  ) : null;
  if (loc.path === `${NEW}/pronto`) return <FirstEntryScreen home={home} />;
  if (loc.path.startsWith(NEW)) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
  if (loc.path === `${BASE}/recompensa`) return <DailyReward onClaimed={refreshAfterReward} />;
  if (loc.path === `${BASE}/boas-vindas`) return <Tutorial onDone={() => continueAuto({ user: { onboardingSeen: true } })} />;
  // P7 — telas de entrada.
  if (loc.path === `${BASE}/jogos`) return <GamesHub home={home} cup={buildCup(data.career, data.teamById)} continental={continentalSummary(data.career)} worldSave={!!(data.career.divisoes && data.career.divisoes.length)} world={worldSummary(data.career)} />;
  if (loc.path === `${BASE}/clube`) return <ClubHub home={home} board={buildBoard(data.career)} finance={buildFinance(data.career)} />;
  if (loc.path === `${BASE}/mais`) return <MoreMenu onLogout={async () => { await SessionGateway.logout(); engine.reset(); navigate(`${BASE}/`, { replace: true }); load(); }} />;
  // Assistente de início: a tela do passo + a barra "Passo N de 4".
  const wzStep = wizardStepOf(loc.search);
  const wizard = wzStep && loc.path === wzStep.path && data.career.startupWizardSeen === false && (
    <WizardBar key={wzStep.n} step={wzStep} onFinished={() => continueAuto({ career: { startupWizardSeen: true } })} />
  );
  // COMISSAO-ABA (06/12): a aba flutuante da Comissão técnica saiu; a
  // comissão segue na tela Comissão técnica e nos conselhos do intervalo.
  return <>{route()}{wizard}{sessionSheet}</>;

  // Telas com carreira (a folha de sessão expirada fica por cima de qualquer uma).
  function route(): JSX.Element | null {
  if (!data || !home) return null;
  // ESCALACAO-AUTO: "Escalar automaticamente" (Escalação, Pré-jogo e
  // partida bloqueada) escala os melhores de cada posição pelo overall.
  const bestLineup = async (includeBase = false): Promise<string | null> => {
    const r = await PrepGateway.bestLineup(includeBase);
    if (!r.ok) { if (r.motivo === "sessao") setExpired(true); return "Não foi possível escalar agora. Tente de novo."; }
    await reloadCareer();
    return r.valida ? null : "Faltam jogadores disponíveis no elenco para escalar tudo. Ajuste na Escalação.";
  };
  // Pré-jogo: "Completar banco/escalação" (só as vagas com problema).
  const completeLineup = async (): Promise<{ error: string | null; valid: boolean }> => {
    const r = await PrepGateway.completeLineup();
    if (!r.ok) { if (r.motivo === "sessao") setExpired(true); return { error: "Não foi possível completar agora. Nada foi alterado. Tente de novo.", valid: false }; }
    await reloadCareer();
    return r.valida ? { error: null, valid: true } : { error: "Faltam atletas disponíveis no elenco para completar. Veja o elenco.", valid: false };
  };
  if (loc.path === `${BASE}/partida`) {
    const q = new URLSearchParams(loc.search);
    const tela = q.get("tela");
    const SUBS = ["pausa", "time", "sai", "entra", "tatica", "lances", "tabela"] as const;
    const sub = (SUBS as readonly string[]).includes(tela || "") ? (tela as (typeof SUBS)[number]) : null;
    // AUD-03: a Tabela aberta pelo Resultado fica na rota da partida
    // (?tela=tabela&divisao=…), para a sessão da ponte — que guarda o
    // pós-jogo — continuar montada ao trocar de divisão.
    const ini = q.get("iniciar");
    const start = ini === "1" ? "jogo" : ini === "amistoso" ? "amistoso" : ini === "copa" ? "copa" : ini === "continental" ? "continental" : null;
    return <Match start={start} simulate={start === "jogo" && q.get("simular") === "1"} sub={sub} outId={q.get("sai")} competitionId={data.career.competitionId} competitionName={home.competition}
      teamById={data.teamById} onFinished={reloadCareer}
      renderTable={(ctx) => <Table m={buildTable(data.career, data.teamById, q.get("divisao"))} cup={buildCup(data.career, data.teamById)} match={ctx} />} />;
  }
  // Fase 10 — abas Jogos e Mais.
  {
    const q = new URLSearchParams(loc.search);
    const c = data.career, tb = data.teamById;
    if (loc.path === `${BASE}/copa`) return <CupScreen career={c} teamById={tb} phase={q.get("fase")} />;
    if (loc.path === `${BASE}/continental`) return <ContinentalScreen copa={q.get("copa")} fase={q.get("fase")} />;
    if (loc.path === `${BASE}/mundo`) return <WorldScreen pais={q.get("pais")} liga={q.get("liga")} />;
    if (loc.path === `${BASE}/estatisticas`) return <StatsScreen career={c} teamById={tb} scope={q.get("escopo") === "campeonato" ? "campeonato" : "time"} period={q.get("periodo") === "historico" ? "historico" : "temporada"} />;
    if (loc.path === `${BASE}/retrospecto`) return <H2HScreen key={q.get("id") || ""} career={c} teamById={tb} oppId={q.get("id") || ""} back={q.get("volta") || `${BASE}/pre-jogo`} />;
    if (loc.path === `${BASE}/premiacoes`) return <AwardsScreen career={c} teamById={tb} year={q.get("ano") ? Number(q.get("ano")) : null} />;
    if (loc.path === `${BASE}/conquistas`) return <AchievementsScreen />;
    if (loc.path === `${BASE}/ranking`) return <RankingScreen key={loc.search} tab={q.get("aba") === "amigos" ? "friends" : "all"} />;
    if (loc.path === `${BASE}/loja`) return <ShopScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/loja/historico`) return <PurchaseHistoryScreen />;
    if (loc.path === `${BASE}/configuracoes`) return <SettingsScreen career={c} />;
    if (loc.path === `${BASE}/configuracoes/perfil`) return <EditProfileScreen />;
    if (loc.path === `${BASE}/ajuda`) return <HelpScreen />;
    if (loc.path === `${BASE}/saves`) return <SavesScreen career={c} local={!!data.user.local} />;
    if (loc.path === `${BASE}/diretoria/orcamento`) return <BudgetScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/financas/teto`) return <WageCapScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/financas/verba`) return <VerbaScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/financas/banco`) return <BankScreen onChanged={reloadCareer} />;
  }
  // Fase 9 — clube.
  {
    const q = new URLSearchParams(loc.search);
    if (loc.path === `${BASE}/comissao`) return <StaffScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/ct`) return <TrainingCenterScreen />;
    if (loc.path === `${BASE}/parceiros`) return <PartnersScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/estadio` || loc.path === `${BASE}/estadio/obra`) return <StadiumScreen key={loc.path + loc.search} work={loc.path.endsWith("/obra") ? q.get("id") : null} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/patrocinios`) return <SponsorsScreen onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/extrato`) return <LedgerScreen career={data.career} />;
    if (loc.path === `${BASE}/olheiros`) return <ScoutsScreen career={data.career} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/olheiros/contratar`) return <HireScoutScreen career={data.career} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/olheiros/missao`) return <MissionScreen key={loc.search} career={data.career} type={q.get("tipo")} scoutId={q.get("olheiro")} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/olheiros/indicacoes`) return <SuggestionsScreen career={data.career} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/olheiros/relatorios` || loc.path === `${BASE}/olheiros/prospecto`) return <ProspectsScreen key={loc.path + loc.search} career={data.career} id={loc.path.endsWith("/prospecto") ? q.get("id") : null} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/base`) return <BaseScreen career={data.career} />;
  }
  // Fase 8 — mercado.
  if (loc.path === `${BASE}/mercado` || loc.path.startsWith(`${BASE}/mercado/`)) {
    const q = new URLSearchParams(loc.search);
    const sub = loc.path.slice(`${BASE}/mercado`.length);
    const id = q.get("id") || "", cl = q.get("clube") || "";
    if (sub === "") return <Market career={data.career} onChanged={reloadCareer} />;
    if (sub === "/alvo") return <Target key={cl + id} career={data.career} clubId={cl} id={id} onChanged={reloadCareer} />;
    if (sub === "/proposta") return <Propose key={cl + id} career={data.career} clubId={cl} id={id} onChanged={reloadCareer} />;
    if (sub === "/propostas") return <MyOffers career={data.career} />;
    if (sub === "/negociacao") return <Negotiation key={id} career={data.career} id={id} onChanged={reloadCareer} />;
    if (sub === "/vendas") return <MySales career={data.career} onChanged={reloadCareer} />;
    if (sub === "/vendas/propostas") return <SaleOffers key={id} career={data.career} id={id} onChanged={reloadCareer} />;
    if (sub === "/emprestimos") return <LoanListings career={data.career} onChanged={reloadCareer} />;
    if (sub === "/emprestimo") return <Loan key={cl + id} career={data.career} clubId={cl || null} id={id} onChanged={reloadCareer} />;
    if (sub === "/historico") return <MarketHistory career={data.career} />;
    if (sub === "/oferta") return <PendingOffer career={data.career} onChanged={reloadCareer} />;
    if (sub === "/agentes-livres") return <FreeAgents onChanged={reloadCareer} />;
    if (sub === "/mundo") return <WorldMarketScreen pais={q.get("pais")} liga={q.get("liga")} onChanged={reloadCareer} />;
  }
  // Fase 7 — elenco avançado.
  {
    const q = new URLSearchParams(loc.search);
    if (loc.path === `${BASE}/elenco/ficha`) return <Ficha key={q.get("id") || ""} career={data.career} id={q.get("id") || ""} tela={q.get("tela")} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/elenco/conversa`) return <Talk key={q.get("id") || ""} career={data.career} id={q.get("id") || ""} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/elenco/comparar`) return <Compare career={data.career} a={q.get("a")} b={q.get("b")} ext={q.get("ext")} />;
    if (loc.path === `${BASE}/contratos`) return <Contracts career={data.career} onChanged={reloadCareer} />;
    if (loc.path === `${BASE}/coletiva`) return <PressStandalone back={q.get("volta") || `${BASE}/`} />;
    if (loc.path === `${BASE}/clube-elenco` || loc.path === `${BASE}/clube-elenco/jogador`) {
      const cid = q.get("id") || "";
      return <ClubRoster key={cid + loc.path} career={data.career} clubId={cid} clubName={data.teamById(cid).name} player={loc.path.endsWith("/jogador") ? q.get("jogador") : null} />;
    }
  }
  // Fase 6 — tática (pela Escalação) e treino (pelo Início e pelo Elenco).
  if (loc.path === `${BASE}/tatica`) {
    const mm = data.career.manMarking;
    const squad = data.career.squad || [];
    const mk = mm ? squad.find((p) => p.id === mm.myPlayerId) : null;
    return <TacticsHub formation={currentLineup(data.career).formation} schemes={(data.career.tacticalSchemes || []).length}
      marking={mk ? `${shortName(mk.name)} marca um adversário no próximo jogo` : null} />;
  }
  if (loc.path === `${BASE}/tatica/instrucoes`) return <TacticsAxes onSaved={reloadCareer} />;
  if (loc.path === `${BASE}/tatica/setor`) return <TacticsSectors onSaved={reloadCareer} />;
  if (loc.path === `${BASE}/tatica/esquemas`) return <TacticsSchemes onSaved={reloadCareer} />;
  if (loc.path === `${BASE}/tatica/marcacao`) return <TacticsMarking onSaved={reloadCareer} />;
  // SEMANA-001 (R06): instruções individuais dos titulares.
  if (loc.path === `${BASE}/tatica/individual`) {
    const sq = data.career.squad || [];
    const starters = (data.career.lineup?.starters || []).map((id) => sq.find((p) => p.id === id)).filter((p): p is Player => !!p);
    return <TacticsIndividual starters={starters} instructions={data.career.instrucoesIndividuais || {}} onSaved={reloadCareer} />;
  }
  if (loc.path === `${BASE}/treino`) return <TrainingWeek onChanged={reloadCareer} />;
  if (loc.path === `${BASE}/treino/condicao`) return <TrainingCondition onChanged={reloadCareer} />;
  // SEMANA-001 (R05): plano individual (lista e atleta).
  if (loc.path === `${BASE}/treino/individual`) {
    const id = new URLSearchParams(loc.search).get("id");
    if (!id) return <IndividualList squad={data.career.squad || []} />;
    const pl = (data.career.squad || []).find((p) => String(p.id) === id);
    if (!pl) { queueMicrotask(() => navigate(`${BASE}/treino/individual`, { replace: true })); return null; }
    return <IndividualPlan key={pl.id} player={pl} onChanged={reloadCareer} />;
  }
  if (loc.path === `${BASE}/treino/evolucao`) {
    const pl = (data.career.squad || []).find((p) => p.id === new URLSearchParams(loc.search).get("id"));
    if (!pl) { queueMicrotask(() => navigate(`${BASE}/treino/condicao`, { replace: true })); return null; }
    return <Evolution key={pl.id} player={pl} />;
  }
  // Fase 5 — temporada e carreira do treinador.
  if (loc.path === `${BASE}/temporada` || loc.path === `${BASE}/demissao`) {
    // Demissão decidida e ainda não confirmada: a tela de demissão, sem
    // avançar a temporada de novo.
    if (dismissalPending(data.career)) {
      if (loc.path !== `${BASE}/demissao`) { queueMicrotask(() => navigate(`${BASE}/demissao`, { replace: true })); return null; }
      return <Dismissal career={data.career} onConfirmed={load} onExpired={() => setExpired(true)} />;
    }
    if (!seasonEnded(data.career)) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    return <SeasonEnd m={buildSeasonEnd(data.career, data.teamById)} onAdvanced={reloadCareer} onExpired={() => setExpired(true)} />;
  }
  if (loc.path === `${BASE}/temporada/nova`) return <NewSeason />;
  if (loc.path === `${BASE}/proposta-clube`) {
    const om = buildClubOffer(data.career, data.teamById);
    if (!om) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    return <ClubOffer m={om} onExpired={() => setExpired(true)} onDone={async (accepted) => {
      if (accepted) { await load(); navigate(`${NEW}/pronto`, { replace: true }); }
      else { await reloadCareer(); navigate(`${BASE}/`, { replace: true }); }
    }} />;
  }
  if (loc.path === `${BASE}/perfil`) return <CoachProfile career={data.career} userName={data.user.name || ""} />;
  if (loc.path === `${BASE}/historico`) return <History />;
  // Fase 4 — pós-jogo pela v2 (etapas; ?tela=tabela = "Ver tabela").
  if (loc.path === `${BASE}/pos-jogo`) {
    const q = new URLSearchParams(loc.search);
    return <PostMatch myId={String(data.career.clubId)} teamById={data.teamById} tela={q.get("tela")} onChanged={reloadCareer} onExpired={() => setExpired(true)}
      renderTable={(ctx) => <Table m={buildTable(data.career, data.teamById, q.get("divisao"))} cup={buildCup(data.career, data.teamById)} match={ctx} />} />;
  }
  // Fase 3 — a semana.
  if (loc.path === `${BASE}/semana`) {
    const a = new URLSearchParams(loc.search).get("avancar");
    // INICIO-NOTICIAS-001: o avanço de semana inteira saiu (pulava dias do
    // diário); links antigos com ?avancar voltam às Notícias.
    if (a) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    // AJUSTES-007 (a), TL-117: no domingo, /semana é o resumo da semana que
    // fecha, lido do save (também em save antigo já no domingo).
    const review = new URLSearchParams(loc.search).get("domingo") || !weekStore.get() ? buildWeekReview(data.career, data.teamById) : null;
    if (review) return <WeekReview m={review} />;
    return <WeekDone clubName={data.career.clubName} mode={a === "semana" || a === "jogo" ? a : null} onAdvanced={reloadCareer} onExpired={() => setExpired(true)} />;
  }
  if (loc.path === `${BASE}/amistoso`) {
    const fm = buildFriendly(data.career, data.teamById);
    if (!fm) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    return <FriendlyPre m={fm} onChanged={reloadCareer} onExpired={() => setExpired(true)} />;
  }
  // INICIO-NOTICIAS-001 (R2): /noticias é o mesmo Início (mesma fonte).
  if (loc.path === `${BASE}/noticias`) { queueMicrotask(() => navigate(`${BASE}/${loc.search}`, { replace: true })); return null; }
  if (loc.path === `${BASE}/mais/preferencias`) return <PreferencesScreen career={data.career} onChanged={reloadCareer} />;
  // SEMANA-001 (R03): perfil único do atleta e ações (seu elenco ou outro clube).
  if (loc.path === `${BASE}/atleta` || loc.path === `${BASE}/atleta/acoes`) {
    const q = new URLSearchParams(loc.search);
    const id = q.get("id") || "";
    const am = buildAthlete(data.career, id, (cid) => data.teamById(cid).name);
    if (!am) { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    const team = data.teamById(am.clubId);
    if (loc.path.endsWith("/acoes")) { const ac = athleteActions(data.career, id)!; return <AthleteActions m={am} team={team} own={ac.own} list={ac.list} primary={ac.primary} />; }
    const a = q.get("aba");
    const tab: AthleteTab = a === "atributos" || a === "comparar" ? a : "geral";
    return <Athlete key={id + tab} m={am} team={team} tab={tab} compare={tab === "comparar" ? buildAthleteCompare(data.career, id, q.get("com")) : null} />;
  }
  // INICIO-NOTICIAS-001 (R1): "Avançar até…" virou a escolha da forma de
  // avançar (no próprio botão do Início e em Mais → Preferências).
  if (loc.path === `${BASE}/avancar`) { queueMicrotask(() => navigate(`${BASE}/mais/preferencias`, { replace: true })); return null; }
  if (loc.path === `${BASE}/financas`) {
    return <Finance m={buildFinance(data.career)} />;
  }
  if (loc.path === `${BASE}/diretoria`) {
    return <Board m={buildBoard(data.career)} />;
  }
  if (loc.path === `${BASE}/elenco`) {
    return <Squad m={buildSquad(data.career)} career={data.career} />;
  }
  if (loc.path === `${BASE}/elenco/jogador`) {
    const pr = buildProfile(data.career, new URLSearchParams(loc.search).get("id") || "");
    if (!pr) {
      // Jogador que não está mais no elenco (vendido, link antigo): Elenco.
      queueMicrotask(() => navigate(`${BASE}/elenco`, { replace: true }));
      return null;
    }
    return <Profile key={pr.player.id} m={pr} ficha={buildFicha(data.career, pr.player.id)} fav={(data.career.favoritos || []).includes(String(pr.player.id))} onChanged={reloadCareer} />;
  }
  if (loc.path === `${BASE}/calendario`) {
    return <Calendar m={buildCalendar(data.career, data.teamById, home.competition)} cta={home.cta} />;
  }
  if (loc.path === `${BASE}/tabela`) {
    const division = new URLSearchParams(loc.search).get("divisao");
    return <Table m={buildTable(data.career, data.teamById, division)} cup={buildCup(data.career, data.teamById)} />;
  }
  // SEMANA-001 (R07, R08): preparação do jogo, Explorar e página do clube.
  if (loc.path === `${BASE}/preparacao`) {
    if (home.state !== "match") { queueMicrotask(() => navigate(`${BASE}/`, { replace: true })); return null; }
    return <Preparation onChanged={reloadCareer} />;
  }
  if (loc.path === `${BASE}/explorar`) return <Explore career={data.career} teamById={data.teamById} q0={new URLSearchParams(loc.search).get("q") || ""} />;
  if (loc.path === `${BASE}/clube-ver`) {
    const id = new URLSearchParams(loc.search).get("id") || String(data.career.clubId);
    return <ClubPage key={id} career={data.career} teamById={data.teamById} id={id} />;
  }
  if (loc.path === `${BASE}/pre-jogo`) {
    const pm = buildPreMatch(data.career, data.teamById);
    if (!pm.available) {
      // Fora da semana de jogo (link antigo, semana já avançada): Início.
      queueMicrotask(() => navigate(`${BASE}/`, { replace: true }));
      return null;
    }
    return <PreMatch m={pm} myId={String(data.career.clubId)} onAutoLineup={() => bestLineup(false)} onComplete={completeLineup} />;
  }
  if (loc.path === `${BASE}/escalacao`) {
    const f = new URLSearchParams(loc.search).get("fase");
    return <Lineup m={buildLineup(data.career)} cta={home.cta} onFormation={async (formation) => { const o = await save({ kind: "formation", formation }); return typeof o === "string" || o === null ? o : null; }}
      onAutoLineup={bestLineup} phase={f === "com" || f === "sem" ? f : "formacao"} phases={data.career.taticaFases || {}}
      onPhases={async (p) => { const r = await PrepGateway.savePhases({ comBola: p.comBola || null, semBola: p.semBola || null }); if (!r.ok) return errText(r); await reloadCareer(); return null; }}
      plan={postureOf(data.career.lineup?.tactics)}
      onPlan={async (id) => { const r = await PrepGateway.saveTactics(postureAxes(id, data.career.lineup?.tactics)); if (!r.ok) return errText(r); await reloadCareer(); return null; }} />;
  }
  if (loc.path === `${BASE}/escalacao/trocar`) {
    const q = new URLSearchParams(loc.search);
    const target: SwapTarget | null = q.has("vaga") ? { kind: "starter", index: Number(q.get("vaga")) }
      : q.get("reserva") === "vazia" ? { kind: "bench-empty" }
      : q.get("reserva") ? { kind: "bench", playerId: String(q.get("reserva")) } : null;
    const m = target && Number.isInteger(target.kind === "starter" ? target.index : 0) ? buildSubstitute(data.career, target) : null;
    if (!m) {
      // Vaga/reserva que não existe mais (ex.: link antigo): volta à escalação.
      queueMicrotask(() => goBackTo(`${BASE}/escalacao`));
      return null;
    }
    const { starters, bench } = currentLineup(data.career);
    const t = m.target;
    const expectOutgoing = t.kind === "starter" ? starters[t.index] || null : t.kind === "bench" && bench.includes(t.playerId) ? t.playerId : null;
    return (
      <Substitute key={loc.search} m={m} names={Object.fromEntries((data.career.squad || []).map((p) => [p.id, p.name]))} onConfirm={async (playerId, recompose) => {
        const out = await save({ kind: "swap", target: m.target, expectOutgoing, playerId, recompose });
        if (out === null) goBackTo(`${BASE}/escalacao`);
        return out;
      }} />
    );
  }
  // VISUAL-001 (etapa 2): a Decisão do dia em tela cheia.
  if (loc.path === `${BASE}/decisao`) return <DecisionScreen d={buildDaily(data.career)} onChanged={reloadCareer} onExpired={() => setExpired(true)} />;
  // INICIO-NOTICIAS-001 (R2): o Início são as Notícias do clube.
  {
    const f = new URLSearchParams(loc.search).get("filtro");
    const filter = (["clube", "mercado", "competicoes", "mundo", "decisoes"].includes(String(f)) ? f : "todas") as NewsFilter;
    return <NewsHome m={home} career={data.career} day={buildDay(data.career)} daily={buildDaily(data.career)} news={buildNewsDay(data.career, filter)} filter={filter} history={f !== null}
      reward={data.user.local || data.user.offline ? undefined : { pending: rewardPending(data.user.dailyLogin) }}
      notices={buildNotices(data.career, Date.now())} onChanged={reloadCareer} onExpired={() => setExpired(true)}
      onPostpone={async (key) => { const r = await DayGateway.postpone(key); if (r.ok) await reloadCareer(); }}
      onNoticesOpened={() => { WeekGateway.markNoticesRead().then((r) => { if (r.ok) reloadCareer(); }); }} />;
  }
  }
}
