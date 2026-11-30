// Decisão de carreira (PC-005): comparação interativa de dois clubes na
// janela, com seletor por coluna, seleção para agir, confirmação e
// negociação em painel inferior. As regras ficam no motor: a tela só chama
// `onDecidir` (decidir) e `onNegociar` (negociar) com os ids de caminho do
// motor. Colunas, seleção, variante escolhida e painel aberto são estado da
// interface.
import { useEffect, useMemo, useState } from "react";
import type { Catalogo } from "../engine/catalogo.ts";
import type { Carreira, Pedido, Pendente } from "../engine/estado.ts";
import { PEDIDOS, pedidosDisponiveis, termosDoCaminho } from "../engine/negociacao.ts";
import { Abaixo, Cta, Escudo, Header, Opcoes, Painel, Titulo } from "../ui/componentes.tsx";
import {
  acoesDa, assinaturaTermos, camposAlterados, caminhoEfetivo, colunasIniciais, consequenciaDe, opcoesDaDecisao, reconciliar,
  rotuloVariante, termosDe, termosOriginais, trocarColuna, type Campo, type OpcaoDecisao, type Termos,
} from "../ui/decisao.ts";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const RESPOSTA: Record<string, string> = { aceita: "O clube aceitou", alternativa: "O clube fez uma contraproposta", recusa: "O clube recusou", retirada: "O clube retirou a proposta" };

type PainelAberto =
  | { tipo: "seletor"; idx: number }
  | { tipo: "confirmar"; chave: string; assinatura: string; aviso: string | null; erro: string | null }
  | { tipo: "negociar"; chave: string; erro: string | null };

