// Fase 10 (plano de independência) — aba Mais pela v2:
// - /carreira/conquistas: Conquistas (sem prancha nova; as do jogo);
// - /carreira/ranking (?aba=amigos): Ranking e convite (CAP07-N02, complemento 44 col. 1-2);
// - /carreira/loja e /loja/historico: Loja e histórico (CAP07-N03, 44 col. 3 e 45 col. 1);
// - /carreira/configuracoes e /configuracoes/perfil: Configurações e Editar perfil (CAP07-N01, 43 col. 3);
// - /carreira/ajuda: Central de ajuda (CAP07-T03, 45 col. 3);
// - /carreira/saves: Saves (CAP07-T02).
import { useCallback, useEffect, useState } from "react";
import { MoreGateway, PushGateway, pushSupported, type Account, type Achievement, type BoostItem, type Package, type PurchaseTx, type RankEntry } from "../adapters/more.ts";
import type { Res } from "../adapters/prep.ts";
import { moneyShort, roundsOf } from "../domain/home.ts";
import type { Career } from "../domain/types.ts";
import { wageCapPreview, type WageCapInfo, type WageCapMode } from "../domain/wagecap.ts";
import { verbaOptions, verbaWhy, type VerbaInfo } from "../domain/verba.ts";
import { Sheet } from "../ui/dialog.tsx";
import { IconChevron } from "../ui/icons.tsx";
import { BASE, goBackTo, navigate } from "../ui/router.tsx";
import { shareAchievement } from "../ui/share.ts";
import { OFFLINE_TEXT, useOnline } from "../ui/online.ts";
import { CareerGateway } from "../adapters/gateways.ts";
import { NavRow, Rows, Status } from "./Market.tsx";
import { Head, Loading, errText, useRead } from "./Tactics.tsx";
import "./home.css";
import "./calendar.css";
import "./week.css";
import "./prep.css";
import "./squadplus.css";
import "./market.css";
import "./games.css";

const MAIS = `${BASE}/mais`;
const msgOf = (r: { motivo?: string; mensagem?: string }) => r.mensagem || errText(r);
function Foot({ back = MAIS, label = "Voltar", children }: { back?: string; label?: string; children?: React.ReactNode }) {
  return <div className="cal-foot">{children}<button type="button" className="link-back" onClick={() => goBackTo(back)}>{label}</button></div>;
}
function useAccount() {
  const load = useCallback(async (): Promise<Res<Account>> => { const a = await MoreGateway.account(); return a ? { ok: true, ...a } : { ok: false, motivo: "sessao" }; }, []);
  return useRead<Account>(load);
}
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- Conquistas ----------
const TIER: Record<string, string> = { gold: "Ouro", silver: "Prata", bronze: "Bronze" };
export function AchievementsScreen() {
  const load = useCallback(() => MoreGateway.achievements(), []);
  const [data] = useRead<{ categorias: Record<string, string>; lista: Achievement[] }>(load);
  const [cat, setCat] = useState("todas");
  const [open, setOpen] = useState<Achievement | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="wk pr tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Conquistas</h1>
      <Loading data={data}>{() => {
        const d = data as { categorias: Record<string, string>; lista: Achievement[] };
        const done = d.lista.filter((a) => a.desbloqueadaEm).length;
        const next = d.lista.find((a) => !a.desbloqueadaEm);
        const list = d.lista.filter((a) => cat === "todas" || a.categoria === cat);
        return (<>
          <p className="screen-sub">{done} de {d.lista.length} conquistas desbloqueadas.</p>
          {next && <p className="wk-note pr-pad">Próxima: {next.icone} {next.titulo}{next.meta > 1 ? `, faltam ${next.meta - next.progresso}` : ""}.</p>}
          <div className="pr-seg cl-filters" role="radiogroup" aria-label="Categoria">
            {[["todas", "Todas"], ...Object.entries(d.categorias)].map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={cat === id} className={`pr-seg-btn${cat === id ? " is-on" : ""}`} onClick={() => setCat(id)}>{l}</button>)}
          </div>
          <section className="wk-sec"><div className="mo-badges">
            {list.map((a) => (
              <button key={a.id} type="button" className={`mo-badge${a.desbloqueadaEm ? ` is-${a.nivel}` : " is-locked"}`} onClick={() => setOpen(a)}>
                <span className="mo-badge-ico" aria-hidden="true">{a.icone}</span><b>{a.titulo}</b>
                <small>{a.desbloqueadaEm ? TIER[a.nivel] : `${a.progresso}/${a.meta}`}</small>
              </button>
            ))}
          </div></section>
          <Foot><Status msg={msg} /></Foot>
          {open && (
            <Sheet className="tl" labelledBy="ac-t" onDismiss={() => setOpen(null)}>
              <h2 id="ac-t" className="sheet-title">{open.icone} {open.titulo}</h2>
              <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
              <p className="wk-sheet-text">{open.descricao}</p>
              <Rows rows={[{ label: "Categoria", value: d.categorias[open.categoria] || open.categoria }, { label: "Nível", value: TIER[open.nivel] }, open.desbloqueadaEm
                ? { label: "Desbloqueada em", value: new Date(open.desbloqueadaEm).toLocaleDateString("pt-BR") } : { label: "Progresso", value: `${open.progresso} / ${open.meta}` }]} />
              {open.desbloqueadaEm && <button type="button" className="cta sp-sheet-cta" onClick={async () => { const r = await shareAchievement(open); setOpen(null); if (r === "downloaded") setMsg("Imagem baixada: compartilhe pela sua galeria."); if (r === "failed") setMsg("Não deu pra gerar a imagem agora."); }}>Compartilhar</button>}
              <button type="button" className="text-btn" onClick={() => setOpen(null)}>Fechar</button>
            </Sheet>
          )}
        </>);
      }}</Loading>
    </div>
  );
}

