// Fase 6 (plano de independência) — treino pela v2. Aberto pelo Início e
// pelo Elenco (decisão de 04/11):
// - /carreira/treino: Treinamento semanal (CAP03-T05, complemento 27 col. 1),
//   com a folha do dia (27 col. 2) e os modelos de semana;
// - /carreira/treino/condicao: Condição no treinamento (27 col. 3);
// - /carreira/treino/evolucao?id=: Evolução e condição física (CAP03-T06,
//   28 col. 1 e 2), lida do save.
// O treino tem tudo o que o jogo tem: sábado é dia de jogo, sexta e domingo
// são folgas protegidas (mudá-las mostra o aviso de risco), duração, treino
// individual e os 5 modelos de semana.
import { useState } from "react";
import { PrepGateway } from "../adapters/prep.ts";
import { RISK_FATIGUE, buildEvolution, dayLine, weekRisk, weekStrip, type TrainingData, type TrainingDay } from "../domain/prep.ts";
import { shortName } from "../domain/lineup.ts";
import type { Player } from "../domain/types.ts";
import { Jersey } from "../ui/components.tsx";
import { Sheet } from "../ui/dialog.tsx";
import { IconAlert, IconCheck, IconChevron, IconList, IconMail, IconPitch, IconTraining } from "../ui/icons.tsx";
import { attributeName, learnWeeks, moraleWord, planLabel, planPosition, trainableAttributes } from "../domain/athlete.ts";
import { POSICOES_LINHA, positionName, posicoes } from "../domain/positions.ts";
import { BASE, Link, goBackTo } from "../ui/router.tsx";
import { Head, Loading, errText, useRead } from "./Tactics.tsx";
import "./home.css";
import "./calendar.css";
import "./week.css";
import "./prep.css";
import "./athlete.css";

const TR = `${BASE}/treino`;

function ApplyButton({ applied, onApplied }: { applied: boolean; onApplied: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    if (busy || applied) return;
    setBusy(true); setErr(null);
    const r = await PrepGateway.applyTraining();
    setBusy(false);
    if (r.ok) onApplied(r.evoluiram ? `Treino aplicado: ${r.evoluiram} ${r.evoluiram === 1 ? "jogador evoluiu" : "jogadores evoluíram"}.` : "Treino aplicado: semana de descanso, condição recuperada.");
    else if (r.motivo === "ja-aplicado") onApplied("O treino desta semana já foi aplicado.");
    else setErr(errText(r));
  };
  return (<>
    {err && <p className="inline-error" role="alert">{err}</p>}
    <button type="button" className="cta" aria-disabled={busy || applied || undefined} onClick={go}>{applied ? "Treino da semana já aplicado" : busy ? "Aplicando…" : "Aplicar treino da semana"}</button>
  </>);
}
function Seg<T extends string>({ label, options, value, onChange, disabled, tiles }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void; disabled?: boolean; tiles?: boolean }) {
  const id = `seg-${label.replace(/\W/g, "")}`;
  return (
    <div className="pr-field">
      <span className="pr-label" id={id}>{label}</span>
      <div className={`pr-seg${tiles ? " pr-seg--tiles" : ""}`} role="radiogroup" aria-labelledby={id}>
        {options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} disabled={disabled} className={`pr-seg-btn${value === v ? " is-on" : ""}${tiles ? ` pr-tile pr-tile--${v}` : ""}`} onClick={() => onChange(v)}>{tiles && <span className="pr-tile-g" aria-hidden="true">{TILE_GLYPH[v] || ""}</span>}{l}</button>
        ))}
      </div>
    </div>
  );
}