export function TelaDecisao({ cat, c, p, onDecidir, onNegociar }: {
  cat: Catalogo; c: Carreira; p: Pendente;
  onDecidir: (id: string) => Promise<void>;
  onNegociar: (caminhoId: string, pedido: Pedido) => Promise<void>;
}) {
  const ops = useMemo(() => opcoesDaDecisao(c, p), [c, p]);
  const [cols, setCols] = useState<string[]>(() => colunasIniciais(ops));
  const [sel, setSel] = useState<string | null>(null);
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const [painel, setPainel] = useState<PainelAberto | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Proposta retirada ou destinos novos depois de negociar: mantém o que
  // ainda vale e completa a comparação.
  useEffect(() => {
    const r = reconciliar(cols, ops, sel);
    if (r.cols.join() !== cols.join()) setCols(r.cols);
    if (r.sel !== sel) setSel(r.sel);
  }, [ops]); // eslint-disable-line react-hooks/exhaustive-deps

  const op = (chave: string) => ops.find((o) => o.chave === chave) ?? null;
  const efetivo = (o: OpcaoDecisao) => caminhoEfetivo(o, escolha);
  const termos = (o: OpcaoDecisao) => termosDe(cat, c, p, efetivo(o));
  const visiveis = cols.map(op).filter((o): o is OpcaoDecisao => !!o);
  const selecionada = sel ? op(sel) : null;
  const acoes = selecionada ? acoesDa(cat, c, p, selecionada) : null;
  const trocavel = ops.length > 2;

  const abrirConfirmacao = () => {
    if (!selecionada) return;
    setPainel({ tipo: "confirmar", chave: selecionada.chave, assinatura: assinaturaTermos(termos(selecionada)), aviso: null, erro: null });
  };
  const confirmar = async () => {
    if (painel?.tipo !== "confirmar" || enviando) return;
    const o = op(painel.chave);
    const t = o ? termos(o) : null;
    if (!o || !t) { setPainel({ ...painel, aviso: "Esta proposta não está mais disponível. Escolha outro caminho.", erro: null }); return; }
    const ass = assinaturaTermos(t);
    if (ass !== painel.assinatura) { setPainel({ ...painel, assinatura: ass, aviso: "Os termos mudaram. Confira os termos vigentes antes de confirmar.", erro: null }); return; }
    setEnviando(true);
    try { await onDecidir(t.id); }
    catch { setPainel({ ...painel, erro: "Não foi possível salvar a decisão. Nada mudou na sua carreira. Tente de novo." }); }
    finally { setEnviando(false); }
  };

  return (
    <main className="tela">
      <Header />
      <div className="tela-corpo" style={{ paddingTop: 14 }}>
        <Titulo grande>Qual caminho você escolhe?</Titulo>
        <span className="barra" aria-hidden="true" />
        <p className="apoio apoio--muted" style={{ marginTop: 12 }}>{resumo(ops.length, c.ano + 1)}</p>
        {visiveis.length > 0 && (
          <div className={`cmp${visiveis.length === 1 ? " cmp--uma" : ""}`} role="radiogroup" aria-label="Clube para agir">
            {visiveis.map((o, i) => (
              <Coluna key={o.chave} cat={cat} c={c} p={p} o={o} t={termos(o)} i={i} selecionada={sel === o.chave} trocavel={trocavel}
                temBonus={visiveis.some((x) => termos(x)?.bonus)} temCompromisso={visiveis.some((x) => termos(x)?.compromisso)}
                onSelecionar={() => setSel(o.chave)} onTrocar={() => setPainel({ tipo: "seletor", idx: i })} />
            ))}
          </div>
        )}
        {visiveis.map((o) => {
          const t = termos(o);
          const neg = p.negociacoes?.[o.baseNegociacao];
          if (!t?.motivo && !neg) return null;
          return (
            <p key={o.chave} className="cmp-contexto">
              <b>{o.clubeNome}:</b> {t?.motivo}{neg ? ` ${RESPOSTA[neg.resposta]}${t?.negociado ? "; os termos acima já são os negociados." : "."}` : ""}
            </p>
          );
        })}
        <p className="estimativa">Papel, minutos e salário são estimativas; interesse não garante titularidade.</p>
      </div>
      <div className="acoes acoes--decisao">
        {selecionada && acoes ? (
          <>
            <Cta onClick={abrirConfirmacao}>{acoes.primaria}</Cta>
            {acoes.negociar && <Cta secundario onClick={() => setPainel({ tipo: "negociar", chave: selecionada.chave, erro: null })}>{acoes.negociar}</Cta>}
          </>
        ) : visiveis.length > 0 ? <p className="cmp-dica" role="status">Toque em um clube para escolher o que fazer.</p> : null}
      </div>

      {painel?.tipo === "seletor" && (
        <Painel titulo={`Trocar a coluna ${painel.idx + 1}`} onFechar={() => setPainel(null)}>
          <div className="seletor" role="radiogroup" aria-label={`Clube na coluna ${painel.idx + 1}`}>
            {ops.map((o) => {
              const naColuna = cols[painel.idx] === o.chave;
              const naOutra = cols.some((x, j) => j !== painel.idx && x === o.chave);
              const t = termos(o);
              return (
                <button key={o.chave} type="button" role="radio" aria-checked={naColuna} disabled={naOutra} className="seletor-item"
                  onClick={() => { const r = trocarColuna(cols, painel.idx, o.chave, sel); setCols(r.cols); setSel(r.sel); setPainel(null); }}>
                  <Escudo cat={cat} clubeId={o.clubeId} nome={o.clubeNome} tamanho={40} />
                  <span className="seletor-texto"><span className="seletor-nome">{o.clubeNome}</span><span className="seletor-meta">{o.atual ? "Clube atual" : t?.tipo} · {t?.papel}</span></span>
                  {naColuna && <span className="seletor-estado">Nesta coluna</span>}
                  {naOutra && <span className="seletor-estado">Já na comparação</span>}
                </button>
              );
            })}
          </div>
        </Painel>
      )}

      {painel?.tipo === "confirmar" && (() => {
        const o = op(painel.chave);
        const t = o ? termos(o) : null;
        const a = o ? acoesDa(cat, c, p, o) : null;
        return (
          <Painel titulo={a?.confirmar ?? "Confirmar"} onFechar={() => !enviando && setPainel(null)}
            rodape={<>
              <Cta onClick={() => void confirmar()} desabilitado={enviando || !t}>{enviando ? "Salvando…" : a?.confirmar ?? "Confirmar"}</Cta>
              <button type="button" className="link" onClick={() => setPainel(null)} disabled={enviando}>Voltar</button>
            </>}>
            {o && t ? (
              <>
                <div className="painel-clube"><Escudo cat={cat} clubeId={o.clubeId} nome={o.clubeNome} tamanho={44} /><strong>{o.clubeNome}</strong></div>
                {o.variantes.length > 1 && (
                  <Opcoes rotulo="Qual contrato?" valor={efetivo(o)}
                    opcoes={o.variantes.map((v) => ({ id: v, rotulo: rotuloVariante(termosDe(cat, c, p, v)!) }))}
                    onEscolher={(v) => { setEscolha((e) => ({ ...e, [o.chave]: v })); setPainel({ ...painel, assinatura: assinaturaTermos(termosDe(cat, c, p, v)), aviso: null }); }} />
                )}
                <p className="consequencia" style={{ marginTop: 14 }}>{consequenciaDe(c, o, t)}</p>
                <DadosTermos t={t} mudou={camposAlterados(termosOriginais(cat, c, p, t.id), t)} />
              </>
            ) : <p className="apoio">Esta proposta não está mais disponível.</p>}
            {painel.aviso && <p className="painel-aviso" role="alert">{painel.aviso}</p>}
            {painel.erro && <p className="painel-aviso" role="alert">{painel.erro}</p>}
          </Painel>
        );
      })()}

      {painel?.tipo === "negociar" && (() => {
        const o = op(painel.chave);
        return o ? (
          <PainelNegociacao key={o.baseNegociacao} cat={cat} c={c} p={p} o={o} erro={painel.erro} enviando={enviando}
            onFechar={() => setPainel(null)}
            onPedir={async (pedido) => {
              setEnviando(true);
              try { await onNegociar(o.baseNegociacao, pedido); setPainel({ ...painel, erro: null }); }
              catch { setPainel({ ...painel, erro: "Não foi possível enviar o pedido. Tente de novo." }); }
              finally { setEnviando(false); }
            }}
            onUsar={(v) => { setEscolha((e) => ({ ...e, [o.chave]: v })); setPainel(null); }} />
        ) : null;
      })()}
    </main>
  );
}

