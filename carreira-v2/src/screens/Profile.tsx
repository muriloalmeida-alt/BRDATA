// CAP02-T03 — Perfil do jogador (pranchas/05_elenco.png, coluna 2).
// Camisa grande com o overall, nome e posição; "No elenco do <clube>" com
// dados esportivos em linhas simples (sem idade, salário ou gráficos);
// "Contrato e ações do jogador" abre a ficha completa da v2 (fase 7).
// CAMPO-001 (adendo): "Trocar número" escolhe a camisa (número ocupado: os
// dois atletas trocam). NEGOCIAR-001 (06/12): o botão principal é "Negociar
// com o jogador", que abre a folha com Renovar contrato (quando elegível),
// Colocar à venda e Disponível para empréstimo (os fluxos da ficha).
import { useState } from "react";
import type { ProfileModel } from "../domain/squad.ts";
import type { FichaModel } from "../domain/squadplus.ts";
import { MarketGateway } from "../adapters/market.ts";
import { ListSheet } from "./Market.tsx";
import { RenewSheets } from "./SquadPlus.tsx";
import { errText } from "./Tactics.tsx";
import { SquadGateway } from "../adapters/squadplus.ts";
import { Jersey, Wordmark, shirtValue } from "../ui/components.tsx";
import { Sheet } from "../ui/dialog.tsx";
import { FavStar } from "../ui/favstar.tsx";
import { IconBack, IconChevron } from "../ui/icons.tsx";
import { BASE, Link, goBack, goBackTo } from "../ui/router.tsx";
import "./squad.css";
import "./games.css";

const ERRO: Record<string, string> = {
  "partida-em-andamento": "A camisa não muda com a partida em andamento.",
  "numero-invalido": "Escolha um número de 1 a 99.",
};

function ShirtSheet({ m, onClose, onSaved }: { m: ProfileModel; onClose: () => void; onSaved: (msg: string) => void }) {
  const atual = m.player.camisa ?? null;
  const [pick, setPick] = useState<number | null>(atual);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dono = new Map(m.shirts.filter((s) => s.id !== m.player.id).map((s) => [s.camisa, s]));
  const outro = pick != null ? dono.get(pick) : undefined;
  const save = async () => {
    if (pick == null || pick === atual) { onClose(); return; }
    setBusy(true); setErr(null);
    const r = await SquadGateway.setShirt(m.player.id, pick);
    setBusy(false);
    if (!r.ok) { setErr(ERRO[r.motivo || ""] || "Não deu para trocar o número agora. Tente de novo."); return; }
    const t = r.trocadoCom;
    const nome = t ? (m.shirts.find((s) => s.id === t.id)?.short || t.nome) : "";
    onSaved(t ? `${m.short} agora usa a ${r.camisa}; ${nome} ficou com a ${t.camisa}.` : `${m.short} agora usa a camisa ${r.camisa}.`);
  };
  return (
    <Sheet className="tl" labelledBy="sh-t" describedBy="sh-d" onDismiss={busy ? undefined : onClose}>
      <h2 id="sh-t" className="sheet-title">Número da camisa</h2>
      <p id="sh-d" className="wk-sheet-text">{m.short}{atual ? ` usa a ${atual}` : " ainda sem número"}. Números com ponto já têm dono no elenco.</p>
      <div className="sh-grid" role="radiogroup" aria-labelledby="sh-t">
        {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
          const d = dono.get(n);
          return (
            <button key={n} type="button" role="radio" aria-checked={pick === n}
              aria-label={d ? `${n}, usada por ${d.short}` : n === atual ? `${n}, atual` : `${n}, livre`}
              className={`sh-num${pick === n ? " is-on" : ""}${d ? " is-taken" : ""}${n === atual ? " is-mine" : ""}`}
              {...(n === (pick ?? 1) ? { "data-autofocus": true } : {})}
              onClick={() => { setPick(n); setErr(null); }}>{n}</button>
          );
        })}
      </div>
      <p className="sh-note" aria-live="polite">
        {pick == null || pick === atual ? "Toque num número." : outro ? `A ${pick} é de ${outro.short}. Os dois trocam: ${outro.short} fica com a ${atual ?? "próxima livre"}.` : `A ${pick} está livre.`}
      </p>
      {err && <p className="inline-error" role="alert">{err}</p>}
      <button type="button" className="cta" disabled={busy || pick == null || pick === atual} onClick={save}>{busy ? "Salvando…" : outro ? "Trocar os números" : "Usar este número"}</button>
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}

