// CAP02-T03 — Perfil do jogador (pranchas/05_elenco.png, coluna 2).
// Camisa grande com o overall, nome e posição; "No elenco do <clube>" com
// dados esportivos em linhas simples (sem idade, salário ou gráficos);
// "Contrato e ações do jogador" abre a ficha completa da v2 (fase 7).
// CAMPO-001 (adendo): "Trocar número" escolhe a camisa (número ocupado: os
// dois atletas trocam).
import { useState } from "react";
import type { ProfileModel } from "../domain/squad.ts";
import { SquadGateway } from "../adapters/squadplus.ts";
import { Jersey, Wordmark, shirtValue } from "../ui/components.tsx";
import { Sheet } from "../ui/dialog.tsx";
import { IconBack, IconChevron } from "../ui/icons.tsx";
import { BASE, Link, goBack, goBackTo } from "../ui/router.tsx";
import "./squad.css";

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
    <Sheet labelledBy="sh-t" describedBy="sh-d" onDismiss={busy ? undefined : onClose}>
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

export function Profile({ m, onChanged }: { m: ProfileModel; onChanged?: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="pf">
      <header className="sub-head">
        <button type="button" className="back-btn back-btn--text" onClick={() => goBack(`${BASE}/elenco`)}><IconBack /><span>Voltar</span></button>
        <Wordmark />
        <span />
      </header>

      <div className="pf-hero">
        <Jersey value={shirtValue(m.player)} gk={m.player.group === "G"} size={150} />
        <h1 className="pf-name">{m.short}</h1>
        <p className="pf-pos">{m.position}</p>
        <p className="pf-camisa">{m.player.camisa ? `Camisa ${m.player.camisa}` : "Sem número"}
          <button type="button" className="pf-camisa-btn" onClick={() => { setDone(null); setOpen(true); }}>Trocar número</button></p>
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

      {open && <ShirtSheet m={m} onClose={() => setOpen(false)} onSaved={async (msg) => { setOpen(false); setDone(msg); await onChanged?.(); }} />}

      <div className="pf-foot">
        <Link className="cta" to={`${BASE}/escalacao`}>Ver escalação</Link>
        <button type="button" className="link-back" onClick={() => goBackTo(`${BASE}/elenco`)}>Voltar ao elenco</button>
      </div>
    </div>
  );
}