function resumo(n: number, ano: number): string {
  if (n === 0) return "Nenhuma proposta chegou.";
  if (n === 1) return `Um caminho para ${ano}. Toque no clube para escolher.`;
  const nums = ["", "", "Dois", "Três", "Quatro", "Cinco"];
  return `${nums[n] ?? n} caminhos para ${ano}.${n > 2 ? " Use Trocar para comparar outro clube." : ""}`;
}

function Coluna({ cat, c, p, o, t, i, selecionada, trocavel, temBonus, temCompromisso, onSelecionar, onTrocar }: {
  cat: Catalogo; c: Carreira; p: Pendente; o: OpcaoDecisao; t: Termos | null; i: number; selecionada: boolean; trocavel: boolean;
  temBonus: boolean; temCompromisso: boolean; onSelecionar: () => void; onTrocar: () => void;
}) {
  if (!t) return null;
  const mudou = camposAlterados(termosOriginais(cat, c, p, t.id), t);
  const col = { gridColumn: i + 1 };
  const etiqueta = o.atual ? "Clube atual" : t.tipo;
  const resumoAria = `${o.clubeNome}, ${etiqueta}${t.negociado ? ", termos negociados" : ""}: ${t.papel}, ${fmt(t.minutos[0])} a ${fmt(t.minutos[1])} minutos previstos, salário ${t.salario}${t.salarioNota ? ` (${t.salarioNota})` : ""}, ${t.vinculo}, ${t.prazo}`;
  const celula = (campo: Campo, rotulo: string, valor: string, linha: number, nota?: string | null) => (
    <div className={`cmp-cel${mudou.has(campo) ? " cmp-cel--mudou" : ""}${campo === "papel" || campo === "minutos" ? " cmp-cel--forte" : ""}`} style={{ ...col, gridRow: linha }} aria-hidden="true">
      <span className="cmp-rot">{rotulo}{mudou.has(campo) ? " · novo" : ""}</span>
      <span className="cmp-val">{valor}</span>
      {nota && <span className="cmp-nota">{nota}</span>}
    </div>
  );
  return (
    <>
      {trocavel && (
        <button type="button" className="cmp-trocar" style={{ ...col, gridRow: 1 }} aria-haspopup="dialog" aria-label={`Trocar ${o.clubeNome} (coluna ${i + 1})`} onClick={onTrocar}>
          Trocar <Abaixo />
        </button>
      )}
      <button type="button" role="radio" aria-checked={selecionada} aria-label={resumoAria}
        className={`cmp-col${selecionada ? " cmp-col--sel" : ""}`} style={{ ...col, gridRow: "2 / 11" }} onClick={onSelecionar} />
      <div className="cmp-cab" style={{ ...col, gridRow: 2 }} aria-hidden="true">
        <Escudo cat={cat} clubeId={o.clubeId} nome={o.clubeNome} tamanho={48} />
        <span className="cmp-nome">{o.clubeNome}</span>
        <span className={`cmp-tag${o.atual ? "" : " cmp-tag--ext"}`}>{t.negociado ? `${etiqueta} · negociado` : etiqueta}</span>
      </div>
      {celula("papel", "Papel", t.papel, 3)}
      {celula("minutos", "Minutos previstos", `${fmt(t.minutos[0])}–${fmt(t.minutos[1])}`, 4)}
      {celula("salario", "Salário mensal", t.salario, 5, t.salarioNota)}
      {celula("vinculo", "Vínculo", t.vinculo, 6)}
      {celula("prazo", "Prazo", t.prazo, 7)}
      {temBonus && celula("bonus", "Bônus", t.bonus ?? "—", 8)}
      {temCompromisso && celula("compromisso", "Compromisso", t.compromisso ?? "—", 9)}
      <div className={`cmp-estado${selecionada ? " cmp-estado--sel" : ""}`} style={{ ...col, gridRow: 10 }} aria-hidden="true">
        {selecionada ? <><span className="cmp-marca">✓</span> Selecionado</> : "Tocar para escolher"}
      </div>
    </>
  );
}

