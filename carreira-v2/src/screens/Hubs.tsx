// P7 (plano de independência) — telas de entrada no padrão das listas da v2:
// - Jogos (aba "Jogos"): Calendário, Tabela, Copa do Brasil, Estatísticas.
// - Clube (aberta pelo Início): diretoria, dinheiro, elenco e mercado,
//   estrutura. "Voltar ao clube" das telas do clube volta para cá.
// - Mais (aba "Mais", prancha 43 col. 2, CAP07-T01): os 9 itens e o
//   Histórico de atualizações (página estática, historico.html).
// Áreas que ainda não têm tela na v2 abrem a tela equivalente da versão
// anterior (só em homologação — D3), marcadas com ↗ no fim da linha; elas
// passam a ser telas da v2 nas fases seguintes.
import { useState } from "react";
import type { BoardModel } from "../domain/board.ts";
import type { FinanceModel } from "../domain/finance.ts";
import type { HomeModel } from "../domain/home.ts";
import type { CupModel } from "../domain/table.ts";
import { TabBar, Wordmark } from "../ui/components.tsx";
import { Sheet } from "../ui/dialog.tsx";
import { IconBack, IconChevron } from "../ui/icons.tsx";
import { BASE, Link, goBack } from "../ui/router.tsx";
import "./hubs.css";

type Entry = { title: string; sub?: string | null } & ({ to: string } | { href: string } | { action: () => void });

function Row({ e }: { e: Entry }) {
  const body = (<>
    <span className="row-body"><span className="row-title">{e.title}</span>{e.sub && <span className="row-sub">{e.sub}</span>}</span>
    <IconChevron className="row-chevron" />
  </>);
  if ("to" in e) return <Link className="row hb-row" to={e.to}>{body}</Link>;
  // Página fora da v2 (navegação completa, não rota interna).
  if ("href" in e) return <a className="row hb-row" href={e.href}>{body}</a>;
  return <button type="button" className="row hb-row" onClick={e.action}>{body}</button>;
}

function Section({ title, items }: { title?: string; items: Entry[] }) {
  return (
    <section className="hb-sec">
      {title && <h2 className="kicker-caps hb-k">{title}</h2>}
      <nav aria-label={title}>{items.map((e) => <Row key={e.title} e={e} />)}</nav>
    </section>
  );
}

function Head({ ctx, back }: { ctx: string; back?: string }) {
  return (
    <header className="sub-head">
      {back ? <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(back)} aria-label="Voltar"><IconBack /></button> : <span />}
      <Wordmark />
      <span className="sub-head-ctx">{ctx}</span>
    </header>
  );
}

const CUP_SHORT: Record<CupModel["outcome"], string | null> = { campeao: "Campeão", eliminado: "Eliminado", encerrada: "Edição encerrada", fora: "Fora desta edição", vivo: null };

// Aba Jogos.
export function GamesHub({ home, cup, continental = null, worldSave = false, world = null }: { home: HomeModel; cup: CupModel; continental?: string | null; worldSave?: boolean; world?: string | null }) {
  return (
    <div className="hb tl">
      <Head ctx="Início" back={`${BASE}/`} />
      <h1 className="screen-title">Jogos</h1>
      <p className="screen-sub">{home.competition} · {home.club.season}</p>
      {/* AUDITORIA-TELAS-006 (TL-016): o próximo jogo primeiro; os destinos
          agrupados em agenda, competições e análise. */}
      {home.next && (
        <Link className="hb-next" to={`${BASE}/calendario`}>
          <span className="hb-next-k">Próximo jogo</span>
          <span className="hb-next-t">{home.next.home.name} × {home.next.away.name}</span>
          <span className="hb-next-s">{home.next.line}</span>
        </Link>
      )}
      <Section title="Agenda" items={[
        { title: "Calendário", sub: "Todos os jogos da temporada", to: `${BASE}/calendario` },
      ]} />
      <Section title="Competições" items={[
        { title: "Tabela", sub: home.position !== null ? `${home.position}º lugar` : "Nenhuma rodada disputada", to: `${BASE}/tabela` },
        // Save do mundo (M10c): sem Copa do Brasil.
        ...(worldSave ? [] : [{ title: "Copa do Brasil", sub: CUP_SHORT[cup.outcome] || cup.status, to: `${BASE}/copa` }]),
        // MUNDO-001 (M10c): Libertadores, Sul-Americana e copas da UEFA.
        ...(continental ? [{ title: "Copas continentais", sub: continental, to: `${BASE}/continental` }] : []),
        // M10c-3: as ligas dos outros países.
        ...(world ? [{ title: "Ligas do mundo", sub: world, to: `${BASE}/mundo` }] : []),
      ]} />
      <Section title="Análise" items={[
        { title: "Estatísticas", sub: "Seu time, o campeonato e o histórico", to: `${BASE}/estatisticas` },
      ]} />
      <TabBar current="jogos" />
    </div>
  );
}

