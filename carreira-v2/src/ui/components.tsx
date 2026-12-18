import { useState } from "react";
import type { Team } from "../domain/types.ts";
import { crestSrc } from "../adapters/gateways.ts";
import { IconArrow, IconHome, IconUsers, IconCalendar, IconMore } from "./icons.tsx";
import type { HomeModel } from "../domain/home.ts";
import { BASE, Link } from "./router.tsx";

export function Wordmark() {
  // Marca do jogo: Touchline (o "T" da logo e o nome), desde 25/11/2026.
  return <span className="wordmark" role="img" aria-label="Touchline"><img className="wordmark-t" src="/img/touchline/marca-t.webp" alt="" aria-hidden="true" width="198" height="160" /></span>;
}

// Escudo oficial (public/img/teams/ ou URL externa) ou monograma nas cores
// do clube. SERIED-001: escudo externo que não carrega (sem rede, link fora
// do ar) cai no monograma.
export function Crest({ team, size }: { team: Team; size: number }) {
  const src = crestSrc(team);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className="crest" style={{ width: size, height: size }}>
      {src && failed !== src
        ? <span className="crest-plate"><img src={src} alt="" width={Math.round(size * 0.76)} height={Math.round(size * 0.76)} onError={() => setFailed(src)} /></span>
        : <span className="crest-mono" style={{ background: `linear-gradient(160deg, ${team.c1 || "#5b6676"}, ${team.c2 || "#1d2430"})`, fontSize: Math.round(size * 0.32) }}>{(team.short || team.name || "?").slice(0, 3).toUpperCase()}</span>}
    </span>
  );
}

// Destinos globais — as quatro abas são telas da v2 (P7: Jogos e Mais
// passaram a ter tela de entrada própria).
export function TabBar({ current }: { current: "inicio" | "elenco" | "jogos" | "mais" }) {
  const tabs = [
    { id: "inicio", label: "Início", href: "/", Icon: IconHome },
    { id: "elenco", label: "Elenco", href: `${BASE}/elenco`, Icon: IconUsers },
    { id: "jogos", label: "Jogos", href: `${BASE}/jogos`, Icon: IconCalendar },
    { id: "mais", label: "Mais", href: `${BASE}/mais`, Icon: IconMore },
  ] as const;
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {tabs.map(({ id, label, href, Icon }) => (
        <Link key={id} className="tab" to={href} aria-current={id === current ? "page" : undefined}><Icon />{label}</Link>
      ))}
    </nav>
  );
}

// Camisa neutra (desenho próprio, não extraído das pranchas). Dentro vai o
// OVERALL real do jogador (decisão de 01/11); o número fixo da camisa
// (CAMPO-001) aparece à parte, como "Nº 9" (ShirtNo), para não confundir
// as duas leituras. Goleiro em verde; selecionado com contorno lima; vaga
// vazia tracejada com "+".
export function Jersey({ value, gk, selected, empty, size = 46 }: { value?: number | string; gk?: boolean; selected?: boolean; empty?: boolean; size?: number }) {
  const cls = `jersey${gk ? " jersey--gk" : ""}${selected ? " jersey--sel" : ""}${empty ? " jersey--empty" : ""}`;
  return (
    <svg className={cls} width={size} height={Math.round(size * 0.9)} viewBox="0 0 64 58" aria-hidden="true">
      <path className="jersey-body" d="M22 3 12 7 2.5 16.5l7.5 9.5 5.5-4V55h33V22l5.5 4 7.5-9.5L52 7 42 3c-2 4-5.8 6-10 6s-8-2-10-6Z" />
      <path className="jersey-collar" d="M22 3c2 4 5.8 6 10 6s8-2 10-6" />
      <text x="32" y="39" textAnchor="middle">{empty ? (value ?? "+") : value}</text>
    </svg>
  );
}

// CTA principal da semana. "Preparar partida" abre o Pré-jogo da v2,
// "Avançar semana" a Semana concluída e "Ir para o amistoso" o Pré-jogo de
// amistoso (fase 3); "Próxima temporada" abre o Encerramento (fase 5).
export function CtaLink({ cta, className }: { cta: HomeModel["cta"]; className: string }) {
  const inner = <>{cta.action === "avancar-semana" ? "Ir às notícias para avançar" : cta.label}<IconArrow className="cta-arrow" /></>;
  const to = cta.action === "preparar" ? `${BASE}/pre-jogo`
    // INICIO-NOTICIAS-001: avançar é sempre pelas Notícias (dia a dia, com o diário).
    : cta.action === "avancar-semana" ? `${BASE}/`
    : cta.action === "amistoso" ? `${BASE}/amistoso`
    : cta.action === "continental" ? `${BASE}/partida?iniciar=continental`
    : `${BASE}/temporada`;
  return <Link className={className} to={to}>{inner}</Link>;
}

// CAMPO-001: número fixo da camisa no clube, com rótulo claro ("Nº 9").
// Sem número confiável (save antigo incompleto), não mostra nada: o número
// nunca é inventado pela posição.
export function ShirtNo({ n }: { n?: number | null }) {
  return n != null && n > 0 ? <span className="shirt-no">Nº {n}</span> : null;
}
/** O que vai dentro da camisa desenhada (04/12/2026, pedido do Murilo: o
 *  número, não o overall): o número do atleta no clube, ou um traço sem
 *  número confiável (nunca inventado pela posição). */
export function shirtValue(p?: { camisa?: number | null } | null): number | string {
  return p && p.camisa != null && p.camisa > 0 ? p.camisa : "–";
}
/** Trecho do texto acessível com a camisa (", camisa 9"), ou vazio. */
export function camisaAria(p: { camisa?: number | null }): string {
  return p.camisa != null && p.camisa > 0 ? `, camisa ${p.camisa}` : "";
}
