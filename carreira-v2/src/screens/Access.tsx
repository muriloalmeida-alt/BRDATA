// Fase 2 — acesso (plano de independência). Pranchas 03_acesso e
// 04_inicio_carreira (Pacote Mobile) com as decisões de 03/11:
// - Abertura (CAP01-T01): túnel, wordmark e "Carregando…".
// - Login (CAP01-T02): e-mail e senha; "Criar conta" leva ao cadastro do
//   portal (/brasileirao?signup=1), o único que existe.
// - Competição, Clube e Configurar (CAP01-T03 a T05): desde ONBOARDING-001
//   (07/12/2026), a nova carreira em 5 etapas (screens/NewCareer.tsx).
// - Primeira entrada (CAP01-T06): objetivo real e próximo jogo com dia e
//   mando, sem horário; "Ir para o clube" leva ao Início.
import { useState, type FormEvent } from "react";
import { SessionGateway } from "../adapters/gateways.ts";
import type { HomeModel } from "../domain/home.ts";
import { Crest, Wordmark } from "../ui/components.tsx";
import { IconChevron } from "../ui/icons.tsx";
import { BASE, navigate } from "../ui/router.tsx";
import "./access.css";

export const NEW = `${BASE}/nova`;

// Abertura / carregamento inicial (CAP01-T01).
export function Splash({ label = "Carregando…" }: { label?: string }) {
  return (
    <div className="ac-splash tl" role="status" aria-live="polite">
      <div className="ac-splash-body">
        <img className="ac-mark ac-splash-mark" src="/img/touchline/marca-t.webp" alt="Touchline" width="198" height="160" />
        <span className="ac-bar" aria-hidden="true" />
        <span className="ac-splash-label">{label}</span>
      </div>
    </div>
  );
}

// Login (CAP01-T02).
export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) { setError("Informe e-mail e senha."); return; }
    setBusy(true); setError(null);
    try {
      const r = await SessionGateway.login(email.trim(), password);
      if ("error" in r) { setError(r.error); return; }
      onLoggedIn();
    } catch {
      setError("Sem conexão com o servidor. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ac tl lg">
      <header className="ac-head ac-head--center"><img className="ac-logo" src="/img/touchline/logo-completa.webp" alt="Touchline — Modo Carreira" width="1200" height="664" /></header>
      <h1 className="ac-title">Entrar na sua conta</h1>
      <p className="ac-sub">Use o e-mail e a senha do Touchline.</p>
      <form className="ac-form" onSubmit={submit} noValidate>
        <label className="lg-field"><span>E-mail</span>
          <input type="email" inputMode="email" autoComplete="username" autoCapitalize="off" spellCheck={false} placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="lg-field"><span>Senha</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <button type="submit" className="cta" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <p className="ac-signup">Ainda não tem uma conta? <a href="/brasileirao?signup=1">Criar conta</a></p>
    </div>
  );
}

// Primeira entrada (CAP01-T06).
export function FirstEntryScreen({ home }: { home: HomeModel }) {
  return (
    <div className="ac tl fe">
      <header className="ac-tl-head"><Wordmark /></header>
      <h1 className="ac-title">Carreira criada</h1>
      <p className="ac-sub">Tudo pronto para o seu primeiro dia.</p>
      <div className="fe-club">
        <Crest team={home.club.crest} size={48} />
        <span className="fe-club-body"><b>{home.club.name}</b><span>{home.competition} · {home.club.season}</span></span>
      </div>
      <section className="ac-sec" aria-labelledby="fe-obj">
        <h2 className="ac-kicker" id="fe-obj">Objetivo da diretoria</h2>
        <p className="ac-sec-text">{home.objective || "A diretoria ainda não definiu o objetivo."}</p>
      </section>
      {home.next && (
        <section className="ac-sec" aria-labelledby="fe-next">
          <h2 className="ac-kicker" id="fe-next">Próximo jogo</h2>
          <p className="fe-vs">
            <span className="fe-team"><Crest team={home.next.home} size={20} /><b>{home.next.home.name}</b></span>
            <span className="fe-x" aria-label="contra">×</span>
            <span className="fe-team"><Crest team={home.next.away} size={20} /><b>{home.next.away.name}</b></span>
          </p>
          <p className="ac-match-line">{home.next.line}</p>
        </section>
      )}
      <div className="ac-foot ac-foot--sticky">
        <button type="button" className="cta" onClick={() => navigate(`${BASE}/`, { replace: true })}>Ir para o clube<IconChevron className="cta-arrow" /></button>
      </div>
    </div>
  );
}
