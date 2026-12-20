// BANCO-001 (06/12/2026) — /financas/banco: empréstimo bancário para clube
// sem dinheiro (regras B1–B10, motor/banco.js). Com empréstimo ativo:
// parcelas, saldo devedor e "Quitar agora". Sem ele: a oferta do banco
// (valor entre o mínimo e o máximo, prazo de 12/24/36 meses), a prévia com
// parcela, juros e total, e a confirmação numa folha.
import { useCallback, useState } from "react";
import { MoreGateway } from "../adapters/more.ts";
import { bankPreview, bankWhy, pct, type BankInfo } from "../domain/bank.ts";
import { moneyShort } from "../domain/home.ts";
import { Sheet } from "../ui/dialog.tsx";
import { BASE, goBackTo } from "../ui/router.tsx";
import { Rows, Status } from "./Market.tsx";
import { Head, Loading, errText, useRead } from "./Tactics.tsx";
import "./week.css";
import "./prep.css";
import "./squadplus.css";
import "./market.css";

const msgOf = (r: { motivo?: string; mensagem?: string }) => r.mensagem || errText(r);

export function BankScreen({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const load = useCallback(() => MoreGateway.bank(), []);
  const [data, reload] = useRead<BankInfo>(load);
  const [mil, setMil] = useState("");
  const [meses, setMeses] = useState(24);
  const [ask, setAsk] = useState<null | "contratar" | "quitar">(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const back = `${BASE}/financas`;
  return (
    <div className="wk pr tl">
      <Head ctx="Finanças" back={back} />
      <h1 className="screen-title">Empréstimo bancário</h1>
      <span className="tb-bar" aria-hidden="true" />
      <p className="screen-sub">Dinheiro agora, pago em parcelas mensais com juros.</p>
      <Loading data={data}>{() => {
        const d = data as BankInfo;
        const done = async (r: { ok: boolean; motivo?: string; mensagem?: string }, ok: string) => {
          setBusy(false); setAsk(null);
          if (!r.ok) { setErr(msgOf(r)); reload(); return; }
          setMsg(ok); setMil(""); reload(); await onChanged();
        };
        if (d.ativo) {
          const e = d.ativo, faltam = e.meses - e.pagas;
          const quitar = async () => {
            if (busy) return;
            setBusy(true); setErr(null); setMsg(null);
            const r = await MoreGateway.payOffBankLoan();
            await done(r, r.ok ? `Empréstimo quitado por ${moneyShort(r.valor)}.` : "");
          };
          return (<>
            <section className="wk-sec" aria-labelledby="bk-a"><h2 className="kicker-caps" id="bk-a">Seu empréstimo</h2>
              <dl className="mk-vs"><div><dt>Saldo devedor</dt><dd>{moneyShort(d.saldo)}</dd></div><div><dt>Parcela mensal</dt><dd>{moneyShort(e.parcela)}</dd></div></dl>
              <Rows rows={[{ label: "Valor recebido", value: moneyShort(e.valor) }, { label: "Juros", value: `${pct(e.taxa)} ao mês` },
                { label: "Parcela mensal", value: moneyShort(e.parcela) }, { label: "Parcelas pagas", value: `${e.pagas} de ${e.meses}` },
                { label: "Saldo para quitar hoje", value: moneyShort(d.saldo) }]} />
              <p className="wk-note">A parcela sai no fechamento de cada mês, mesmo com o caixa no vermelho. Quitar agora paga o saldo devedor, sem os juros das {faltam} {faltam === 1 ? "parcela que falta" : "parcelas que faltam"}. Enquanto o empréstimo existir, o dinheiro do banco não conta para contratar jogadores.</p>
            </section>
            <div className="cal-foot"><Status msg={msg} err={err} />
              <button type="button" className="cta" aria-disabled={busy || undefined} onClick={() => { setErr(null); setAsk("quitar"); }}>Quitar agora</button>
              <button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button>
            </div>
            {ask === "quitar" && (
              <Sheet className="tl" alert labelledBy="bk-q" describedBy="bk-qd" onDismiss={busy ? undefined : () => setAsk(null)}>
                <h2 id="bk-q" className="sheet-title">Quitar o empréstimo?</h2>
                <p id="bk-qd" className="wk-sheet-text">Saem {moneyShort(d.saldo)} do caixa agora (hoje com {moneyShort(d.caixa)}) e as parcelas acabam.</p>
                <button type="button" className="cta" aria-disabled={busy || undefined} onClick={quitar}>{busy ? "Quitando…" : `Quitar por ${moneyShort(d.saldo)}`}</button>
                <button type="button" className="text-btn" data-autofocus disabled={busy} onClick={() => setAsk(null)}>Cancelar</button>
              </Sheet>
            )}
          </>);
        }
        if (!d.pode) return (<>
          <section className="wk-sec" aria-labelledby="bk-n"><h2 className="kicker-caps" id="bk-n">Sem oferta agora</h2>
            <p className="wk-note">{bankWhy(d, moneyShort)}</p>
            <Rows rows={[{ label: "Caixa", value: moneyShort(d.caixa) }]} />
          </section>
          <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button></div>
        </>);
        const min = d.minimo || 0, max = d.maximo || 0, passo = d.passo || 100_000;
        const valor = mil.trim() ? Math.round(Number(mil.replace(",", ".")) * 1000) : 0;
        const fora = !valor ? "Digite o valor." : valor < min || valor > max ? `Escolha entre ${moneyShort(min)} e ${moneyShort(max)}.` : valor % passo ? `Use passos de ${moneyShort(passo)}.` : null;
        const p = !fora ? bankPreview(d, valor, meses) : null;
        const contratar = async () => {
          if (busy || !p) return;
          setBusy(true); setErr(null); setMsg(null);
          const r = await MoreGateway.takeBankLoan(valor, meses);
          await done(r, r.ok ? `${moneyShort(r.valor)} no caixa. ${r.meses} parcelas de ${moneyShort(r.parcela)} a partir do próximo mês.` : "");
        };
        return (<>
          <section className="wk-sec" aria-labelledby="bk-o"><h2 className="kicker-caps" id="bk-o">Oferta do banco</h2>
            <Rows rows={[{ label: "Caixa hoje", value: moneyShort(d.caixa) }, { label: "Juros", value: `${pct(d.taxa || 0)} ao mês` },
              { label: "Valor", value: `${moneyShort(min)} a ${moneyShort(max)}` }]} />
            <p className="wk-note">{d.caixa < 0 ? "Com o caixa no vermelho o juro é maior, e o mínimo cobre o negativo. " : ""}O limite é 20% da receita anual do clube. Um empréstimo por vez; dá para quitar antes. O dinheiro do banco não conta para contratar jogadores.</p>
          </section>
          <section className="wk-sec pr-pad" aria-labelledby="bk-v"><h2 className="kicker-caps" id="bk-v">Seu pedido</h2>
            <label className="pr-label" htmlFor="bk-mil">Valor (em mil reais)</label>
            <input id="bk-mil" className="pr-input" type="number" inputMode="numeric" min={min / 1000} max={max / 1000} step={passo / 1000} value={mil} onChange={(e) => setMil(e.target.value)} placeholder={`${min / 1000} a ${max / 1000}`} />
            <span className="pr-label" id="bk-m">Prazo</span>
            <div className="pr-seg" role="radiogroup" aria-labelledby="bk-m">
              {d.prazos.map((m) => <button key={m} type="button" role="radio" aria-checked={meses === m} className={`pr-seg-btn${meses === m ? " is-on" : ""}`} onClick={() => setMeses(m)}>{m} meses</button>)}
            </div>
          </section>
          {p && (
            <section className="wk-sec" aria-labelledby="bk-p"><h2 className="kicker-caps" id="bk-p">Como fica</h2>
              <Rows rows={[{ label: "Parcela mensal", value: moneyShort(p.parcela) }, { label: "Juros no total", value: moneyShort(p.juros) },
                { label: "Total a pagar", value: moneyShort(p.total) }, { label: "Caixa depois", value: moneyShort(p.caixaDepois), tone: "pos" }]} />
            </section>
          )}
          <div className="cal-foot"><Status msg={msg} err={err} />
            {fora && mil.trim() && <p className="sp-why">{fora}</p>}
            <button type="button" className="cta" aria-disabled={busy || !p || undefined} onClick={() => { if (p) { setErr(null); setAsk("contratar"); } }}>Pedir empréstimo</button>
            <button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button>
          </div>
          {ask === "contratar" && p && (
            <Sheet className="tl" alert labelledBy="bk-c" describedBy="bk-cd" onDismiss={busy ? undefined : () => setAsk(null)}>
              <h2 id="bk-c" className="sheet-title">Confirmar o empréstimo?</h2>
              <p id="bk-cd" className="wk-sheet-text">Entram {moneyShort(valor)} no caixa agora. Você paga {meses} parcelas de {moneyShort(p.parcela)} ({moneyShort(p.total)} no total, {moneyShort(p.juros)} de juros).</p>
              <button type="button" className="cta" aria-disabled={busy || undefined} onClick={contratar}>{busy ? "Contratando…" : "Confirmar"}</button>
              <button type="button" className="text-btn" data-autofocus disabled={busy} onClick={() => setAsk(null)}>Cancelar</button>
            </Sheet>
          )}
        </>);
      }}</Loading>
    </div>
  );
}
