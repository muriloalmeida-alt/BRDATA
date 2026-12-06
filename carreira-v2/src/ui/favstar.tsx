// FAVORITOS-001 (06/12/2026): estrela que liga/desliga o favorito do
// jogador (comando favoritar da ponte). Mostra o novo estado na hora e
// volta atrás se a gravação falhar; o aviso curto vai para o leitor de tela.
import { useEffect, useState } from "react";
import { MarketGateway } from "../adapters/market.ts";
import { IconStar } from "./icons.tsx";

export function FavStar({ id, name, on, onChanged, className = "" }: { id: string; name: string; on: boolean; onChanged?: () => Promise<void> | void; className?: string }) {
  const [fav, setFav] = useState(on);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { setFav(on); }, [on]);
  const toggle = async () => {
    if (busy) return;
    const next = !fav;
    setFav(next); setBusy(true); setMsg(null);
    const r = await MarketGateway.favorite(id, next);
    setBusy(false);
    if (!r.ok) { setFav(!next); setMsg(r.mensagem || "Não foi possível salvar. Tente de novo."); return; }
    setMsg(next ? "Adicionado aos favoritos." : "Removido dos favoritos.");
    await onChanged?.();
  };
  return (
    <span className={`fav ${className}`}>
      <button type="button" className={`fav-btn${fav ? " is-on" : ""}`} aria-pressed={fav} aria-label={fav ? `Tirar ${name} dos favoritos` : `Marcar ${name} como favorito`} onClick={toggle}>
        <IconStar className="fav-ico" />
      </button>
      <span className="fav-msg" role="status" aria-live="polite">{msg || ""}</span>
    </span>
  );
}