function DadosTermos({ t, mudou }: { t: Termos; mudou: Set<Campo> }) {
  const linha = (campo: Campo, rotulo: string, valor: string | null) => valor === null ? null : (
    <div className={mudou.has(campo) ? "dado--mudou" : undefined}><dt>{rotulo}{mudou.has(campo) ? " · novo" : ""}</dt><dd>{valor}</dd></div>
  );
  return (
    <dl className="grade-dados">
      {linha("papel", "Papel previsto", t.papel)}
      {linha("minutos", "Minutos previstos", `${fmt(t.minutos[0])}–${fmt(t.minutos[1])}`)}
      {linha("salario", "Salário mensal", t.salarioNota ? `${t.salario} (${t.salarioNota})` : t.salario)}
      {linha("vinculo", "Vínculo", t.vinculo)}
      {linha("prazo", "Prazo", t.prazo)}
      {linha("bonus", "Bônus", t.bonus)}
      {linha("compromisso", "Compromisso", t.compromisso)}
    </dl>
  );
}

/** Negociação em painel inferior: um único pedido por caminho (regra do
 *  motor); a resposta atualiza os termos efetivos da comparação. */
function PainelNegociacao({ cat, c, p, o, erro, enviando, onFechar, onPedir, onUsar }: {
  cat: Catalogo; c: Carreira; p: Pendente; o: OpcaoDecisao; erro: string | null; enviando: boolean;
  onFechar: () => void; onPedir: (pedido: Pedido) => Promise<void>; onUsar: (caminhoId: string) => void;
}) {
  const b = o.baseNegociacao;
  const neg = p.negociacoes?.[b];
  const [pedido, setPedido] = useState<string | null>(null);
  const titulo = `Negociar com o ${o.clubeNome}`;
  if (!neg) {
    const of = termosDoCaminho(cat, c, p, b);
    const disp = of ? pedidosDisponiveis(c, of) : [];
    return (
      <Painel titulo={titulo} onFechar={() => !enviando && onFechar()}
        rodape={<>
          <Cta onClick={() => pedido && void onPedir(pedido as Pedido)} desabilitado={!pedido || enviando}>{enviando ? "Enviando…" : "Enviar pedido"}</Cta>
          <button type="button" className="link" onClick={onFechar} disabled={enviando}>Voltar</button>
        </>}>
        <p className="apoio apoio--muted" style={{ marginTop: 0 }}>Escolha um único pedido. A proposta original continua valendo se o clube recusar, salvo se ele a retirar.</p>
        <Opcoes rotulo="Qual pedido você faz?" valor={pedido} onEscolher={setPedido} opcoes={PEDIDOS.filter((x) => disp.includes(x.id))} />
        {erro && <p className="painel-aviso" role="alert">{erro}</p>}
      </Painel>
    );
  }
  const novos = neg.termos ? termosDe(cat, c, p, `${b}#neg`) : null;
  const originalValida = p.opcoes.some((x) => x.id === b);
  return (
    <Painel titulo={titulo} onFechar={onFechar}
      rodape={novos ? <>
        <Cta onClick={() => onUsar(`${b}#neg`)}>Usar os novos termos</Cta>
        {originalValida && <Cta secundario onClick={() => onUsar(b)}>Manter a proposta original</Cta>}
      </> : <Cta onClick={onFechar}>Voltar à comparação</Cta>}>
      <h3 className="painel-resposta" role="status">{RESPOSTA[neg.resposta]}</h3>
      <p className="meta" style={{ margin: "4px 0 0" }}>Pedido: {PEDIDOS.find((x) => x.id === neg.pedido)?.rotulo}</p>
      <p className="apoio" style={{ fontSize: 17 }}>{neg.razao}</p>
      {novos && <DadosTermos t={novos} mudou={camposAlterados(termosOriginais(cat, c, p, novos.id), novos)} />}
      {!novos && !originalValida && <p className="apoio apoio--muted">Esta proposta saiu da comparação.</p>}
    </Painel>
  );
}