// ---------- Ranking ----------
export function RankingScreen({ tab }: { tab: "all" | "friends" }) {
  const [acc] = useAccount();
  const load = useCallback(() => MoreGateway.ranking(tab), [tab]);
  const [data, reload] = useRead<{ entries: RankEntry[]; own?: RankEntry }>(load);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const me = acc && acc !== "erro" ? acc : null;
  const on = useOnline();
  const invite = async () => {
    if (!me?.friendCode) return;
    const url = `${location.origin}/?convite=${encodeURIComponent(me.friendCode)}`;
    const text = "Entra no Modo Técnico comigo! Usa meu link pra a gente virar amigo no Ranking:";
    try { if (navigator.share) { await navigator.share({ title: "Touchline — Modo Carreira", text, url }); return; } } catch (e) { if ((e as Error).name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); setMsg("Link de convite copiado."); } catch { setErr("Não deu pra copiar o link agora."); }
  };
  const add = async () => {
    if (!code.trim() || busy) return;
    setBusy(true); setErr(null); setMsg(null);
    const r = await MoreGateway.addFriend(code.trim().toUpperCase());
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setCode(""); setMsg("Amigo adicionado!"); if (tab === "friends") reload();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Ranking</h1>
      {!on && <p className="wk-note pr-pad mo-offline" role="status">{OFFLINE_TEXT.ranking}</p>}
      <div className="pr-tabs sp-tabs2" role="tablist" aria-label="Ranking">
        {([["all", "Todos"], ["friends", "Amigos"]] as const).map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={`pr-tab${tab === t ? " is-on" : ""}`} onClick={() => navigate(`${BASE}/ranking${t === "friends" ? "?aba=amigos" : ""}`, { replace: true })}>{l}</button>)}
      </div>
      <Loading data={data}>{() => {
        const d = data as { entries: RankEntry[]; own?: RankEntry };
        const entries = d.entries.slice();
        let mine = me ? entries.findIndex((e) => String(e.userId) === me.id) : -1;
        if (mine < 0 && d.own) { entries.push(d.own); mine = entries.length - 1; }
        return (
          <section className="wk-sec" role="tabpanel">
            {entries.length ? entries.map((e, i) => (
              <div key={`${e.userId}-${i}`} className={`mo-rank${i === mine ? " is-me" : ""}`}>
                <span className="mo-rank-pos">{i + 1}º</span>
                <span className="mo-rank-name"><b>{e.managerName}{i === mine ? " (você)" : ""}</b>{e.clubName && <small>{e.clubName}</small>}</span>
                <span className="mo-rank-pts">{e.score.toLocaleString("pt-BR")}</span>
              </div>
            )) : <p className="wk-note">{tab === "friends" ? "Adicione amigos pra comparar o ranking com eles." : "Ninguém publicou placar ainda."}</p>}
            <p className="wk-note">Pontos: pontos no campeonato × 10, conquistas × 50 e saldo de gols × 2.</p>
          </section>
        );
      }}</Loading>
      <section className="wk-sec pr-pad" aria-labelledby="rk-a"><h2 className="kicker-caps" id="rk-a">Amigos</h2>
        {me?.friendCode && <Rows rows={[{ label: "Seu código", value: me.friendCode }]} />}
        <label className="pr-label" htmlFor="rk-c">Código do amigo</label>
        <div className="sq-tools mo-add"><input id="rk-c" className="pr-input sq-search" value={code} maxLength={12} autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
          <button type="button" className="state-btn sq-filter" disabled={busy || !code.trim() || !on} onClick={add}>Adicionar</button></div>
      </section>
      <Foot><Status msg={msg} err={err} /><button type="button" className="cta" aria-disabled={!me?.friendCode || undefined} onClick={invite}>Convidar amigo</button></Foot>
    </div>
  );
}