// Clube (aberta pelo Início).
export function ClubHub({ home, board, finance }: { home: HomeModel; board: BoardModel; finance: FinanceModel }) {
  return (
    <div className="hb tl">
      <Head ctx="Início" back={`${BASE}/`} />
      <h1 className="screen-title">Clube</h1>
      <p className="screen-sub">{home.club.name} · Temporada {home.club.season}</p>
      <Section title="Gestão" items={[
        { title: "Diretoria", sub: board.goal ? `Meta: ${board.goal}` : "Objetivos da temporada", to: `${BASE}/diretoria` },
        { title: "Finanças", sub: `Saldo ${finance.cashText}`, to: `${BASE}/financas` },
        { title: "Extrato financeiro", sub: "Entradas e saídas por rodada", to: `${BASE}/extrato` },
      ]} />
      <Section title="Elenco e mercado" items={[
        { title: "Mercado", sub: "Compra, venda e empréstimos", to: `${BASE}/mercado` },
        { title: "Contratos", sub: "Salários e prazos do elenco", to: `${BASE}/contratos` },
        { title: "Histórico de negociações", to: `${BASE}/mercado/historico` },
        { title: "Base e olheiros", sub: "Missões, relatórios e categorias de base", to: `${BASE}/olheiros` },
        { title: "Comissão técnica", to: `${BASE}/comissao` },
        { title: "Clubes parceiros", sub: "Empréstimo a 0% e prioridade na compra", to: `${BASE}/parceiros` },
      ]} />
      <Section title="Estrutura" items={[
        { title: "Estádio", sub: "Capacidade e obras", to: `${BASE}/estadio` },
        { title: "Centro de treinamento", sub: finance.ct, to: `${BASE}/ct` },
        { title: "Patrocínios", to: `${BASE}/patrocinios` },
      ]} />
      <TabBar current="inicio" />
    </div>
  );
}

// Aba Mais (CAP07-T01).
export function MoreMenu({ onLogout }: { onLogout: () => Promise<void> }) {
  const [leaving, setLeaving] = useState(false);
  const [ask, setAsk] = useState(false);
  return (
    <div className="hb tl">
      <Head ctx="Início" back={`${BASE}/`} />
      <h1 className="screen-title">Mais</h1>
      {/* AUDITORIA-TELAS-006 (TL-018): destinos em carreira, conta,
          configurações e suporte; "Sair" isolado no fim. */}
      {/* MENU-MAIS-002 (20/12/2026): o que não está na tela principal, com
          o Mercado a dois toques do Início. Os caminhos antigos continuam. */}
      <Section title="Gestão" items={[
        { title: "Mercado", sub: "Compra, venda e empréstimos", to: `${BASE}/mercado` },
        { title: "Treino", sub: "Treino da semana e planos individuais", to: `${BASE}/treino` },
        { title: "Finanças", sub: "Caixa, orçamento e extrato", to: `${BASE}/financas` },
        { title: "Contratos", sub: "Salários e prazos do elenco", to: `${BASE}/contratos` },
        { title: "Base e olheiros", sub: "Missões, relatórios e categorias de base", to: `${BASE}/olheiros` },
        { title: "Clube", sub: "Diretoria, comissão, estádio e parceiros", to: `${BASE}/clube` },
      ]} />
      <Section title="Carreira" items={[
        { title: "Explorar", sub: "Busca de jogadores, clubes e competições", to: `${BASE}/explorar` },
        { title: "Perfil do treinador", sub: "Reputação, histórico e objetivos", to: `${BASE}/perfil` },
        { title: "Conquistas", to: `${BASE}/conquistas` },
        { title: "Premiações", to: `${BASE}/premiacoes` },
        { title: "Ranking", to: `${BASE}/ranking` },
        { title: "Saves", sub: "Carreira atual · reiniciar", to: `${BASE}/saves` },
      ]} />
      <Section title="Conta" items={[
        { title: "Loja", to: `${BASE}/loja` },
      ]} />
      <Section title="Configurações" items={[
        { title: "Preferências", sub: "Forma de avançar e rotinas do dia", to: `${BASE}/mais/preferencias` },
        { title: "Configurações", to: `${BASE}/configuracoes` },
      ]} />
      <Section title="Suporte" items={[
        { title: "Central de ajuda", to: `${BASE}/ajuda` },
        // HISTORICO-LINK (decisão do Murilo, 14/11): a página estática de
        // versões, antes só no menu da tela antiga.
        { title: "Histórico de atualizações", sub: "O que mudou em cada versão", href: "/historico.html" },
      ]} />
      <section className="hb-sec hb-out">
        {/* AJUSTES-007 (e): "Sair" pede confirmação numa folha. */}
        <button type="button" className="row hb-row hb-logout" disabled={leaving} onClick={() => { if (!leaving) setAsk(true); }}>
          <span className="row-body"><span className="row-title">{leaving ? "Saindo…" : "Sair"}</span><span className="row-sub">Sua carreira fica salva</span></span>
        </button>
      </section>
      {ask && (
        <Sheet className="tl" alert labelledBy="hb-out-t" describedBy="hb-out-d" onDismiss={leaving ? undefined : () => setAsk(false)}>
          <h2 id="hb-out-t" className="sheet-title">Sair da conta?</h2>
          <p id="hb-out-d" className="hb-sheet-text">Sua carreira fica salva. Para continuar, entre de novo com a sua conta.</p>
          <button type="button" className="cta hb-sheet-cta" aria-disabled={leaving || undefined} onClick={() => { if (!leaving) { setLeaving(true); onLogout(); } }}>{leaving ? "Saindo…" : "Sair"}</button>
          <button type="button" className="text-btn" data-autofocus disabled={leaving} onClick={() => setAsk(false)}>Cancelar</button>
        </Sheet>
      )}
      <TabBar current="mais" />
    </div>
  );
}