// ---------- VISUAL-001 (etapa 4): faixa da semana e risco de lesão ----------
const TILE_GLYPH: Record<string, string> = { tecnico: "TÉC", fisico: "FÍS", tatico: "TÁT", descanso: "OFF" };
const STRIP_GLYPH: Record<string, string> = { tecnico: "TÉC", fisico: "FÍS", tatico: "TÁT", descanso: "OFF", jogo: "JOGO" };
function WeekStrip({ d, onDay }: { d: TrainingData; onDay: (x: TrainingDay) => void }) {
  const strip = weekStrip(d);
  return (
    <section className="tw" aria-labelledby="tw-t">
      <h2 className="kicker-caps" id="tw-t">Semana</h2>
      <ol className="tw-days">
        {strip.map((x, i) => {
          const day = d.dias[i];
          const body = (<>
            <span className="tw-abbr">{x.abbr}</span>
            <span className="tw-g">{STRIP_GLYPH[x.kind]}</span>
            <span className="tw-int" aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className={k <= x.intensity ? "is-on" : undefined} />)}</span>
          </>);
          const cls = `tw-day tw-day--${x.kind}${x.warn ? " is-warn" : ""}`;
          return (
            <li key={x.dia}>
              {x.editable
                ? <button type="button" className={cls} onClick={() => onDay(day)} aria-label={`${day.nome}: ${dayLine(day, d.elenco).value}. Editar`}>{body}</button>
                : <span className={cls} aria-label={`${day.nome}: dia de jogo`}>{body}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
function RiskCard({ d }: { d: TrainingData }) {
  const r = weekRisk(d);
  const lv = r.level === "baixo" ? 1 : r.level === "medio" ? 2 : 3;
  const who = r.atRisk ? `${r.names.join(" e ")}${r.atRisk > r.names.length ? ` e mais ${r.atRisk - r.names.length}` : ""} ${r.atRisk === 1 ? "chega" : "chegam"} a ${RISK_FATIGUE}% de fadiga` : `Ninguém chega a ${RISK_FATIGUE}% de fadiga`;
  return (
    <section className={`tw-risk tw-risk--${r.level}`} aria-labelledby="tw-r">
      <div className="tw-risk-top">
        <span className="tw-risk-k" id="tw-r">Risco de lesão</span>
        <b className="tw-risk-v">{r.label}</b>
      </div>
      <span className="tw-meter" aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className={k <= lv ? "is-on" : undefined} />)}</span>
      <p className="tw-risk-why">{who} · {r.intense} {r.intense === 1 ? "dia intenso" : "dias intensos"} · folgas {r.folgas}/2</p>
      <Link className="tw-risk-go" to={`${TR}/condicao`}>Ver elenco</Link>
    </section>
  );
}

// ---------- Folha do dia ----------
function DaySheet({ day, data, onClose, onSaved }: { day: TrainingDay; data: TrainingData; onClose: () => void; onSaved: () => void }) {
  const rest0 = day.foco === "descanso";
  const [foco, setFoco] = useState<string>(day.foco);
  const [intensidade, setInt] = useState<string>(day.intensidade || "moderada");
  const [grupo, setGrupo] = useState<string>(day.grupo || "principal");
  const [duracao, setDur] = useState<number>(day.duracao || data.duracao.padrao[day.intensidade || "moderada"] || 60);
  const [jogador, setJogador] = useState<string | null>(day.jogador);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rest = foco === "descanso";
  const warn = day.protegido && !rest;
  const save = async () => {
    if (busy) return;
    if (!rest && grupo === "individual" && !jogador) { setErr("Escolha o jogador do treino individual."); return; }
    setBusy(true); setErr(null);
    const r = await PrepGateway.saveDay(day.dia, rest ? { foco } : { foco, intensidade, grupo, duracao, jogador: grupo === "individual" ? jogador : null });
    setBusy(false);
    if (r.ok) onSaved(); else setErr(errText(r));
  };
  return (
    <Sheet className="tl" labelledBy="dy-t" onDismiss={busy ? undefined : onClose}>
      <h2 id="dy-t" className="sheet-title">Treino de {day.nome.toLowerCase()}.</h2>
      <span className="tb-bar pr-sheet-bar" aria-hidden="true" />
      <p className="wk-sheet-text">Escolha como o grupo vai treinar.</p>
      <div className="sheet-list pr-day">
        {warn && <p className="pr-warn" role="note"><IconAlert className="pr-warn-ico" />Você está ocupando uma folga protegida ({day.dia === 4 ? "véspera do" : "dia seguinte ao"} jogo): risco maior de fadiga e lesão.</p>}
        <Seg label="Foco" tiles options={[["tecnico", "Técnico"], ["fisico", "Físico"], ["tatico", "Tático"], ["descanso", "Descanso"]]} value={foco} onChange={(v) => { setFoco(v); setErr(null); }} />
        <Seg label="Intensidade" disabled={rest} options={[["leve", "Leve"], ["moderada", "Moderada"], ["intensa", "Intensa"]]} value={intensidade} onChange={(v) => { setInt(v); setDur(data.duracao.padrao[v] || 60); }} />
        {!rest && (
          <div className="pr-field">
            <span className="pr-label" id="dy-d">Duração</span>
            <div className="pr-stepper" role="group" aria-labelledby="dy-d">
              <button type="button" className="pr-step" aria-label="Diminuir duração" disabled={duracao <= data.duracao.min} onClick={() => setDur(Math.max(data.duracao.min, duracao - data.duracao.passo))}>−</button>
              <span className="pr-step-val" aria-live="polite">{duracao} min</span>
              <button type="button" className="pr-step" aria-label="Aumentar duração" disabled={duracao >= data.duracao.max} onClick={() => setDur(Math.min(data.duracao.max, duracao + data.duracao.passo))}>+</button>
            </div>
          </div>
        )}
        <Seg label="Grupo" disabled={rest} options={[["principal", "Elenco"], ["misto", "Misto"], ["individual", "Individual"]]} value={grupo} onChange={setGrupo} />
        {!rest && grupo === "misto" && <p className="wk-note">Misto: elenco principal com o Sub-20.</p>}
        {!rest && grupo === "individual" && (
          <div className="pr-field">
            <span className="pr-label" id="dy-j">Jogador</span>
            <div className="pr-players" role="radiogroup" aria-labelledby="dy-j">
              {data.elenco.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={jogador === p.id} className={`sheet-opt pr-opt${jogador === p.id ? " is-on" : ""}`} onClick={() => { setJogador(p.id); setErr(null); }}>
                  <span>{shortName(p.nome)}<small>{p.posicao} · {p.condicao}%</small></span>{jogador === p.id && <IconCheck className="sheet-check" />}
                </button>
              ))}
            </div>
          </div>
        )}
        {rest0 && !rest && <p className="wk-note">Era {day.protegido ? "folga protegida" : "descanso"}.</p>}
      </div>
      {err && <p className="inline-error" role="alert">{err}</p>}
      <button type="button" className="cta" aria-disabled={busy || undefined} onClick={save}>{busy ? "Salvando…" : "Salvar dia"}</button>
      <button type="button" className="text-btn" disabled={busy} onClick={onClose}>Voltar ao treino</button>
    </Sheet>
  );
}

// ---------- Treinamento semanal ----------
// ---------- SEMANA-001 (R05): comissão técnica ----------
// Sugestão de poupar titulares cansados (aplica recuperação individual),
// treino delegado e atalho para os planos individuais.
const firstName = (n: string) => shortName(n).split(" ")[0];
function Commission({ d, onDone }: { d: TrainingData; onDone: (msg: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const atencao = (d.atencao || []).filter((a) => !(d.planos || {})[a.id]);
  const nPlans = Object.keys(d.planos || {}).length;
  const names = atencao.slice(0, 2).map((a) => shortName(a.name));
  const rest = atencao.length - names.length;
  const spare = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    for (const a of atencao) {
      const r = await PrepGateway.savePlan(a.id, { tipo: "recuperacao" });
      if (!r.ok) { setBusy(false); setErr(errText(r)); return; }
    }
    setBusy(false);
    onDone(`Recuperação aplicada a ${atencao.length} ${atencao.length === 1 ? "jogador" : "jogadores"}.`);
  };
  const delegate = async () => {
    if (busy) return;
    setBusy(true); setErr(null);
    const r = await PrepGateway.delegate(!d.delegado);
    setBusy(false);
    if (r.ok) onDone(d.delegado ? "Você volta a montar o treino." : "A comissão monta o treino a partir desta semana."); else setErr(errText(r));
  };
  return (
    <section className="wk-sec" aria-labelledby="tr-c">
      <h2 className="kicker-caps" id="tr-c">Comissão técnica</h2>
      {atencao.length > 0 && (
        <div className="tr-spare">
          <p className="tr-spare-title">Poupar {names.join(" e ")}{rest > 0 ? ` e mais ${rest}` : ""}</p>
          <p className="tr-spare-sub">A comissão recomenda recuperação para {atencao.length === 1 ? "o titular" : `os ${atencao.length} titulares`} abaixo de 70% de condição.</p>
          <button type="button" className="state-btn tr-spare-btn" aria-disabled={busy || undefined} onClick={spare}>{busy ? "Aplicando…" : "Aplicar recuperação"}</button>
        </div>
      )}
      <Link className="row pr-row" to={`${TR}/individual`}>
        <span className="row-body"><span className="row-title">Ajustar individualmente</span><span className="row-sub">{nPlans ? `${nPlans} ${nPlans === 1 ? "jogador" : "jogadores"} com plano` : "Atributo, recuperação ou posição"}</span></span>
        <IconChevron className="row-chevron" />
      </Link>
      <button type="button" role="switch" aria-checked={!!d.delegado} className="row pr-row tr-delegate" onClick={delegate}>
        <span className="row-body"><span className="row-title">Delegar à comissão</span>
          <span className="row-sub">{d.delegado && d.comissao ? `Esta semana: ${d.comissao.nome} · ${d.comissao.motivo}` : "Ajustar a carga conforme o calendário"}</span></span>
        <span className={`tr-switch${d.delegado ? " is-on" : ""}`} aria-hidden="true" />
      </button>
      {err && <p className="inline-error" role="alert">{err}</p>}
    </section>
  );
}

export function TrainingWeek({ onChanged }: { onChanged: () => void }) {
  const [data, reload] = useRead(PrepGateway.training);
  const [day, setDay] = useState<TrainingDay | null>(null);
  const [models, setModels] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return <Loading data={data}>{() => {
    const d = data as TrainingData;
    const model = d.modelos.find((m) => m.id === d.modelo);
    const done = (m: string | null) => { setMsg(m); reload(); onChanged(); };
    return (
      <div className="wk pr tl tr-week">
        <Head ctx="Treino" back={`${BASE}/`} />
        <h1 className="screen-title">Treino da semana</h1>
        <WeekStrip d={d} onDay={setDay} />
        <RiskCard d={d} />
        <Commission d={d} onDone={done} />
        <section className="wk-sec" aria-labelledby="tr-k">
          <h2 className="kicker-caps" id="tr-k">Esquema da semana</h2>
          <button type="button" className="row pr-row" onClick={() => setModels(true)}><span className="row-body"><span className="row-title">Modelo da semana</span></span><span className="row-sub pr-val">{model ? model.nome : "Personalizado"}</span><IconChevron className="row-chevron" /></button>
          {d.dias.map((x) => {
            const l = dayLine(x, d.elenco);
            return l.editable ? (
              <button key={x.dia} type="button" className="row pr-row" onClick={() => setDay(x)} aria-label={`${x.nome}: ${l.value}. Editar`}>
                <span className="row-body"><span className="row-title">{x.nome}</span></span>
                <span className={`row-sub pr-val${l.warn ? " pr-val--warn" : ""}`}>{l.warn && <IconAlert className="pr-mini-ico" />}{l.value}</span><IconChevron className="row-chevron" />
              </button>
            ) : (
              <div key={x.dia} className="row pr-row pr-row--fixed"><span className="row-body"><span className="row-title">{x.nome}</span></span><span className="row-sub pr-val">{l.value}</span></div>
            );
          })}
        </section>
        <section className="wk-sec" aria-labelledby="tr-s">
          <h2 className="kicker-caps" id="tr-s">Elenco nesta semana</h2>
          <dl className="wk-list">
            <div className="wk-item"><dt>Fadiga média</dt><dd className={d.resumo.fadigaMedia >= 70 ? "is-neg" : undefined}>{d.resumo.fadigaMedia}%</dd></div>
            <div className="wk-item"><dt>Moral do elenco</dt><dd className={d.resumo.moral < 50 ? "is-neg" : undefined}>{d.resumo.moral}%</dd></div>
            <div className="wk-item"><dt>Folgas protegidas</dt><dd className={d.resumo.folgas < 2 ? "is-neg" : undefined}>{d.resumo.folgas}/2</dd></div>
          </dl>
          <Link className="row pr-row" to={`${TR}/condicao`}><span className="row-body"><span className="row-title">Elenco — condição física</span></span><span className="row-sub pr-val">Ver</span><IconChevron className="row-chevron" /></Link>
        </section>
        <div className="cal-foot">
          <p className="sr-only" role="status" aria-live="polite">{msg || ""}</p>
          {msg && <p className="pr-ok" aria-hidden="true">{msg}</p>}
          <ApplyButton applied={d.aplicado} onApplied={done} />
          <button type="button" className="link-back" onClick={() => goBackTo(`${BASE}/`)}>Voltar ao clube</button>
        </div>
        {day && <DaySheet key={day.dia} day={day} data={d} onClose={() => setDay(null)} onSaved={() => { setDay(null); done(`Treino de ${day.nome.toLowerCase()} salvo.`); }} />}
        {models && (
          <Sheet className="tl" labelledBy="md-t" onDismiss={busy ? undefined : () => setModels(false)}>
            <h2 id="md-t" className="sheet-title">Modelo da semana</h2>
            <p className="wk-sheet-text">Troca o plano dos dias de treino. Sábado (jogo) e as folgas de sexta e domingo continuam.</p>
            <div className="sheet-list" role="radiogroup" aria-labelledby="md-t">
              {d.modelos.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={d.modelo === m.id} disabled={busy} className={`sheet-opt pr-opt${d.modelo === m.id ? " is-on" : ""}`} data-autofocus={d.modelo === m.id || undefined}
                  onClick={async () => { setBusy(true); setErr(null); const r = await PrepGateway.applyModel(m.id); setBusy(false); if (r.ok) { setModels(false); done(`Modelo “${m.nome}” aplicado.`); } else setErr(errText(r)); }}>
                  <span>{m.nome}<small>{m.descricao}</small></span>{d.modelo === m.id && <IconCheck className="sheet-check" />}
                </button>
              ))}
            </div>
            {err && <p className="inline-error" role="alert">{err}</p>}
            <button type="button" className="text-btn" disabled={busy} onClick={() => setModels(false)}>Cancelar</button>
          </Sheet>
        )}
      </div>
    );
  }}</Loading>;
}