// ---------- Loja ----------
// Volta do Checkout Pro (fase 11: o Mercado Pago devolve para /loja):
// mesmas mensagens de LOJA_STATUS_LABELS (carreira.js). O saldo só muda
// pelo webhook confirmado no servidor; aqui só se relê a conta.
const PAY_STATUS: Record<string, { text: string; ok: boolean }> = {
  approved: { text: "Pagamento aprovado! Seus Créditos BR já devem estar disponíveis.", ok: true },
  pending: { text: "Pagamento pendente: assim que for confirmado (no Pix pode levar alguns instantes), os créditos aparecem sozinhos.", ok: false },
  in_process: { text: "Pagamento em análise: vamos confirmar e creditar automaticamente assim que possível.", ok: false },
  rejected: { text: "Pagamento não aprovado. Você pode tentar de novo com outro cartão ou pelo Pix.", ok: false },
};
function readPaymentReturn(): string | null {
  try {
    const p = new URLSearchParams(location.search);
    const status = p.get("collection_status") || p.get("status");
    if (!status) return null;
    ["collection_status", "status", "payment_id", "collection_id", "external_reference", "payment_type", "merchant_order_id", "preference_id", "site_id", "processing_mode"].forEach((k) => p.delete(k));
    history.replaceState(history.state, "", location.pathname + (p.toString() ? `?${p}` : "") + location.hash);
    return status;
  } catch { return null; }
}
export function ShopScreen({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const [acc, reloadAcc] = useAccount();
  const [payment] = useState(readPaymentReturn);
  useEffect(() => { if (payment === "approved") { const t = setTimeout(reloadAcc, 4000); return () => clearTimeout(t); } }, [payment, reloadAcc]);
  const load = useCallback(() => MoreGateway.shop(), []);
  const [data, reload] = useRead<{ pacotes: Package[]; itens: BoostItem[]; categorias: Record<string, string>; historico: PurchaseTx[] }>(load);
  const [ask, setAsk] = useState<null | { kind: "package"; item: Package } | { kind: "boost"; item: BoostItem }>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const credits = acc && acc !== "erro" ? acc.creditsBR || 0 : 0;
  const on = useOnline();
  const confirm = async () => {
    if (!ask || busy || !on) return;
    setBusy(true); setErr(null); setMsg(null);
    if (ask.kind === "package") {
      const r = await MoreGateway.checkout(ask.item.id);
      if (r.ok) { location.href = r.checkoutUrl; return; } // Checkout Pro do Mercado Pago, como a versão anterior
      setBusy(false); setAsk(null); setErr(msgOf(r)); return;
    }
    const r = await MoreGateway.buy(ask.item.id);
    setBusy(false); setAsk(null);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setMsg(`${ask.item.name}: ${r.efeito}.`); reloadAcc(); reload(); await onChanged();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Loja</h1>
      {!on && <p className="wk-note pr-pad mo-offline" role="status">{OFFLINE_TEXT.shop}</p>}
      {payment && <p className={payment === "approved" ? "pr-ok mo-pay" : "wk-note pr-pad mo-pay"} role="status">{(PAY_STATUS[payment] || { text: "Pagamento em processamento: vamos confirmar o status assim que possível." }).text}</p>}
      <Loading data={data}>{() => {
        const d = data as { pacotes: Package[]; itens: BoostItem[]; categorias: Record<string, string> };
        return (<>
          <section className="wk-sec" aria-labelledby="lj-s"><h2 className="kicker-caps" id="lj-s">Seu saldo</h2><p className="mk-big">{credits.toLocaleString("pt-BR")} créditos</p></section>
          <section className="wk-sec" aria-labelledby="lj-p"><h2 className="kicker-caps" id="lj-p">Pacotes de créditos</h2>
            <p className="wk-note">Créditos BR compram conveniência e cosméticos. Nenhum pacote aumenta atributos de jogador.</p>
            {d.pacotes.map((p) => (
              <div key={p.id} className="mo-item"><span className="row-body"><span className="row-title">{p.name}{p.featured ? " · melhor valor" : ""}</span><span className="row-sub">{p.totalCoins.toLocaleString("pt-BR")} créditos{p.bonusPct ? ` (+${p.bonusPct}% de bônus)` : ""}</span></span>
                <button type="button" className="state-btn" disabled={!on} onClick={() => setAsk({ kind: "package", item: p })}>{brl(p.priceBRL)}</button></div>
            ))}
          </section>
          {Object.entries(d.categorias).map(([cat, label]) => (
            <section key={cat} className="wk-sec" aria-labelledby={`lj-${cat}`}><h2 className="kicker-caps" id={`lj-${cat}`}>Itens com créditos · {label.toLowerCase()}</h2>
              {d.itens.filter((i) => i.category === cat).map((i) => (
                <div key={i.id} className="mo-item"><span className="row-body"><span className="row-title">{i.icon} {i.name}</span><span className="row-sub">{i.desc} · {i.duration.toLowerCase()}</span></span>
                  <button type="button" className="state-btn" disabled={!on} onClick={() => setAsk({ kind: "boost", item: i })}>{i.priceCredits} créditos</button></div>
              ))}
            </section>
          ))}
          <nav className="wk-sec" aria-label="Mais"><NavRow to={`${BASE}/loja/historico`} title="Histórico de compras" /></nav>
        </>);
      }}</Loading>
      <Foot><Status msg={msg} err={err} /></Foot>
      {ask && (
        <Sheet className="tl" labelledBy="lj-t" onDismiss={busy ? undefined : () => setAsk(null)}>
          <h2 id="lj-t" className="sheet-title">{ask.item.name}</h2>
          <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
          {ask.kind === "package" ? (<>
            <Rows rows={[{ label: "Créditos", value: ask.item.totalCoins.toLocaleString("pt-BR") }, { label: "Preço", value: brl(ask.item.priceBRL) }, { label: "Pagamento", value: "Mercado Pago (cartão ou Pix)" }]} />
            <p className="wk-sheet-text">Você vai para uma página segura do Mercado Pago. Os créditos entram na conta quando o pagamento for aprovado.</p>
          </>) : (<>
            <p className="wk-sheet-text">{ask.item.desc}</p>
            <Rows rows={[{ label: "Preço", value: `${ask.item.priceCredits} créditos` }, { label: "Seu saldo", value: `${credits.toLocaleString("pt-BR")} créditos` }]} />
            <p className="wk-sheet-text">{credits >= ask.item.priceCredits ? "O valor sai do seu saldo na hora, e o efeito é aplicado direto na carreira." : "Saldo insuficiente: compre um pacote de créditos primeiro."}</p>
          </>)}
          <button type="button" className="cta sp-sheet-cta" aria-disabled={busy || (ask.kind === "boost" && credits < ask.item.priceCredits) || undefined}
            onClick={() => { if (ask.kind === "boost" && credits < ask.item.priceCredits) return; confirm(); }}>{busy ? "…" : ask.kind === "package" ? `Pagar ${brl(ask.item.priceBRL)}` : `Comprar por ${ask.item.priceCredits} créditos`}</button>
          <button type="button" className="text-btn" disabled={busy} onClick={() => setAsk(null)}>Cancelar</button>
        </Sheet>
      )}
    </div>
  );
}
export function PurchaseHistoryScreen() {
  const load = useCallback(() => MoreGateway.shop(), []);
  const [data] = useRead<{ historico: PurchaseTx[] }>(load);
  const back = `${BASE}/loja`;
  return (
    <div className="wk pr tl">
      <Head ctx="Loja" back={back} />
      <h1 className="screen-title">Histórico de compras</h1>
      <Loading data={data}>{() => {
        const list = (data as { historico: PurchaseTx[] }).historico;
        return list.length ? (
          <section className="wk-sec" aria-labelledby="hc-t"><h2 className="kicker-caps" id="hc-t">Histórico de compras</h2>
            <dl className="wk-list">{list.map((t, i) => <div key={i} className="wk-item"><dt>{t.icon} {t.name}<small className="mo-sub">{new Date(t.ts).toLocaleDateString("pt-BR")}{t.detail ? ` · ${t.detail}` : ""}</small></dt><dd className={t.valueType === "credit" ? "is-pos" : undefined}>{t.valueLabel || ""}</dd></div>)}</dl>
          </section>
        ) : <p className="wk-note pr-pad">Nenhuma compra ou recompensa usada ainda. Itens da loja e recompensas do login diário aparecem aqui.</p>;
      }}</Loading>
      <Foot back={back} label="Voltar à loja" />
    </div>
  );
}

// ---------- Configurações ----------
function Toggle({ label, on, disabled, onClick }: { label: string; on: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} className="mo-toggle" disabled={disabled} onClick={onClick}><span>{label}</span><span className="mo-switch" aria-hidden="true" /></button>;
}
export function SettingsScreen({ career }: { career: Career }) {
  const [acc, reloadAcc] = useAccount();
  const load = useCallback(() => MoreGateway.prefs(), []);
  const [prefs, reload] = useRead<{ notificacoes: Record<string, boolean>; som: boolean; reputacao: number }>(load);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const act = async (p: Promise<Res>, ok: string, after?: () => void) => {
    setBusy(true); setErr(null); setMsg(null);
    const r = await p;
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setMsg(ok); after?.();
  };
  const me = acc && acc !== "erro" ? acc : null;
  return (
    <div className="wk pr tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Configurações</h1>
      <p className="screen-sub">{me ? `${me.name}${me.createdAt ? ` · treinador desde ${new Date(me.createdAt).getFullYear()}` : ""}` : "Conta e preferências."}</p>
      <Loading data={prefs}>{() => {
        const p = prefs as { notificacoes: Record<string, boolean>; som: boolean; reputacao: number };
        const push = !!me?.pushEnabled;
        return (<>
          <nav className="wk-sec" aria-labelledby="cf-j"><h2 className="kicker-caps" id="cf-j">Jogo</h2>
            <NavRow to={`${BASE}/clube`} title="Clube atual" sub={career.clubName} />
            <NavRow to={`${BASE}/saves`} title="Saves" sub="Carreira atual · reiniciar" />
          </nav>
          <section className="wk-sec" aria-labelledby="cf-n"><h2 className="kicker-caps" id="cf-n">Notificações do jogo</h2>
            {([["partida", "Lembrete de partida"], ["loja", "Recompensas e ofertas"], ["lesao", "Alertas de lesão"]] as const).map(([k, l]) =>
              <Toggle key={k} label={l} on={!!p.notificacoes[k]} disabled={busy} onClick={() => act(MoreGateway.toggleNotice(k), `${l}: ${p.notificacoes[k] ? "desligado" : "ligado"}.`, reload)} />)}
          </section>
          <section className="wk-sec" aria-labelledby="cf-p"><h2 className="kicker-caps" id="cf-p">Notificações push</h2>
            <p className="wk-note">{pushSupported() ? "Um lembrete se você estiver perto de perder sua sequência de login diário, mesmo com o app fechado." : "Seu navegador não suporta notificações push."}</p>
            <Toggle label="Ativar notificações push" on={push} disabled={busy || !pushSupported()} onClick={() => act(push ? PushGateway.disable() : PushGateway.enable(), push ? "Notificações desativadas." : "Notificações ativadas.", reloadAcc)} />
            {push && <button type="button" className="row pr-row" disabled={busy} onClick={() => act(PushGateway.test(), "Notificação de teste enviada: deve chegar em alguns segundos.")}><span className="row-body"><span className="row-title">Enviar notificação de teste</span></span><IconChevron className="row-chevron" /></button>}
          </section>
          <section className="wk-sec" aria-labelledby="cf-a"><h2 className="kicker-caps" id="cf-a">Áudio</h2>
            <p className="wk-note">Apito, som de gol e torcida durante a partida ao vivo.</p>
            <Toggle label="Efeitos sonoros" on={p.som} disabled={busy} onClick={() => act(MoreGateway.setSound(!p.som), p.som ? "Efeitos sonoros desligados." : "Efeitos sonoros ligados.", reload)} />
          </section>
          <nav className="wk-sec" aria-labelledby="cf-c"><h2 className="kicker-caps" id="cf-c">Conta</h2>
            <NavRow to={`${BASE}/configuracoes/perfil`} title="Editar perfil" sub={me ? me.name : null} />
            <NavRow to={`${BASE}/loja/historico`} title="Histórico de compras" />
            <NavRow to={`${BASE}/ajuda`} title="Central de ajuda" />
            <a className="row pr-row" href="/privacidade.html" target="_blank" rel="noopener"><span className="row-body"><span className="row-title">Privacidade e dados</span><span className="row-sub">Abre em outra aba</span></span><IconChevron className="row-chevron" /></a>
          </nav>
        </>);
      }}</Loading>
      <Foot><Status msg={msg} err={err} /></Foot>
    </div>
  );
}
export function EditProfileScreen() {
  const [acc] = useAccount();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const back = `${BASE}/configuracoes`;
  useEffect(() => { if (name == null && acc && acc !== "erro") setName(acc.name); }, [acc, name]);
  const save = async () => {
    if (busy) return;
    if (!(name || "").trim()) { setErr("O nome não pode ficar vazio."); return; }
    setBusy(true); setErr(null);
    const r = await MoreGateway.saveName(name!.trim());
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setSaved(`Nome salvo como "${r.nome}".`);
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Perfil" back={back} />
      <h1 className="screen-title">Editar perfil</h1>
      <Loading data={acc}>{() => (
        <section className="wk-sec pr-pad">
          <label className="pr-label" htmlFor="ep-n">Nome do treinador</label>
          <input id="ep-n" className="pr-input" value={name || ""} maxLength={60} onChange={(e) => { setName(e.target.value); setSaved(null); }} />
          {acc && acc !== "erro" && acc.email && <p className="mk-hint">Conta: {acc.email.replace(/^(.).*(@.*)$/, "$1•••$2")}</p>}
        </section>
      )}</Loading>
      <div className="cal-foot"><Status msg={saved} err={err} />
        <button type="button" className="cta" aria-disabled={busy || undefined} onClick={save}>{busy ? "Salvando…" : "Salvar"}</button>
        <button type="button" className="link-back" disabled={busy} onClick={() => goBackTo(back)}>Cancelar</button>
      </div>
    </div>
  );
}

// ---------- Central de ajuda ----------
// As mesmas perguntas de #helpCenterOverlay (carreira.html).
const FAQ: [string, string][] = [
  ["Como funciona a fadiga do elenco?", "A fadiga sobe com treinos e partidas e desce com descanso. Acima de 80% aumenta bastante o risco de lesão — veja a condição de cada jogador em Elenco → Evolução e condição."],
  ["Preciso gastar dinheiro real pra jogar?", "Não. Jogar é 100% de graça — a Loja é opcional, e nenhum item dela dá vantagem competitiva (só conveniência e cosméticos)."],
  ["Como funciona a cor dinâmica do clube?", "O app usa a cor oficial do seu clube pra pintar botões e destaques em toda tela — muda sozinho quando você troca de time."],
  ["Perdi meu progresso, o que fazer?", "Seu progresso é salvo automaticamente na sua conta a cada ação — se sumiu, confira se entrou com o mesmo e-mail de sempre."],
];
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function HelpScreen() {
  const [q, setQ] = useState("");
  const list = FAQ.filter(([p, r]) => !q.trim() || fold(p + " " + r).includes(fold(q.trim())));
  return (
    <div className="wk pr tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Ajuda</h1>
      <div className="sq-tools"><label className="sr-only" htmlFor="hp-q">Buscar dúvida</label><input id="hp-q" className="pr-input sq-search" type="search" placeholder="Buscar dúvida ou palavra-chave" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <section className="wk-sec" aria-labelledby="hp-f"><h2 className="kicker-caps" id="hp-f">Perguntas frequentes</h2>
        {list.length ? list.map(([p, r]) => <details key={p} className="mo-faq"><summary>{p}</summary><p>{r}</p></details>) : <p className="wk-note">Nenhuma pergunta com esse termo.</p>}
      </section>
      <nav className="wk-sec" aria-label="Contato"><a className="row pr-row" href="/" target="_blank" rel="noopener"><span className="row-body"><span className="row-title">Contato</span><span className="row-sub">Fale com o suporte pelo site</span></span><IconChevron className="row-chevron" /></a></nav>
      <Foot />
    </div>
  );
}

// ---------- Saves ----------
// OFFLINE-001, etapa 3: exportar, importar e trazer a cópia da conta.
const SAVE_ERR: Record<string, string> = {
  formato: "Este arquivo não é uma carreira do Touchline.",
  versao: "Este arquivo é de uma versão mais nova do jogo. Atualize o app e tente de novo.",
  integridade: "O arquivo está incompleto ou foi alterado. Nada foi substituído.",
  conteudo: "O arquivo não tem uma carreira completa. Nada foi substituído.",
  armazenamento: "Não foi possível salvar no aparelho. Nada foi substituído.",
  "outra-aba": "A carreira está aberta em outra aba. Feche a outra e tente de novo.",
  "sem-copia": "Não há cópia desta conta no servidor.",
  offline: "Sem conexão. Trazer a cópia da conta precisa de internet.",
  sessao: "Sua sessão expirou. Entre de novo para usar a cópia da conta.",
  "outra-conta": "Outra conta está conectada neste navegador. Entre com a conta desta carreira.",
  falha: "Não foi possível falar com o servidor agora. Tente de novo.",
  indisponivel: "Este navegador não guarda a carreira no aparelho.",
};
type Replace = { from: "arquivo" | "conta" | "aparelho"; clube?: string; temporada?: number; rodada?: number; save?: Career };
function BackupSection({ career, local }: { career: Career; local: boolean }) {
  const on = useOnline();
  const [copia, setCopia] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [rep, setRep] = useState<Replace | null>(null);
  useEffect(() => { CareerGateway.backupState().then(setCopia, () => setCopia(null)); }, []);
  const exportar = async () => {
    setErr(null); setMsg(null);
    const f = await CareerGateway.exportFile();
    if (!f) { setErr(SAVE_ERR.indisponivel); return; }
    const url = URL.createObjectURL(new Blob([f.text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg(`Arquivo ${f.name} pronto.`);
  };
  const lerArquivo = async (file: File | undefined) => {
    setErr(null); setMsg(null);
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { setErr(SAVE_ERR.formato); return; }
    const r = CareerGateway.checkFile(await file.text());
    if (!r.ok) { setErr(SAVE_ERR[r.motivo] || SAVE_ERR.formato); return; }
    setRep({ from: "arquivo", clube: r.save.clubName, temporada: r.save.seasonYear, rodada: r.save.currentRound, save: r.save });
  };
  const daConta = async () => {
    setErr(null); setMsg(null); setBusy(true);
    const r = await CareerGateway.serverCopy();
    setBusy(false);
    if (!r.ok) { setErr(SAVE_ERR[r.motivo || ""] || "Não foi possível ler a cópia da conta."); return; }
    if (!r.career) { setErr(SAVE_ERR["sem-copia"]); return; }
    setRep({ from: "conta", clube: r.career.clubName, temporada: r.career.seasonYear, rodada: r.career.currentRound });
  };
  const confirmar = async () => {
    if (!rep || busy) return;
    setBusy(true); setErr(null);
    const r = rep.from === "arquivo" && rep.save ? await CareerGateway.importSave(rep.save)
      : rep.from === "aparelho" ? await CareerGateway.keepDeviceCopy() : await CareerGateway.restoreFromServer();
    setBusy(false);
    if (!r.ok) { setRep(null); setErr(SAVE_ERR[r.motivo || ""] || "Não foi possível substituir a carreira."); return; }
    location.assign(`${BASE}/`); // recarrega: a carreira nova abre do começo, com o motor limpo
  };
  const situacao = local ? "Só neste aparelho (sem conta)" : copia === "em-dia" ? "Em dia"
    : copia === "conflito" ? "Diferente: a conta avançou em outro aparelho" : copia === "pendente" ? "Pendente: vai quando houver internet e sessão" : "—";
  return (<>
    <section className="wk-sec" aria-labelledby="sv-b"><h2 className="kicker-caps" id="sv-b">Backup e restauração</h2>
      <p className="wk-note">A carreira fica salva neste aparelho e pode ser jogada sem internet. Com internet e conta, uma cópia vai para a sua conta.</p>
      <Rows rows={[{ label: "Cópia na conta", value: situacao }]} />
    </section>
    <nav className="wk-sec" aria-label="Salvar e restaurar">
      <button type="button" className="row pr-row" onClick={exportar}><span className="row-body"><span className="row-title">Exportar carreira</span><span className="row-sub">Baixa um arquivo com a carreira deste aparelho</span></span><IconChevron className="row-chevron" /></button>
      <label className="row pr-row sv-file"><span className="row-body"><span className="row-title">Importar arquivo</span><span className="row-sub">Substitui a carreira deste aparelho (pede confirmação)</span></span><IconChevron className="row-chevron" />
        <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { lerArquivo(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {!local && copia === "conflito" && <button type="button" className="row pr-row" aria-disabled={!on || busy || undefined} onClick={() => { if (on && !busy) { setErr(null); setMsg(null); setRep({ from: "aparelho", clube: career.clubName, temporada: career.seasonYear, rodada: career.currentRound }); } }}><span className="row-body"><span className="row-title">Enviar a deste aparelho para a conta</span><span className="row-sub">{on ? "A cópia da conta passa a ser esta" : "Precisa de internet"}</span></span><IconChevron className="row-chevron" /></button>}
      {!local && <button type="button" className="row pr-row" aria-disabled={!on || busy || undefined} onClick={() => { if (on && !busy) daConta(); }}><span className="row-body"><span className="row-title">Trazer a cópia da conta</span><span className="row-sub">{on ? "Usa a carreira guardada no servidor" : "Precisa de internet"}</span></span><IconChevron className="row-chevron" /></button>}
    </nav>
    {(msg || err) && <div className="pr-pad"><Status msg={msg} err={err} /></div>}
    {rep && (
      <Sheet alert className="tl" labelledBy="sv-rt" describedBy="sv-rd" onDismiss={busy ? undefined : () => setRep(null)}>
        <h2 id="sv-rt" className="sheet-title">{rep.from === "aparelho" ? "Substituir a cópia da conta?" : "Substituir a carreira deste aparelho?"}</h2>
        {rep.from === "aparelho"
          ? <p id="sv-rd" className="wk-sheet-text">A cópia da conta, que avançou em outro aparelho, passa a ser a deste ({career.clubName}, rodada {Math.min(career.currentRound, roundsOf(career))}). O progresso feito no outro aparelho deixa de estar na conta.</p>
          : <p id="sv-rd" className="wk-sheet-text">{rep.from === "arquivo" ? "Do arquivo" : "Da sua conta"}: {rep.clube || "carreira"}{rep.temporada ? `, temporada ${rep.temporada}` : ""}{rep.rodada ? `, rodada ${Math.min(rep.rodada, 38)}` : ""}. A carreira atual ({career.clubName}, rodada {Math.min(career.currentRound, roundsOf(career))}) deixa de valer neste aparelho. Exporte antes se quiser guardá-la.</p>}
        <button type="button" className="cta" data-autofocus disabled={busy} onClick={() => setRep(null)}>Manter a atual</button>
        <button type="button" className="text-btn pr-danger-text" disabled={busy} onClick={confirmar}>{busy ? "…" : "Substituir"}</button>
      </Sheet>
    )}
  </>);
}

export function SavesScreen({ career, local = false }: { career: Career; local?: boolean }) {
  const [ask, setAsk] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const last = career.updatedAt ? new Date(career.updatedAt) : null;
  const restart = async () => {
    setBusy(true); setErr(null);
    const r = await MoreGateway.restart();
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    location.assign(`${BASE}/`); // sem carreira, a v2 abre a criação (fase 2)
  };
  return (
    <div className="wk pr sv tl">
      <Head ctx="Mais" back={MAIS} />
      <h1 className="screen-title">Carreira salva</h1>
      <p className="screen-sub">Uma carreira por conta, salva a cada ação neste aparelho.</p>
      <section className="wk-sec" aria-labelledby="sv-c"><h2 className="kicker-caps" id="sv-c">Em uso</h2>
        <div className="sv-card">
          <span className="sv-card-body">
            <b>{career.clubName}</b>
            <span>Temporada {career.seasonYear} · Rodada {Math.min(career.currentRound, roundsOf(career))} · Caixa {moneyShort(career.finances?.cash || 0)}</span>
            {last && <span>Salva em {last.toLocaleDateString("pt-BR")} às {last.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>}
          </span>
          <span className="sv-badge">Ativa</span>
        </div>
      </section>
      <BackupSection career={career} local={local} />
      <section className="wk-sec sv-risk" aria-labelledby="sv-r"><h2 className="kicker-caps" id="sv-r">Recomeçar</h2>
        <button type="button" className="row pr-row pr-danger" onClick={() => setAsk(true)}><span className="row-body"><span className="row-title">Reiniciar carreira</span><span className="row-sub">Apaga esta carreira e começa do zero</span></span><IconChevron className="row-chevron" /></button>
      </section>
      <Foot><Status err={err} /></Foot>
      {ask && (
        <Sheet alert className="tl" labelledBy="sv-t" describedBy="sv-d" onDismiss={busy ? undefined : () => { setAsk(false); setTyped(""); }}>
          <h2 id="sv-t" className="sheet-title">Apagar e reiniciar?</h2>
          <p id="sv-d" className="wk-sheet-text">Isso apaga sua carreira atual no {career.clubName} e começa do zero. Não dá para desfazer. Para confirmar, digite REINICIAR.</p>
          <input className="pr-input" aria-label="Digite REINICIAR para confirmar" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" />
          <button type="button" className="cta" data-autofocus onClick={() => { setAsk(false); setTyped(""); }}>Manter carreira</button>
          <button type="button" className="text-btn pr-danger-text" disabled={busy || typed.trim().toUpperCase() !== "REINICIAR"} onClick={restart}>{busy ? "…" : "Apagar e reiniciar"}</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------- Pedido de orçamento à diretoria (boardRequest) ----------
export function BudgetScreen({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const load = useCallback(() => MoreGateway.budget(), []);
  const [data, reload] = useRead<{ espera: number; decisao: string | null; teto: number; caixa: number; intervalo: number; v7?: boolean }>(load);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<null | { aprovado: boolean; aumentoTeto: number; aporte: number; verbaCompras?: number; motivoTexto: string }>(null);
  const [err, setErr] = useState<string | null>(null);
  const back = `${BASE}/diretoria`;
  const ask = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    const r = await MoreGateway.askBudget();
    setBusy(false);
    if (!r.ok) { setErr(msgOf(r)); return; }
    setRes(r); await onChanged(); reload();
  };
  return (
    <div className="wk pr tl">
      <Head ctx="Diretoria" back={back} />
      <h1 className="screen-title">{res ? (res.aprovado ? "Pedido aprovado." : "Pedido negado.") : "Orçamento da diretoria"}</h1>
      <p className="screen-sub">{res ? "A resposta da diretoria." : "Peça mais teto salarial à diretoria."}</p>
      <Loading data={data}>{() => {
        const d = data as { espera: number; decisao: string | null; teto: number; caixa: number; intervalo: number; v7?: boolean };
        return (<>
          {res && (
            <section className="wk-sec" aria-labelledby="or-r"><h2 className="kicker-caps" id="or-r">Resposta</h2>
              <p className="wk-note cl-lead">{res.motivoTexto}</p>
              {res.aprovado && (res.verbaCompras != null
                ? <><Rows rows={[{ label: "Teto salarial", value: `+${moneyShort(res.aumentoTeto)}` }, { label: "Verba para contratações", value: `+${moneyShort(res.verbaCompras)}`, tone: "pos" }]} />
                  <p className="wk-note" id="or-v7">A diretoria autorizou a verba até o fim da temporada. O caixa não muda: cada contratação continua passando pelo caixa e pela reserva.</p></>
                : <Rows rows={[{ label: "Teto salarial", value: `+${moneyShort(res.aumentoTeto)}` }, { label: "Caixa", value: `+${moneyShort(res.aporte)}`, tone: "pos" }]} />)}
            </section>
          )}
          <section className="wk-sec" aria-labelledby="or-s"><h2 className="kicker-caps" id="or-s">Orçamento atual</h2>
            <Rows rows={[{ label: "Teto salarial", value: moneyShort(d.teto) }, { label: "Caixa", value: moneyShort(d.caixa) }]} />
            {!res && d.decisao && <p className="wk-note">Última resposta: {d.decisao.replace(/^[✅❌]\s*/, "")}</p>}
            <p className="wk-note">Na briga pelo título (G4) ou perto do rebaixamento, a diretoria costuma liberar mais. No meio da tabela, quase sempre nega. Depois de cada resposta, é preciso esperar {d.intervalo} rodadas para pedir de novo.</p>
          </section>
          {d.v7
            ? <nav className="wk-sec" aria-label="Verba da diretoria"><NavRow to={`${BASE}/financas/verba`} title="Verba da diretoria" sub="Dividir os recursos livres entre contratações e folha, sem tirar do caixa" /></nav>
            : <nav className="wk-sec" aria-label="Teto salarial"><NavRow to={`${BASE}/financas/teto`} title="Ajustar teto com o caixa" sub="Sem esperar a diretoria: cada R$ 1 a mais por mês sai 12× do caixa" /></nav>}
          <div className="cal-foot"><Status err={err} />
            {d.espera > 0 && <p className="sp-why">Você pode pedir de novo em {d.espera} {d.espera === 1 ? "rodada" : "rodadas"}.</p>}
            <button type="button" className="cta" aria-disabled={busy || d.espera > 0 || undefined} onClick={() => { if (d.espera <= 0) ask(); }}>{busy ? "Aguardando…" : "Pedir mais orçamento"}</button>
            <button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar à diretoria</button>
          </div>
        </>);
      }}</Loading>
    </div>
  );
}

// ---------- Ajustar teto salarial com o caixa (TETO-CAIXA, 15/11) ----------
export function WageCapScreen({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const load = useCallback(() => MoreGateway.wageCap(), []);
  const [data, reload] = useRead<WageCapInfo>(load);
  const [mode, setMode] = useState<WageCapMode>("up");
  const [mil, setMil] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const back = `${BASE}/financas`;
  return (
    <div className="wk pr tl">
      <Head ctx="Finanças" back={back} />
      <h1 className="screen-title">Teto salarial</h1>
      <Loading data={data}>{() => {
        const d = data as WageCapInfo & { v7?: boolean };
        if (d.v7) return (<>
          <section className="wk-sec" aria-labelledby="tc-v7"><h2 className="kicker-caps" id="tc-v7">Mudou</h2>
            <p className="wk-note cl-lead">O teto não sobe mais com o caixa: a reserva de 12× cobrava os salários duas vezes (eles já saem do caixa todo mês). Agora o teto sobe pela verba da diretoria, sem tirar dinheiro do caixa.</p>
          </section>
          <nav className="wk-sec" aria-label="Verba da diretoria"><NavRow to={`${BASE}/financas/verba`} title="Verba da diretoria" sub="Dividir os recursos livres entre contratações e folha" /></nav>
          <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button></div>
        </>);
        const p = mil.trim() ? wageCapPreview(d, mode, Number(mil.replace(",", "."))) : null;
        const confirm = async () => {
          if (!p || !p.ok || busy) return;
          setBusy(true); setErr(null); setMsg(null);
          const r = await MoreGateway.adjustWageCap(p.delta);
          setBusy(false);
          if (!r.ok) { setErr(msgOf(r)); reload(); return; }
          setMsg(`Teto salarial agora em ${moneyShort(r.teto)} por mês. ${r.movimento < 0 ? `Saíram ${moneyShort(-r.movimento)} do caixa.` : `Voltaram ${moneyShort(r.movimento)} ao caixa.`}`);
          setMil(""); reload(); await onChanged();
        };
        return (<>
          <section className="wk-sec" aria-labelledby="tc-h"><h2 className="kicker-caps" id="tc-h">Hoje</h2>
            <Rows rows={[{ label: "Teto salarial", value: `${moneyShort(d.teto)}/mês` }, { label: "Folha salarial", value: `${moneyShort(d.folha)}/mês` },
              { label: "Caixa", value: moneyShort(d.caixa) }, { label: "Reservado nesta temporada", value: `${moneyShort(d.reservado)}/mês` }]} />
            <p className="wk-note">Cada R$ 1 a mais no teto por mês sai {d.multiplicador}× do caixa (um ano de salário), e esse dinheiro deixa de ir para contratações. O caixa guarda pelo menos 1 mês de folha ({moneyShort(d.caixaMinimo)}). O que você reservar vale até o fim da temporada e não volta na virada; antes disso, dá para devolver a folga que não usou.</p>
          </section>
          <section className="wk-sec pr-pad" aria-labelledby="tc-a"><h2 className="kicker-caps" id="tc-a">Ajuste</h2>
            <div className="pr-seg" role="radiogroup" aria-label="Ajuste">
              {([["up", "Aumentar"], ["down", "Devolver"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} className={`pr-seg-btn${mode === k ? " is-on" : ""}`} onClick={() => { setMode(k); setErr(null); }}>{l}</button>)}
            </div>
            <label className="pr-label" htmlFor="tc-v">Valor por mês (em mil reais)</label>
            <input id="tc-v" className="pr-input" type="number" inputMode="numeric" min={1} step={1} value={mil} onChange={(e) => setMil(e.target.value)} placeholder={mode === "up" ? `até ${Math.floor(d.maxUp / 1000)}` : `até ${Math.floor(d.maxDown / 1000)}`} />
            <p className="wk-note">{mode === "up" ? `Dá para aumentar até ${moneyShort(d.maxUp)} por mês.` : `Dá para devolver até ${moneyShort(d.maxDown)} por mês.`}</p>
          </section>
          {p && p.ok && (
            <section className="wk-sec" aria-labelledby="tc-p"><h2 className="kicker-caps" id="tc-p">Depois do ajuste</h2>
              <Rows rows={[{ label: "Novo teto", value: `${moneyShort(p.novoTeto)}/mês` },
                { label: p.movimento < 0 ? "Sai do caixa" : "Volta ao caixa", value: moneyShort(Math.abs(p.movimento)), tone: p.movimento < 0 ? undefined : "pos" },
                { label: "Caixa depois", value: moneyShort(p.caixaDepois) }]} />
            </section>
          )}
          <div className="cal-foot"><Status msg={msg} err={err} />
            {p && !p.ok && <p className="sp-why">{p.why}</p>}
            <button type="button" className="cta" aria-disabled={busy || !p || !p.ok || undefined} onClick={confirm}>{busy ? "Aguardando…" : mode === "up" ? "Aumentar teto" : "Devolver ao caixa"}</button>
            <button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button>
          </div>
        </>);
      }}</Loading>
    </div>
  );
}

// ---------- Verba da diretoria (ECON-002, economia v7) ----------
export function VerbaScreen({ onChanged }: { onChanged: () => Promise<void> | void }) {
  const load = useCallback(() => MoreGateway.verba(), []);
  const [data, reload] = useRead<VerbaInfo>(load);
  const [pct, setPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const back = `${BASE}/financas`;
  return (
    <div className="wk pr tl vb">
      <Head ctx="Finanças" back={back} />
      <h1 className="screen-title">Verba da diretoria</h1>
      <p className="screen-sub">A diretoria divide o que sobra entre contratações e folha. O caixa não muda agora.</p>
      <Loading data={data}>{() => {
        const d = data as VerbaInfo;
        const opts = verbaOptions(d);
        const why = verbaWhy(d);
        const sel = opts.find((o) => o.pct === pct) || null;
        const confirm = async () => {
          if (!sel || sel.empty || busy) return;
          setBusy(true); setErr(null); setMsg(null);
          const r = await MoreGateway.splitVerba(sel.pct);
          setBusy(false);
          if (!r.ok) { setErr(msgOf(r)); reload(); return; }
          setMsg(`Autorizado: ${moneyShort(r.compras)} para contratações e ${moneyShort(r.folhaMensal)}/mês a mais na folha até o fim da temporada. O caixa não mudou.`);
          setPct(null); reload(); await onChanged();
        };
        return (<>
          <section className="wk-sec" aria-labelledby="vb-h"><h2 className="kicker-caps" id="vb-h">Hoje</h2>
            <Rows rows={[{ label: "Caixa", value: moneyShort(d.caixa) }, { label: "Reserva (folha + despesas)", value: moneyShort(d.reserva) },
              { label: "Folha salarial", value: `${moneyShort(d.folha)} de ${moneyShort(d.teto)}/mês` },
              ...(d.orcamento != null ? [{ label: "Orçamento de transferências", value: moneyShort(d.orcamento) }] : []),
              { label: "Recursos livres", value: moneyShort(d.livres), tone: d.livres > 0 ? "pos" as const : undefined }]} />
            {(d.autorizado.compras > 0 || d.autorizado.folhaMensal > 0) && <p className="wk-note">Já autorizado nesta temporada: {moneyShort(d.autorizado.compras)} para contratações e {moneyShort(d.autorizado.folhaMensal)}/mês na folha.</p>}
            <p className="wk-note">Recursos livres: o menor caixa projetado nos próximos {d.horizonte} meses, com a folha no teto e o orçamento todo gasto, menos a reserva. A parte da folha vira teto mensal (o valor dividido por {d.horizonte}) até a virada.</p>
          </section>
          {!why && (
            <section className="wk-sec pr-pad" aria-labelledby="vb-d"><h2 className="kicker-caps" id="vb-d">Divisão</h2>
              <div className="vb-opts" role="radiogroup" aria-label="Divisão da verba">
                {opts.map((o) => (
                  <button key={o.pct} type="button" role="radio" aria-checked={pct === o.pct} aria-disabled={o.empty || undefined} className={`row bd-link vb-opt${pct === o.pct ? " is-on" : ""}`} onClick={() => { if (!o.empty) { setPct(o.pct); setErr(null); } }}>
                    <span className="row-body"><span className="row-title">{o.label}</span><span className="row-sub">{o.compras} para contratações · {o.folha} na folha</span></span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="cal-foot"><Status msg={msg} err={err} />
            {why && <p className="sp-why">{why}</p>}
            {!why && <button type="button" className="cta" aria-disabled={busy || !sel || sel.empty || undefined} onClick={confirm}>{busy ? "Aguardando…" : "Autorizar divisão"}</button>}
            <button type="button" className="link-back" onClick={() => goBackTo(back)}>Voltar às finanças</button>
          </div>
        </>);
      }}</Loading>
    </div>
  );
}
