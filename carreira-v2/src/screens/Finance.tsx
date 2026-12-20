// CAP02-T06 — Finanças (pranchas/06_clube.png, coluna 2). Saldo disponível
// (lima; vermelho se negativo), folha salarial × teto em texto, últimas
// movimentações com "Ver extrato completo", Ver elenco / Ver mercado e
// atalho "Patrocínios, estádio e orçamento" para a versão atual
// (decisões de 01/11). Sem gráficos nem controles de dinheiro. Só leitura.
import { RECENT_LEDGER, type FinanceModel, type LedgerRow } from "../domain/finance.ts";
import { Wordmark } from "../ui/components.tsx";
import { IconBack, IconChevron } from "../ui/icons.tsx";
import { BASE, Link, goBack, goBackTo } from "../ui/router.tsx";
import "./table.css";
import "./calendar.css";
import "./board.css";
import "./finance.css";

function Ledger({ rows, grouped }: { rows: LedgerRow[]; grouped: boolean }) {
  let last: number | null = null;
  return (
    <ul className="fn-ledger">
      {rows.map((r, i) => {
        const head = grouped && r.round !== last ? (last = r.round, <li key={`h${i}`} className="fn-round" aria-hidden="true">Rodada {r.round}</li>) : null;
        return [head, (
          <li key={i} className="fn-tx">
            <span className="fn-tx-body"><span className="fn-tx-label">{r.label}</span>{!grouped && <span className="fn-tx-round">Rodada {r.round}</span>}</span>
            <span className={`fn-tx-val${r.amount < 0 ? " is-neg" : ""}`} aria-label={`${r.amount < 0 ? "saída" : "entrada"} de ${r.text.slice(1)}`}>{r.text}</span>
          </li>
        )];
      })}
    </ul>
  );
}