// ---------- Condição no treinamento ----------
export function TrainingCondition({ onChanged }: { onChanged: () => void }) {
  const [data, reload] = useRead(PrepGateway.training);
  const [msg, setMsg] = useState<string | null>(null);
  return <Loading data={data}>{() => {
    const d = data as TrainingData;
    const list = d.elenco.slice().sort((a, b) => a.condicao - b.condicao);
    const nRisk = list.filter((p) => p.fadigaProjetada >= RISK_FATIGUE).length;
    return (
      <div className="wk pr tl">
        <Head ctx="Treino" back={TR} />
        <h1 className="screen-title">Condição do elenco</h1>
        {/* AUDITORIA-TELAS-006 (TL-067): menor condição primeiro, valor na
            própria linha; alerta só para quem corre risco. */}
        <p className="screen-sub">{nRisk ? `${nRisk} ${nRisk === 1 ? "atleta em risco" : "atletas em risco"} de lesão com o treino desta semana.` : "Ninguém em risco de lesão com o treino desta semana."}</p>
        <section className="wk-sec" aria-label="Condição física">
          <ul className="pr-plist">
            {list.map((p) => {
              const risk = p.fadigaProjetada >= RISK_FATIGUE;
              return (
                <li key={p.id}>
                  <Link className="row pr-prow" to={`${TR}/evolucao?id=${encodeURIComponent(p.id)}`}>
                    <Jersey value="" size={40} />
                    <span className="row-body"><span className="row-title">{shortName(p.nome)}</span><span className="row-sub">{p.posicao}</span></span>
                    <span className={`row-value cd-val${risk ? " is-risk" : ""}`} aria-label={`Condição ${p.condicao}%`}>{p.condicao}%</span>
                    <IconChevron className="row-chevron" />
                  </Link>
                  {risk && <p className="pr-risk"><IconAlert className="pr-mini-ico" />Risco de lesão: chega a {p.fadigaProjetada}% de fadiga com o treino desta semana.</p>}
                </li>
              );
            })}
          </ul>
        </section>
        <div className="cal-foot">
          <p className="sr-only" role="status" aria-live="polite">{msg || ""}</p>
          {msg && <p className="pr-ok" aria-hidden="true">{msg}</p>}
          <ApplyButton applied={d.aplicado} onApplied={(m) => { setMsg(m); reload(); onChanged(); }} />
          <button type="button" className="link-back" onClick={() => goBackTo(TR)}>Voltar ao treino</button>
        </div>
      </div>
    );
  }}</Loading>;
}

