// Tabela e Chave da competição (PC-004), em folha de tela cheia. Mostra só os
// jogos até a data informada (a tela nunca adianta resultados), com o clube
// do atleta destacado.
import { useState } from "react";
import type { Catalogo } from "../engine/catalogo.ts";
import { chaveDaEdicao, rotuloFase, tabelasDaEdicao, type Edicao } from "../engine/competicoes.ts";
import { Escudo, Folha } from "./componentes.tsx";

export function FolhaCompeticao({ cat, ed, ate, clubeId, inicial, onFechar }: {
  cat: Catalogo; ed: Edicao; ate: string | null; clubeId: string; inicial: "tabela" | "chave"; onFechar: () => void;
}) {
  const tabelas = tabelasDaEdicao(cat, ed, ate);
  const chave = chaveDaEdicao(ed, ate);
  const [aba, setAba] = useState<"tabela" | "chave">(inicial === "chave" && chave.length ? "chave" : "tabela");
  const sigla = (id: string) => cat.clube(id)?.sigla ?? "";
  const nome = (id: string) => cat.clube(id)?.nome ?? id;
  return (
    <Folha titulo={`${ed.nome} ${ed.rotulo}`} onFechar={onFechar}>
      {chave.length > 0 && (
        <div className="segmentado segmentado--folha" role="radiogroup" aria-label="Ver">
          <button type="button" role="radio" aria-checked={aba === "tabela"} onClick={() => setAba("tabela")}>Tabela</button>
          <button type="button" role="radio" aria-checked={aba === "chave"} onClick={() => setAba("chave")}>Chave</button>
        </div>
      )}
      {aba === "tabela" && (tabelas.length === 0
        ? <p className="apoio apoio--muted">A tabela aparece depois do primeiro jogo.</p>
        : tabelas.map((tb) => (
          <section key={tb.titulo} className="bloco-tabela">
            {tabelas.length > 1 && <h3 className="tabela-titulo">{tb.titulo}</h3>}
            <table className="tabela-liga tabela-liga--completa">
              <caption className="sr-only">{tb.titulo}{ate ? ", classificação parcial" : ""}</caption>
              <colgroup><col className="c-pos" /><col />{Array.from({ length: 8 }, (_, i) => <col key={i} className="c-num" />)}</colgroup>
              <thead>
                <tr>
                  <th scope="col" abbr="Posição">#</th><th scope="col">Clube</th>
                  <th scope="col" abbr="Jogos">J</th><th scope="col" abbr="Vitórias">V</th><th scope="col" abbr="Empates">E</th><th scope="col" abbr="Derrotas">D</th>
                  <th scope="col" abbr="Gols pró">GP</th><th scope="col" abbr="Gols contra">GC</th><th scope="col" abbr="Saldo">SG</th><th scope="col" abbr="Pontos">Pts</th>
                </tr>
              </thead>
              <tbody>
                {tb.linhas.map((l, i) => (
                  <tr key={l.clubeId} aria-current={l.clubeId === clubeId ? "true" : undefined}>
                    <td>{i + 1}</td>
                    <td><span className="tabela-clube"><Escudo cat={cat} clubeId={l.clubeId} tamanho={18} /><span aria-label={nome(l.clubeId)}>{sigla(l.clubeId)}</span></span></td>
                    <td>{l.j}</td><td>{l.v}</td><td>{l.e}</td><td>{l.d}</td><td>{l.gp}</td><td>{l.gc}</td><td>{l.gp - l.gc}</td><td><b>{l.pts}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )))}
      {aba === "chave" && chave.map((e) => (
        <section key={e.etapa} className="bloco-tabela">
          <h3 className="tabela-titulo">{e.titulo}</h3>
          <ul className="chave">
            {e.confrontos.map((cf) => {
              const meu = cf.a === clubeId || cf.b === clubeId;
              return (
                <li key={cf.id} className={`confronto${meu ? " confronto--meu" : ""}`}>
                  {[cf.a, cf.b].map((id) => (
                    <span key={id} className={`confronto-lado${cf.vencedor === id ? " confronto-lado--venceu" : ""}`}>
                      <Escudo cat={cat} clubeId={id} tamanho={18} /><span>{nome(id)}</span>
                    </span>
                  ))}
                  <span className="confronto-jogos">
                    {cf.jogos.map((j) => `${sigla(j.casa)} ${j.gh}×${j.ga} ${sigla(j.fora)}`).join(" · ")}
                    {cf.jogos.length < cf.pernas ? `${cf.jogos.length ? " · " : ""}volta a jogar` : ""}
                    {cf.como === "penaltis" || cf.jogos.some((j) => j.extra?.penaltis) ? " · decidido nos pênaltis" : cf.jogos.some((j) => j.extra?.prorrogacao) ? " · decidido na prorrogação" : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="estimativa">
        {ate ? "Classificação parcial, após os jogos já exibidos. " : ""}Resultados simulados na estrutura real da competição. Regulamento: {ed.fontes.regulamento.length ? "fonte oficial da temporada de referência" : "não informado"}.
      </p>
    </Folha>
  );
}

/** Rótulo da fase de uma partida (para o card e o histórico). */
export function rotuloDaPartida(etapa: string | undefined, rodada: number): string {
  return etapa ?? `Rodada ${rodada}`;
}

export { rotuloFase };
