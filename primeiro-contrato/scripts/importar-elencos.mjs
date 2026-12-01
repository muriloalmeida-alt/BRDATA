// Gera o arquivo versionado dos elencos reais (PC-009) a partir dos retratos
// congelados do Touchline (server/frozen-catalog/snapshot-*.json, Sportmonks,
// temporada 2026). Só entram clubes do catálogo do Primeiro Contrato e
// jogadores com setor (goleiro, defensor, meia, atacante).
// Uso: node scripts/importar-elencos.mjs [versao]
// Grava public/elencos/<versao>.json e ativo.json. Versões são imutáveis.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const versao = process.argv[2] || "2026.12-1";
const pasta = path.join(raiz, "..", "server/frozen-catalog");
const ativoCat = JSON.parse(fs.readFileSync(path.join(raiz, "public/catalogo/ativo.json"), "utf8"));
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, "public/catalogo", ativoCat.arquivo), "utf8"));
const ids = new Set(catalogo.clubes.map((c) => String(c.id)));
const SETOR = { Goalkeeper: "G", Defender: "D", Midfielder: "M", Attacker: "A" };

// Ligas primeiro; as copas (andinos, UEFA extra) só completam quem faltar.
const arquivos = fs.readdirSync(pasta).filter((f) => /^snapshot-.*\.json$/.test(f))
  .sort((a, b) => Number(/conmebol|uefa/.test(a)) - Number(/conmebol|uefa/.test(b)) || a.localeCompare(b));
const clubes = {};
const fontes = [];
let semSetor = 0;
for (const f of arquivos) {
  const d = JSON.parse(fs.readFileSync(path.join(pasta, f), "utf8"));
  let usados = 0;
  for (const [tid, ps] of Object.entries(d.playersByTeamId || {})) {
    if (!ids.has(tid) || clubes[tid]) continue;
    const lista = [];
    const vistos = new Set();
    for (const p of ps) {
      const s = SETOR[p.position];
      if (!s) { semSetor++; continue; }
      if (vistos.has(p.id)) continue;
      vistos.add(p.id);
      lista.push([p.id, String(p.name || "").trim(), s, p.age || 0, p.games || 0, p.goals || 0, p.assists || 0]);
    }
    if (lista.length) { clubes[tid] = lista; usados++; }
  }
  if (usados) fontes.push({ arquivo: f, competicao: d.name || d.competitionId, capturado: d.capturedAt || null, clubes: usados });
}
const dados = {
  versao, geradoEm: "2026-12-01", anoReferencia: 2026,
  fonte: "Touchline (BRDATA: server/frozen-catalog, retratos Sportmonks da temporada 2026)",
  campos: ["id", "nome", "setor (G/D/M/A)", "idade", "jogos", "gols", "assistencias"],
  fontes, clubes,
};
const destino = path.join(raiz, "public/elencos");
fs.mkdirSync(destino, { recursive: true });
const arquivo = path.join(destino, `${versao}.json`);
const txt = JSON.stringify(dados);
if (fs.existsSync(arquivo) && fs.readFileSync(arquivo, "utf8") !== txt) {
  console.error(`A versão ${versao} já foi publicada com outro conteúdo. Versões são imutáveis: use uma versão nova.`);
  process.exit(1);
}
fs.writeFileSync(arquivo, txt);
fs.writeFileSync(path.join(destino, "ativo.json"), JSON.stringify({ versao, arquivo: `${versao}.json` }));
const jogadores = Object.values(clubes).reduce((n, l) => n + l.length, 0);
console.log(JSON.stringify({ versao, clubes: Object.keys(clubes).length, jogadores, semSetor, bytes: txt.length }));
