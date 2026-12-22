// Acessibilidade e erros de JavaScript: abre as páginas no Chrome (celular e computador),
// roda o axe-core (Deque) e anota qualquer erro de JavaScript que aparecer no console.
// Só lista as violações confirmadas (o que o axe marca como "revisar" fica de fora).
//
// Uso (com o site servido em http://127.0.0.1:8080):
//   node .github/qualidade/acessibilidade.mjs http://127.0.0.1:8080
// Sai com código 1 se achar problema (o workflow trata isso como aviso).
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";

const base = (process.argv[2] || "http://127.0.0.1:8080").replace(/\/$/, "");
// PAGINAS=termos.html node ... testa só uma página (útil pra rodar no computador)
const paginas = (process.env.PAGINAS || "index.html,privacidade.html,termos.html").split(",");
const telas = {
  celular: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  computador: { viewport: { width: 1440, height: 900 } },
};
const regras = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

// Texto de aviso do GitHub: escapa o que quebraria o comando ::warning::
const esc = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const escProp = (s) => esc(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

const navegador = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

const linhas = [];
const bruto = [];
let problemas = 0;

for (const [tela, cfg] of Object.entries(telas)) {
  for (const pagina of paginas) {
    const ctx = await navegador.newContext({ ...cfg, locale: "pt-BR", reducedMotion: "no-preference" });
    const page = await ctx.newPage();
    const errosJs = [];
    page.on("pageerror", (e) => errosJs.push(e.message));
    // "Failed to load resource" já aparece abaixo com o nome do arquivo, então não repete aqui.
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errosJs.push(m.text());
    });
    page.on("requestfailed", (r) => {
      if (r.url().startsWith(base)) errosJs.push(`Não carregou: ${r.url().slice(base.length + 1)} (${r.failure()?.errorText})`);
    });
    page.on("response", (r) => {
      if (r.url().startsWith(base) && r.status() >= 400) errosJs.push(`Arquivo não encontrado (${r.status()}): ${r.url().slice(base.length + 1)}`);
    });

    await page.goto(`${base}/${pagina}`, { waitUntil: "load" });
    // Rola até o fim pra carregar as imagens "lazy", abre as perguntas/módulos fechados e volta pro topo.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      document.querySelectorAll("details").forEach((d) => { d.open = true; });
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(800);

    const r = await new AxeBuilder({ page }).withTags(regras).analyze();
    bruto.push({ tela, pagina, violations: r.violations, errosJs });

    for (const v of r.violations) {
      problemas++;
      const alvos = v.nodes.slice(0, 5).map((n) => `\`${n.target.join(" ")}\``).join(", ");
      linhas.push(`- **${tela} · ${pagina}** · ${v.help} (\`${v.id}\`, ${v.impact}, ${v.nodes.length} elemento(s)): ${alvos}`);
      console.log(`[${tela}] ${pagina}: ${v.id} (${v.impact}) ${v.help} — ${v.nodes.length} elemento(s)`);
      for (const n of v.nodes.slice(0, 5)) console.log(`    ${n.target.join(" ")}`);
      console.log(`::warning title=${escProp(`Acessibilidade (${v.id})`)}::${esc(`${tela}, ${pagina}: ${v.help} (${v.nodes.length} elemento(s)). Mais em ${v.helpUrl}`)}`);
    }
    for (const e of [...new Set(errosJs)]) {
      problemas++;
      linhas.push(`- **${tela} · ${pagina}** · Erro de JavaScript/carregamento: ${e.slice(0, 300)}`);
      console.log(`[${tela}] ${pagina}: ERRO ${e}`);
      console.log(`::warning title=${escProp("Erro de JavaScript")}::${esc(`${tela}, ${pagina}: ${e.slice(0, 300)}`)}`);
    }
    await ctx.close();
  }
}
await navegador.close();

mkdirSync("relatorios", { recursive: true });
writeFileSync("relatorios/acessibilidade.json", JSON.stringify(bruto, null, 2));

const md = [
  "### Acessibilidade e erros de JavaScript (axe-core)",
  "",
  problemas
    ? `Encontrei ${problemas} ponto(s) pra corrigir:\n\n${linhas.join("\n")}`
    : "Nenhum problema de acessibilidade nem erro de JavaScript (index, privacidade e termos; celular e computador).",
  "",
].join("\n");
console.log("\n" + md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
process.exit(problemas ? 1 : 0);