export function Finance({ m }: { m: FinanceModel }) {
  return (
    <div className="fn tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--bare" onClick={() => goBack(`${BASE}/`)} aria-label="Voltar"><IconBack /></button>
        <Wordmark />
        <span className="sub-head-ctx">Clube</span>
      </header>
      <h1 className="screen-title">Finanças</h1>

      <dl className="bd-list">
        <div className="bd-item fn-cash">
          <dt>Saldo disponível</dt>
          <dd className={m.negative ? "is-neg" : undefined}>{m.cashText}</dd>
        </div>
        <div className="bd-item">
          <dt>Folha salarial</dt>
          <dd className="fn-wage">{m.wage.bill}{m.wage.cap && <span> de {m.wage.cap}</span>}</dd>
          {m.wage.over && <dd className="bd-note fn-over">Acima do teto salarial</dd>}
        </div>
      </dl>

      {m.saf && (
        <section className="bd-sec fn-saf" aria-labelledby="fn-saf">
          <h2 className="kicker-caps" id="fn-saf">SAF</h2>
          <p className="fn-saf-lead">O clube é SAF desde {m.saf.since}. Dono: <b>{m.saf.owner}</b>.{m.saf.formerName && ` Antes se chamava ${m.saf.formerName}.`}</p>
          <dl className="bd-list">
            {m.saf.upfront && <div className="bd-item"><dt>Aporte da compra</dt><dd>{m.saf.upfront}</dd></div>}
            <div className="bd-item"><dt>Aporte do dono</dt><dd>{m.saf.perSeason}<span className="fn-wage"><span> por temporada</span></span></dd></div>
            <div className="bd-item"><dt>Parcelas</dt><dd>{m.saf.paid} de {m.saf.total} recebidas{m.saf.held ? ` · ${m.saf.held} ${m.saf.held === 1 ? "retida" : "retidas"}` : ""}</dd></div>
            <div className="bd-item"><dt>Recebido até agora</dt><dd>{m.saf.received}</dd></div>
          </dl>
          <p className="bd-note fn-saf-rule">{m.saf.rule}</p>
        </section>
      )}

      {m.safTalk && (
        <section className="bd-sec fn-saf fn-saf-talk" aria-labelledby="fn-saf-n">
          <h2 className="kicker-caps" id="fn-saf-n">Venda do clube (SAF)</h2>
          <p className="fn-saf-lead"><b>{m.safTalk.owner}</b> quer comprar o clube.</p>
          <p className="bd-note">{m.safTalk.status}</p>
          {m.safTalk.stance && <p className="bd-note">Sua posição na coletiva: {m.safTalk.stance}.</p>}
        </section>
      )}

      {m.budget && (
        <section className="bd-sec fn-budget" aria-labelledby="fn-orc">
          <h2 className="kicker-caps" id="fn-orc">Orçamento</h2>
          <dl className="bd-list">
            <div className="bd-item"><dt>Espaço na folha</dt><dd className={m.budget.wageRoomNeg ? "is-neg" : undefined}>{m.budget.wageRoom}<span className="fn-wage"><span> por mês</span></span></dd></div>
            {m.budget.transfer != null && <div className="bd-item"><dt>Orçamento de transferências</dt><dd>{m.budget.transfer}<span className="fn-wage"><span> na temporada</span></span></dd></div>}
            <div className="bd-item"><dt>Parcelas a pagar</dt><dd>{m.budget.monthly || "Nenhuma"}</dd></div>
          </dl>
          {m.budget.installments.length > 0 && (
            <ul className="fn-inst">
              {m.budget.installments.map((p, i) => <li key={i} className="fn-tx"><span className="fn-tx-body"><span className="fn-tx-label">{p.label}</span></span><span className="fn-tx-val is-neg">{p.text}</span></li>)}
            </ul>
          )}
        </section>
      )}

      <nav aria-labelledby="fn-ges" className="bd-sec fn-manage">
        <h2 className="kicker-caps" id="fn-ges">Gestão do caixa</h2>
        {m.bank && (
          <Link className="row bd-link fn-bank" to={`${BASE}/financas/banco`}>
            <span className="row-body"><span className="row-title">Empréstimo bancário</span><span className="row-sub">{m.bank.sub}</span></span>
            <IconChevron className="row-chevron bd-chev" />
          </Link>
        )}
        <Link className="row bd-link" to={`${BASE}/financas/teto`}>
          <span className="row-body"><span className="row-title">Ajustar teto com o caixa</span></span>
          <IconChevron className="row-chevron bd-chev" />
        </Link>
        <Link className="row bd-link fn-legacy" to={`${BASE}/diretoria/orcamento`}>
          <span className="row-body"><span className="row-title">Pedido de orçamento à diretoria</span></span>
          <IconChevron className="row-chevron" />
        </Link>
      </nav>

      <section className="bd-sec" aria-labelledby="fn-mov">
        <h2 className="kicker-caps" id="fn-mov">Últimas movimentações</h2>
        {m.ledger.length ? (
          <>
            <Ledger rows={m.ledger.slice(0, RECENT_LEDGER)} grouped={false} />
            {/* Fase 9: o extrato completo (com filtros) é a tela Extrato da v2. */}
            {m.ledger.length > RECENT_LEDGER && <Link className="tb-more" to={`${BASE}/extrato`}>Ver extrato completo<IconChevron /></Link>}
          </>
        ) : <p className="fn-empty">Nenhum lançamento ainda.</p>}
      </section>

      <nav aria-label="Atalhos" className="fn-links">
        <Link className="row bd-link" to={`${BASE}/elenco`}>
          <span className="row-body"><span className="row-title">Ver elenco</span></span>
          <IconChevron className="row-chevron bd-chev" />
        </Link>
        <Link className="row bd-link" to={`${BASE}/mercado`}>
          <span className="row-body"><span className="row-title">Ver mercado</span></span>
          <IconChevron className="row-chevron bd-chev" />
        </Link>
      </nav>
      <nav aria-label="Clube" className="fn-links">
        {[["patrocinios", "Patrocínios"], ["estadio", "Estádio e obras"], ["comissao", "Comissão técnica"]].map(([to, t]) => (
          <Link key={to} className="row bd-link" to={`${BASE}/${to}`}><span className="row-body"><span className="row-title">{t}</span></span><IconChevron className="row-chevron bd-chev" /></Link>
        ))}
      </nav>
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(`${BASE}/clube`)}>Voltar ao clube</button></div>
    </div>
  );
}
