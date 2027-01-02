// VISUAL-001 (etapa 2): a Decisão do dia em tela cheia. Uma pergunta, as
// opções com o efeito à vista (chip "Moral +12" quando o motor dá o número),
// o texto completo do efeito da opção marcada, "Confirmar" no polegar e
// "Seguir a comissão" (a opção que a comissão escolheria). A regra é a
// mesma do Início: responder grava pelo DayGateway.answer.
import { useState } from "react";
import { effectChip, type DailyModel } from "../domain/day.ts";
import { DayGateway } from "../adapters/day.ts";
import { IconAlert, IconArrow, IconBack, IconCheck } from "../ui/icons.tsx";
import { BASE, Link, goBack, navigate } from "../ui/router.tsx";
import "./decision.css";

export function DecisionScreen({ d, onChanged, onExpired }: { d: DailyModel | null; onChanged: () => Promise<void> | void; onExpired: () => void }) {
  const [pick, setPick] = useState<string | null>(d && d.suggested ? d.suggested : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const open = !!d && !d.closed && !d.delegated && !d.free && d.options.length > 0;
  const back = () => goBack(`${BASE}/`);

  async function send(id: string) {
    if (busy) return;
    setBusy(true); setErr(null);
    const r = await DayGateway.answer(id);
    if (r.ok || r.motivo === "ja-respondida") { await onChanged(); navigate(`${BASE}/`, { replace: true }); return; }
    setBusy(false);
    if (r.motivo === "sessao") { onExpired(); return; }
    setErr(r.motivo === "indisponivel" ? "Essa opção não vale mais. Escolha outra." : "Não foi possível registrar. Tente de novo.");
  }

  const head = (
    <header className="sub-head">
      <button type="button" className="back-btn back-btn--bare" onClick={back} aria-label="Voltar"><IconBack /></button>
      <span className="sub-head-ctx">Decisão do dia</span>
    </header>
  );
  if (!open || !d) {
    return (
      <div className="dc tl">
        {head}
        <main className="dc-main dc-main--done">
          <span className="dc-badge dc-badge--ok" aria-hidden="true"><IconCheck /></span>
          <h1 className="dc-title">{d && d.answer ? d.answer.label : "Nada para decidir agora"}</h1>
          {d && d.answer && d.answer.effect && <p className="dc-q">{d.answer.effect}</p>}
          <Link className="cta dc-cta" to={`${BASE}/`} replace>Voltar para Hoje<IconArrow className="cta-arrow" /></Link>
        </main>
      </div>
    );
  }
  const title = d.title || d.headline;
  const chosen = d.options.find((o) => o.id === pick) || null;
  return (
    <div className="dc tl">
      {head}
      <main className="dc-main">
        <span className="dc-badge" aria-hidden="true"><IconAlert /></span>
        <h1 className="dc-title" id="dc-t">{title}</h1>
        {d.question && d.question !== title && <p className="dc-q">{d.question}</p>}
        <div className="dc-opts" role="radiogroup" aria-labelledby="dc-t" aria-busy={busy || undefined}>
          {d.options.map((o) => {
            const chip = effectChip(o.effect);
            const on = pick === o.id;
            return (
              <button key={o.id} type="button" role="radio" aria-checked={on} className={`dc-opt${on ? " is-on" : ""}`} disabled={busy} onClick={() => setPick(o.id)}>
                <span className="dc-opt-l">{o.label}</span>
                {o.id === d.suggested && <span className="dc-sug">Comissão</span>}
                {chip && <span className={`dc-chip dc-chip--${chip.tone}`}>{chip.label}</span>}
              </button>
            );
          })}
        </div>
        {chosen && chosen.effect && <p className="dc-effect" role="status">{chosen.effect}</p>}
        {err && <p className="dc-err" role="alert">{err}</p>}
        {d.route && <Link className="dc-link" to={`${BASE}${d.route}`}>{d.route === "/treino" ? "Ajustar no Treino" : "Abrir"}</Link>}
      </main>
      <div className="dc-bar">
        <button type="button" className="cta dc-cta" aria-disabled={!pick || busy || undefined} onClick={() => { if (pick) void send(pick); else setErr("Escolha uma opção."); }}>
          {busy ? "Decidindo…" : "Confirmar"}<IconArrow className="cta-arrow" />
        </button>
        {d.suggested && pick !== d.suggested && (
          <button type="button" className="text-btn dc-auto" disabled={busy} onClick={() => void send(d.suggested as string)}>Seguir a comissão</button>
        )}
      </div>
    </div>
  );
}
