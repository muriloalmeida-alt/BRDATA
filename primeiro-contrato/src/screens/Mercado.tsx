// Mais uma temporada? (PC-001). A janela (comparação, confirmação e
// negociação) está em Decisao.tsx (PC-005).
import { useState } from "react";
import { idadeAtual } from "../engine/carreira.ts";
import type { Carreira, Pendente } from "../engine/estado.ts";
import { Foto, Header, Titulo } from "../ui/componentes.tsx";
import { BlocoDecisao } from "./Carreira.tsx";

export function TelaAposentadoria({ c, p, onDecidir }: { c: Carreira; p: Pendente; onDecidir: (id: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const texto = p.contexto.contratoTermina ? "Seu contrato termina hoje. O que você quer fazer?" : `Você tem ${idadeAtual(c)} anos. O que você quer fazer?`;
  const confirmar = sel === "encerrar" ? "Confirmar aposentadoria" : "Confirmar";
  return (
    <main className="tela tela--fixa">
      <Header />
      <div className="tela-corpo" style={{ paddingTop: 30 }}>
        <Titulo grande>Mais uma temporada?</Titulo>
        <Foto nome="04_despedida" altura={300} />
        <p className="apoio" style={{ fontWeight: 500 }}>{texto}</p>
        {!p.opcoes.some((o) => o.id === "continuar") && <p className="estimativa">Sem contrato válido nem proposta para a próxima temporada.</p>}
      </div>
      <BlocoDecisao opcoes={p.opcoes} sel={sel} setSel={setSel} rotulo="Mais uma temporada?" confirmar={confirmar} onConfirmar={() => sel && onDecidir(sel)} />
    </main>
  );
}