// ---------- Evolução e condição física ----------
export function Evolution({ player }: { player: Player }) {
  const m = buildEvolution(player);
  return (
    <div className="wk pr tl">
      <Head ctx="Evolução" back={`${TR}/condicao`} />
      <h1 className="screen-title">Evolução</h1>
      <p className="screen-sub">{m.empty ? "A evolução aparece conforme você joga." : "Acompanhe fadiga e desenvolvimento."}</p>
      <section className="wk-sec">
        <Link className="row pr-prow" to={`${BASE}/elenco/jogador?id=${encodeURIComponent(player.id)}`}>
          <Jersey value="" size={40} />
          <span className="row-body"><span className="row-title">{m.name}</span><span className="row-sub">{m.position}</span></span>
          <IconChevron className="row-chevron" />
        </Link>
        <dl className="wk-list">
          <div className="wk-item"><dt>Condição atual</dt><dd>{m.condition}</dd></div>
          {m.empty && <div className="wk-item"><dt>Overall · potencial</dt><dd>{m.potential}</dd></div>}
        </dl>
        {m.empty && <p className="wk-note">Ainda não há histórico de fadiga ou evolução.</p>}
      </section>
      {m.fatigue.length > 0 && (
        <section className="wk-sec" aria-labelledby="ev-f"><h2 className="kicker-caps" id="ev-f">Fadiga por rodada</h2>
          <dl className="wk-list">{m.fatigue.map((f) => <div key={f.label} className="wk-item"><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>
      )}
      {!m.empty && (
        <section className="wk-sec" aria-labelledby="ev-o"><h2 className="kicker-caps" id="ev-o">Overall por temporada</h2>
          <dl className="wk-list">
            {m.seasons.map((s) => <div key={s.label} className="wk-item"><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
            <div className="wk-item"><dt>Overall atual · potencial</dt><dd>{m.potential}</dd></div>
          </dl>
          {!m.seasons.length && <p className="wk-note">O overall de cada temporada aparece a partir da próxima virada.</p>}
        </section>
      )}
      {m.injuries.length > 0 && (
        <section className="wk-sec" aria-labelledby="ev-l"><h2 className="kicker-caps" id="ev-l">Lesões recentes</h2>
          <dl className="wk-list">{m.injuries.map((f, i) => <div key={i} className="wk-item"><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>
      )}
      <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(`${TR}/condicao`)}>Voltar</button></div>
    </div>
  );
}


// ---------- SEMANA-001 (R05): plano individual ----------
// /treino/individual: quem tem plano e o elenco; ?id=: o plano do atleta.
type PlanPick = "nenhum" | "recuperacao" | "atributo" | "posicao";
export function IndividualList({ squad }: { squad: Player[] }) {
  const [data] = useRead(PrepGateway.training);
  return <Loading data={data}>{() => {
    const d = data as TrainingData;
    const ids = new Set(d.elenco.map((e) => String(e.id)));
    const list = squad.filter((p) => ids.has(String(p.id)));
    const planos = d.planos || {};
    const withPlan = list.filter((p) => planos[String(p.id)]);
    const attention = new Set((d.atencao || []).map((a) => a.id));
    const row = (p: Player) => (
      <Link key={p.id} className="row pr-row" to={`${TR}/individual?id=${encodeURIComponent(p.id)}`}>
        <span className="row-body"><span className="row-title">{shortName(p.name)}</span>
          <span className="row-sub">{planLabel(planos[String(p.id)], p.age)}{attention.has(String(p.id)) && !planos[String(p.id)] ? " · comissão sugere poupar" : ""}</span></span>
        <span className="row-sub pr-val">{Math.round(p.condition ?? 100)}%</span><IconChevron className="row-chevron" />
      </Link>
    );
    return (
      <div className="wk pr tl">
        <Head ctx="Treino" back={TR} />
        <h1 className="screen-title">Plano individual</h1>
        <p className="screen-sub">Um plano por atleta, aplicado na semana de treino.</p>
        {withPlan.length > 0 && <section className="wk-sec" aria-labelledby="ti-w"><h2 className="kicker-caps" id="ti-w">Com plano</h2>{withPlan.map(row)}</section>}
        <section className="wk-sec" aria-labelledby="ti-a"><h2 className="kicker-caps" id="ti-a">Elenco</h2>{list.filter((p) => !planos[String(p.id)]).map(row)}</section>
        <div className="cal-foot"><button type="button" className="link-back" onClick={() => goBackTo(TR)}>Voltar ao treino</button></div>
      </div>
    );
  }}</Loading>;
}

export function IndividualPlan({ player, onChanged }: { player: Player; onChanged: () => void }) {
  const [data, reload] = useRead(PrepGateway.training);
  const [pick, setPick] = useState<PlanPick | null>(null);
  const [attr, setAttr] = useState<string | null>(null);
  const [pos, setPos] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"atributo" | "posicao" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  return <Loading data={data}>{() => {
    const d = data as TrainingData;
    const cur = (d.planos || {})[String(player.id)];
    const kind: PlanPick = pick ?? (cur ? cur.tipo : "nenhum");
    const at = attr ?? (cur && cur.tipo === "atributo" ? cur.atributo! : null);
    const gp = pos ?? (cur && cur.tipo === "posicao" ? planPosition(cur) || null : null);
    const recommended = (d.atencao || []).some((a) => a.id === String(player.id));
    const attrs = trainableAttributes(player);
    // POSICOES-001: as posições que ele ainda pode aprender (até 3 secundárias).
    const learnable = POSICOES_LINHA.filter((x) => posicoes.podeAprender(player, x));
    const weeks = learnWeeks(player.age);
    const canLearn = learnable.length > 0;
    const save = async () => {
      if (busy) return;
      if (kind === "atributo" && !at) { setSheet("atributo"); return; }
      if (kind === "posicao" && !gp) { setSheet("posicao"); return; }
      setBusy(true); setErr(null);
      const r = await PrepGateway.savePlan(player.id, kind === "nenhum" ? null : kind === "atributo" ? { tipo: "atributo", atributo: at! } : kind === "posicao" ? { tipo: "posicao", posicao: gp! } : { tipo: "recuperacao" });
      setBusy(false);
      if (!r.ok) { setErr(errText(r)); return; }
      setPick(null); setAttr(null); setPos(null);
      setMsg(kind === "nenhum" ? "Plano retirado." : "Plano salvo. Vale a partir do treino desta semana.");
      reload(); onChanged();
    };
    const opt = (k: PlanPick, title: string, sub: string, Icon: typeof IconCheck) => (
      <button key={k} type="button" role="radio" aria-checked={kind === k} className={`row pr-row ti-opt${kind === k ? " is-on" : ""}`}
        onClick={() => { setPick(k); setMsg(null); if (k === "atributo" && !at) setSheet("atributo"); if (k === "posicao" && !gp) setSheet("posicao"); }}>
        <Icon className="row-icon" />
        <span className="row-body"><span className="row-title">{title}</span><span className="row-sub">{sub}</span></span>
        {kind === k ? <IconCheck className="row-chevron" /> : <IconChevron className="row-chevron" />}
      </button>
    );
    return (
      <div className="wk pr tl">
        <Head ctx="Treino" back={`${TR}/individual`} />
        <h1 className="screen-title">Plano individual</h1>
        <p className="screen-sub">{shortName(player.name)} · {positionName(player)}{(player as { camisa?: number | null }).camisa ? ` · Camisa ${(player as { camisa?: number | null }).camisa}` : ""}</p>
        <dl className="at-stats ti-stats">
          <div><dt>Condição</dt><dd>{Math.round(player.condition ?? 100)}%</dd></div>
          <div><dt>Moral</dt><dd>{moraleWord(player.morale ?? 70)}</dd></div>
          <div><dt>Geral</dt><dd>{player.overall}</dd></div>
        </dl>
        <section className="wk-sec" aria-labelledby="ti-p">
          <h2 className="kicker-caps" id="ti-p">Plano da semana</h2>
          <div role="radiogroup" aria-labelledby="ti-p">
            {opt("recuperacao", "Recuperação", recommended ? "Recomendado pela comissão" : "+15% de condição por semana", IconCheck)}
            {opt("atributo", "Treino específico", at ? `${attributeName(at)} · uma tentativa por semana` : "Escolha um atributo", IconTraining)}
            {canLearn || (cur && cur.tipo === "posicao") ? opt("posicao", "Aprender posição", gp ? `${posicoes.rotulo(gp)} · adaptação gradual${cur && cur.tipo === "posicao" && planPosition(cur) === gp ? ` (${cur.semanas || 0}/${weeks})` : ` (${weeks} semanas)`}` : "Adaptação gradual", IconPitch) : null}
            {opt("nenhum", "Sem plano", "Treina com o grupo", IconList)}
          </div>
          {cur && cur.tipo === "atributo" && cur.teto != null && <p className="wk-note">Limite de evolução da temporada atingido: o treino específico só volta a render na próxima temporada.</p>}
        </section>
        <section className="wk-sec" aria-labelledby="ti-g">
          <h2 className="kicker-caps" id="ti-g">Gestão do atleta</h2>
          <Link className="row pr-row" to={`${BASE}/elenco/conversa?id=${encodeURIComponent(player.id)}`}><IconMail className="row-icon" /><span className="row-body"><span className="row-title">Conversar com {firstName(player.name)}</span><span className="row-sub">Minutos e papel no elenco</span></span><IconChevron className="row-chevron" /></Link>
          <Link className="row pr-row" to={`${BASE}/elenco/ficha?id=${encodeURIComponent(player.id)}`}><IconList className="row-icon" /><span className="row-body"><span className="row-title">Contrato e mercado</span><span className="row-sub">Renovar, oferecer ou rescindir</span></span><IconChevron className="row-chevron" /></Link>
        </section>
        <div className="cal-foot">
          <p className="sr-only" role="status" aria-live="polite">{msg || ""}</p>
          {msg && <p className="pr-ok" aria-hidden="true">{msg}</p>}
          {err && <p className="inline-error" role="alert">{err}</p>}
          <button type="button" className="cta" aria-disabled={busy || undefined} onClick={save}>{busy ? "Salvando…" : "Salvar plano"}</button>
        </div>
        {sheet === "atributo" && (
          <Sheet className="tl" labelledBy="ti-at" onDismiss={() => setSheet(null)}>
            <h2 id="ti-at" className="sheet-title">Treino específico</h2>
            <p className="wk-sheet-text">Atributos que pesam na posição dele. O ganho respeita o potencial e o limite de evolução da temporada.</p>
            <div className="sheet-list" role="radiogroup" aria-labelledby="ti-at">
              {attrs.map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={at === a.id} className={`sheet-opt pr-opt${at === a.id ? " is-on" : ""}`} onClick={() => { setAttr(a.id); setPick("atributo"); setSheet(null); }}>
                  <span>{a.nome}<small>Hoje {a.valor}</small></span>{at === a.id && <IconCheck className="sheet-check" />}
                </button>
              ))}
            </div>
          </Sheet>
        )}
        {sheet === "posicao" && (
          <Sheet className="tl" labelledBy="ti-ps" onDismiss={() => setSheet(null)}>
            <h2 id="ti-ps" className="sheet-title">Aprender posição</h2>
            <p className="wk-sheet-text">{weeks} semanas de adaptação{(player.age ?? 99) <= 23 ? " (jovem aprende mais rápido)" : ""}. Depois ele rende 95% nessa posição, no perfil e na escalação. Máximo de 3 posições secundárias.</p>
            <div className="sheet-list" role="radiogroup" aria-labelledby="ti-ps">
              {learnable.map((g) => (
                <button key={g} type="button" role="radio" aria-checked={gp === g} className={`sheet-opt pr-opt${gp === g ? " is-on" : ""}`} onClick={() => { setPos(g); setPick("posicao"); setSheet(null); }}>
                  <span>{posicoes.rotulo(g)}<small>{g}</small></span>{gp === g && <IconCheck className="sheet-check" />}
                </button>
              ))}
            </div>
          </Sheet>
        )}
      </div>
    );
  }}</Loading>;
}