// ---------- Negociar com o jogador (NEGOCIAR-001) ----------
type Deal = "menu" | "renovar" | "vender";
function NegotiateSheet({ m, ficha, onClose, onChanged }: { m: ProfileModel; ficha: FichaModel; onClose: () => void; onChanged: (msg: string | null) => Promise<void> | void }) {
  const [step, setStep] = useState<Deal>("menu");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const p = ficha.player;
  const mercado = ficha.sale.loan; // só elenco principal vai à venda ou ao empréstimo
  const semMercado = p.origin === "loan" ? "Emprestado ao clube: quem negocia é o clube dono." : "Só jogadores do elenco principal.";
  const toggleLoan = async () => {
    if (busy) return;
    const on = !p.loanListed;
    setBusy(true); setErr(null);
    const r = await MarketGateway.loanAvailable(p.id, on);
    setBusy(false);
    if (!r.ok) { setErr(errText(r)); return; }
    await onChanged(on ? `${m.short} está disponível para empréstimo: as propostas chegam na janela, em Mercado → Meus jogadores para empréstimo.` : `${m.short} não está mais disponível para empréstimo.`);
  };
  if (step === "renovar") return <RenewSheets player={p} back="perfil" onClose={onClose} onDone={() => { onChanged(null); }} />;
  if (step === "vender") return <ListSheet player={p} onClose={onClose} onDone={async (t) => { await onChanged(t); onClose(); }} />;
  return (
    <Sheet className="tl" labelledBy="ng-t" describedBy="ng-d" onDismiss={busy ? undefined : onClose}>
      <h2 id="ng-t" className="sheet-title">Negociar com o jogador</h2>
      <p id="ng-d" className="wk-sheet-text">{m.short} · {m.position}</p>
      <nav className="ng-list" aria-label="Negociações">
        <button type="button" className="row ng-row" aria-disabled={!ficha.renew.ok || undefined} data-autofocus
          onClick={() => { if (ficha.renew.ok) setStep("renovar"); }}>
          <span className="row-body"><span className="row-title">Renovar contrato</span><span className="row-sub">{ficha.renew.ok ? "Último ano de contrato: proponha salário e duração." : ficha.renew.why}</span></span>
          {ficha.renew.ok && <IconChevron className="row-chevron" />}
        </button>
        {mercado && ficha.sale.listed
          ? <Link className="row ng-row" to={`${BASE}/mercado/vendas`}>
              <span className="row-body"><span className="row-title">À venda</span><span className="row-sub">Já anunciado. Ver ou retirar o anúncio no Mercado.</span></span>
              <IconChevron className="row-chevron" />
            </Link>
          : <button type="button" className="row ng-row" aria-disabled={!mercado || undefined} onClick={() => { if (mercado) setStep("vender"); }}>
              <span className="row-body"><span className="row-title">Colocar à venda</span><span className="row-sub">{mercado ? "Anuncie com o valor pedido; as propostas chegam no Mercado." : semMercado}</span></span>
              {mercado && <IconChevron className="row-chevron" />}
            </button>}
        <button type="button" role="switch" aria-checked={!!p.loanListed} className="mo-toggle ng-row ng-loan" aria-disabled={!mercado || busy || undefined}
          onClick={() => { if (mercado) toggleLoan(); }}>
          <span className="row-body"><span className="row-title">Disponível para empréstimo</span><span className="row-sub">{mercado ? (p.loanListed ? "Na lista: clubes mandam propostas na janela." : "Clubes em que ele jogaria mandam propostas na janela.") : semMercado}</span></span>
          {mercado && <span className="mo-switch" aria-hidden="true" />}
        </button>
      </nav>
      {err && <p className="inline-error" role="alert">{err}</p>}
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Fechar</button>
    </Sheet>
  );
}

export function Profile({ m, ficha, fav = false, onChanged }: { m: ProfileModel; ficha?: FichaModel | null; fav?: boolean; onChanged?: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [deal, setDeal] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const key = m.facts.filter((f) => f.label === "Overall" || f.label === "Condição" || f.label === "Situação");
  return (
    <div className="pf tl">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--text" onClick={() => goBack(`${BASE}/elenco`)}><IconBack /><span>Voltar</span></button>
        <Wordmark />
        <span />
      </header>

      <div className="pf-hero">
        <Jersey value={shirtValue(m.player)} gk={m.player.group === "G"} size={64} />
        <div className="pf-id">
        <div className="pf-name-row"><h1 className="pf-name">{m.short}</h1>
          <FavStar id={String(m.player.id)} name={m.short} on={fav} onChanged={onChanged} /></div>
        <p className="pf-pos">{m.position}</p>
        <p className="pf-camisa">{m.player.camisa ? `Camisa ${m.player.camisa}` : "Sem número"}
          <button type="button" className="pf-camisa-btn" onClick={() => { setDone(null); setOpen(true); }}>Trocar número</button></p>
        </div>
        {/* AUDITORIA-TELAS-006 (TL-047): overall e condição na identidade. */}
        {key.length > 0 && <dl className="pf-key">{key.map((f) => <div key={f.label}><dt>{f.label}</dt><dd className={f.tone ? `sq-sit--${f.tone}` : undefined}>{f.value}</dd></div>)}</dl>}
        {done && <p className="pf-camisa-ok" role="status">{done}</p>}
      </div>

      <section className="pf-sec" aria-labelledby="pf-club">
        <h2 className="pf-club" id="pf-club">No elenco do {m.clubName}</h2>
        <dl className="pf-facts">
          {m.facts.map((f) => (
            <div key={f.label} className="pf-fact">
              <dt>{f.label}</dt>
              <dd className={f.tone ? `sq-sit--${f.tone}` : undefined}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <Link className="row pf-legacy" to={`${BASE}/elenco/ficha?id=${encodeURIComponent(m.player.id)}`}>
          <span className="row-body"><span className="row-title">Contrato e ações do jogador</span><span className="row-sub">Ficha completa, renovar, conversar, comparar e mais</span></span>
          <IconChevron className="row-chevron" />
        </Link>
      </section>

      {deal && ficha && <NegotiateSheet m={m} ficha={ficha} onClose={() => setDeal(false)} onChanged={async (msg) => { if (msg) setDone(msg); await onChanged?.(); }} />}
      {open && <ShirtSheet m={m} onClose={() => setOpen(false)} onSaved={async (msg) => { setOpen(false); setDone(msg); await onChanged?.(); }} />}

      <div className="pf-foot">
        {ficha
          ? <button type="button" className="cta" onClick={() => { setDone(null); setDeal(true); }}>Negociar com o jogador</button>
          : <Link className="cta" to={`${BASE}/escalacao`}>Ver escalação</Link>}
        <button type="button" className="link-back" onClick={() => goBackTo(`${BASE}/elenco`)}>Voltar ao elenco</button>
      </div>
    </div>
  );
}
