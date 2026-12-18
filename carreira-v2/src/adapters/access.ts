// Acesso (fase 2 do plano de independência): criar carreira e recompensa
// diária pela v2. Tudo passa pelo motor (adapters/engine.ts), com as mesmas
// funções da versão anterior (comandos competicoes, escolherCompeticao,
// criarCarreira, recompensa, receberRecompensa da ponte).
import { engine } from "./engine.ts";
import type { NewOptions } from "../domain/newcareer.ts";

export interface ClubOption { id: string; nome: string; sigla: string | null; escudo: string | null; cidade: string | null }
export type RewardType = "coins" | "boost" | "scout_token" | "premium_pack";
export interface DailyRewardState { dia: number; recebidaHoje: boolean; ciclo: { dia: number; tipo: RewardType; valor: number | null }[] }
export type Result<T = object> = ({ ok: true } & T) | { ok: false; motivo?: string; mensagem?: string | null };

async function run<T>(name: string, ...args: unknown[]): Promise<T> {
  const s = await engine.get();
  return await s.run<T | Promise<T>>(name, ...args);
}

export const AccessGateway = {
  chooseCompetition: (id: string) => run<Result<{ competicao: string; clubes: ClubOption[] }>>("escolherCompeticao", id),
  // ONBOARDING-001: países, ligas e copas do novo save; contagem de atletas
  // do Mercado; prévia do clube (elenco, orçamento, objetivo); e a criação
  // com a configuração do mundo (sem ela: como antes).
  options: () => run<NewOptions>("opcoesDoNovoSave"),
  marketCount: (config: { ligas: string[]; copas: Record<string, boolean> }, clubId: string, liga: string) => run<Result<{ atletas: number }>>("contagemDoMercado", config, clubId, liga),
  clubPreview: (clubId: string) => run<Result<{ elenco: number; orcamento: number | null; moeda?: string; objetivo: string | null }>>("previaDoClube", clubId),
  // INICIO-NOTICIAS-001: a carreira nasce com o diário do 1º dia (abrir as
  // Notícias depois não precisa gravar de novo).
  createCareer: async (clubId: string, config?: { ligas: string[]; copas: Record<string, boolean> }) => {
    const r = await run<Result>("criarCarreira", clubId, config);
    if (r.ok) { try { await run<Result>("garantirDia"); } catch { /* o Início cria ao abrir */ } }
    return r;
  },
  dailyReward: () => run<DailyRewardState>("recompensa"),
  claimDailyReward: () => run<Result<{ dia: number; tipo: RewardType; detalhe: string }>>("receberRecompensa"),
};
