#!/usr/bin/env python3
"""Transforma a saída das ferramentas em avisos fáceis de ler no GitHub Actions.

Rode na raiz do site:
  python3 .github/qualidade/relatorio.py html relatorios/html-validate.json
  python3 .github/qualidade/relatorio.py css relatorios/stylelint.json
  python3 .github/qualidade/relatorio.py arquivos
  python3 .github/qualidade/relatorio.py lighthouse relatorios

Cada comando mostra o resultado no log, cria avisos amarelos na página da execução,
escreve uma seção no resumo e sai com código 1 se achou problema
(no workflow isso vira só um aviso: nada é bloqueado).
"""
import json
import os
import re
import sys
from pathlib import Path

RAIZ = Path.cwd()
RESUMO = os.environ.get("GITHUB_STEP_SUMMARY")
NO_GITHUB = os.environ.get("GITHUB_ACTIONS") == "true"

# Limites de peso por arquivo (o site no ar hoje fica bem abaixo disso)
LIMITE_IMAGEM_KB = 200
LIMITE_VIDEO_KB = 2048
IMAGENS = {".webp", ".jpg", ".jpeg", ".png", ".gif", ".avif", ".svg"}
VIDEOS = {".mp4", ".webm", ".mov"}


def esc(texto):
    return str(texto).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def esc_prop(texto):
    return esc(texto).replace(":", "%3A").replace(",", "%2C")


def aviso(msg, titulo, arquivo=None, linha=None, coluna=None):
    """Aviso amarelo no GitHub (no terminal, só uma linha comum)."""
    if not NO_GITHUB:
        onde = f"{arquivo}:{linha}" if arquivo and linha else (arquivo or "")
        print(f"  AVISO [{titulo}] {onde} {msg}")
        return
    props = [f"title={esc_prop(titulo)}"]
    if arquivo:
        props.insert(0, f"file={esc_prop(arquivo)}")
        if linha:
            props.append(f"line={int(linha)}")
        if coluna:
            props.append(f"col={int(coluna)}")
    print(f"::warning {','.join(props)}::{esc(msg)}")


def resumo(md):
    if RESUMO:
        with open(RESUMO, "a", encoding="utf-8") as f:
            f.write(md.rstrip() + "\n\n")
    else:
        print("\n" + md)


def rel(caminho):
    try:
        return os.path.relpath(caminho, RAIZ)
    except ValueError:
        return caminho


def ler_json(caminho):
    try:
        with open(caminho, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        print(f"Não consegui ler {caminho}: {e}")
        return None


# ---------------------------------------------------------------- HTML
def cmd_html(caminho):
    dados = ler_json(caminho)
    if dados is None:
        resumo("### HTML (html-validate)\n\nA ferramenta não rodou: veja o log deste passo.")
        return 1
    itens = []
    for arq in dados:
        nome = rel(arq["filePath"])
        for m in arq.get("messages", []):
            itens.append((nome, m.get("line"), m.get("column"), m.get("ruleId"), m.get("message")))
    if not itens:
        resumo("### HTML (html-validate)\n\nTudo certo nos arquivos `.html`.")
        return 0
    linhas = []
    for nome, lin, col, regra, msg in itens:
        print(f"{nome}:{lin}:{col}  {msg}  ({regra})")
        aviso(f"{msg} (regra {regra})", f"HTML: {regra}", nome, lin, col)
        linhas.append(f"| `{nome}` | {lin} | {msg} | [{regra}](https://html-validate.org/rules/{regra}.html) |")
    resumo("### HTML (html-validate)\n\n"
           f"{len(itens)} ponto(s) pra corrigir:\n\n"
           "| Arquivo | Linha | Problema | Regra |\n|---|---|---|---|\n" + "\n".join(linhas))
    return 1


# ---------------------------------------------------------------- CSS
def cmd_css(caminho):
    dados = ler_json(caminho)
    if dados is None:
        resumo("### CSS (stylelint)\n\nA ferramenta não rodou: veja o log deste passo.")
        return 1
    itens = []
    for arq in dados:
        nome = rel(arq["source"])
        for w in arq.get("warnings", []):
            itens.append((nome, w.get("line"), w.get("column"), w.get("rule"), w.get("text")))
        for w in arq.get("invalidOptionWarnings", []):
            itens.append((nome, None, None, "configuração", w.get("text")))
    if not itens:
        resumo("### CSS (stylelint)\n\nTudo certo no CSS.")
        return 0
    linhas = []
    for nome, lin, col, regra, msg in itens:
        print(f"{nome}:{lin}:{col}  {msg}")
        aviso(msg, f"CSS: {regra}", nome, lin, col)
        linhas.append(f"| `{nome}` | {lin or ''} | {msg} |")
    resumo("### CSS (stylelint)\n\n"
           f"{len(itens)} ponto(s) pra corrigir:\n\n"
           "| Arquivo | Linha | Problema |\n|---|---|---|\n" + "\n".join(linhas))
    return 1


# ---------------------------------------------------------------- ARQUIVOS
ATRIB = re.compile(r'\b(?:data-src|data-src-celular|poster)\s*=\s*"([^"]+)"', re.I)
URL_CSS = re.compile(r'(?<![\w.$])url\(\s*[\'"]?([^\'")]+)[\'"]?\s*\)', re.I)
PARECE_CAMINHO = re.compile(r"^[\w./%~@-]+(\?[^\s]*)?(#[^\s]*)?$")
SITE = "https://ggcustom.com.br/"


def local(ref):
    """True se a referência aponta pra um arquivo do próprio site."""
    ref = ref.strip()
    if not ref or ref.startswith(("#", "data:", "mailto:", "tel:", "javascript:")):
        return False
    if ref.startswith(SITE):
        return True
    if not PARECE_CAMINHO.match(ref):  # trecho de código JavaScript, não um caminho
        return False
    return not re.match(r"^[a-z][a-z0-9+.-]*:|^//", ref, re.I)


def caminho_local(ref, base_dir):
    ref = ref.strip()
    if ref.startswith(SITE):
        ref = ref[len(SITE):]
        base_dir = RAIZ
    ref = ref.split("#")[0].split("?")[0]
    if ref.startswith("/"):
        return (RAIZ / ref.lstrip("/")).resolve()
    return (base_dir / ref).resolve()


def cmd_arquivos():
    html = sorted(RAIZ.glob("*.html"))
    css = sorted((RAIZ / "css").glob("**/*.css")) if (RAIZ / "css").is_dir() else []
    js = sorted((RAIZ / "js").glob("**/*.js")) if (RAIZ / "js").is_dir() else []
    faltando, textos = [], []

    # 1) Arquivos citados em lugares que o lychee não confere (data-src, poster, og:image, url() do CSS)
    for arq in html:
        txt = arq.read_text(encoding="utf-8", errors="replace")
        textos.append(txt)
        refs = [(m.group(1), m.start()) for m in ATRIB.finditer(txt)]
        refs += [(m.group(1), m.start()) for m in re.finditer(r'<meta[^>]+content="(https://ggcustom\.com\.br/[^"]+\.[a-z0-9]{2,5})"', txt, re.I)]
        refs += [(m.group(1), m.start()) for m in URL_CSS.finditer(txt)]
        for ref, pos in refs:
            if local(ref) and not caminho_local(ref, arq.parent).exists():
                faltando.append((rel(arq), txt.count("\n", 0, pos) + 1, ref))
    for arq in css:
        txt = arq.read_text(encoding="utf-8", errors="replace")
        textos.append(txt)
        for m in URL_CSS.finditer(txt):
            ref = m.group(1)
            if local(ref) and not caminho_local(ref, arq.parent).exists():
                faltando.append((rel(arq), txt.count("\n", 0, m.start()) + 1, ref))
    for arq in js:
        textos.append(arq.read_text(encoding="utf-8", errors="replace"))

    # 2) Arquivos de assets/ e fonts/ que ninguém usa, e 3) arquivos pesados
    tudo = "\n".join(textos)
    sem_uso, pesados = [], []
    for pasta in ("assets", "fonts"):
        p = RAIZ / pasta
        if not p.is_dir():
            continue
        for f in sorted(x for x in p.rglob("*") if x.is_file() and not x.name.startswith(".")):
            kb = f.stat().st_size / 1024
            if f.name not in tudo:
                sem_uso.append((rel(f), kb))
            ext = f.suffix.lower()
            if ext in IMAGENS and kb > LIMITE_IMAGEM_KB:
                pesados.append((rel(f), kb, f"imagem com mais de {LIMITE_IMAGEM_KB} KB"))
            elif ext in VIDEOS and kb > LIMITE_VIDEO_KB:
                pesados.append((rel(f), kb, f"vídeo com mais de {LIMITE_VIDEO_KB // 1024} MB"))

    md = ["### Arquivos do site", ""]
    for arq, lin, ref in faltando:
        print(f"{arq}:{lin}  arquivo não existe: {ref}")
        aviso(f"O arquivo '{ref}' não existe (a página vai mostrar um buraco no lugar).", "Arquivo faltando", arq, lin)
    for f, kb, motivo in pesados:
        print(f"{f}  {kb:.0f} KB  ({motivo})")
        aviso(f"{f} tem {kb:.0f} KB ({motivo}). Arquivo pesado deixa a página lenta no celular: comprima antes de subir.", "Arquivo pesado", f)
    for f, kb in sem_uso:
        print(f"{f}  {kb:.0f} KB  (ninguém usa)")

    if faltando:
        md += ["**Arquivos citados que não existem:**", ""] + [f"- `{a}` linha {l}: `{r}`" for a, l, r in faltando] + [""]
    if pesados:
        md += ["**Arquivos pesados:**", ""] + [f"- `{f}`: {kb:.0f} KB ({m})" for f, kb, m in pesados] + [""]
    if sem_uso:
        md += ["Arquivos que nenhuma página usa (não pesam pra quem visita; dá pra apagar se não forem mais servir):", ""]
        md += [f"- `{f}` ({kb:.0f} KB)" for f, kb in sem_uso] + [""]
    if not (faltando or pesados or sem_uso):
        md.append("Nenhum arquivo faltando, pesado ou sem uso.")
    elif not (faltando or pesados):
        md.insert(2, "Nenhum arquivo faltando nem pesado.\n")
    resumo("\n".join(md))
    return 1 if (faltando or pesados) else 0


# ---------------------------------------------------------------- LIGHTHOUSE
CATEGORIAS = [("performance", "Desempenho"), ("accessibility", "Acessibilidade"),
              ("best-practices", "Boas práticas"), ("seo", "SEO")]
NOMES = {
    "categories:performance": "Nota de desempenho",
    "categories:accessibility": "Nota de acessibilidade",
    "categories:best-practices": "Nota de boas práticas",
    "categories:seo": "Nota de SEO",
    "largest-contentful-paint": "Tempo até aparecer o conteúdo principal (LCP)",
    "cumulative-layout-shift": "Página \"pulando\" enquanto carrega (CLS)",
    "total-blocking-time": "Tempo com a página travada (TBT)",
    "total-byte-weight": "Peso total da página",
}


def fmt(nome, valor):
    if valor is None:
        return "—"
    if nome.startswith("categories:"):
        return f"{round(valor * 100)}"
    if nome == "total-byte-weight":
        return f"{valor / 1024:.0f} KB"
    if nome == "cumulative-layout-shift":
        return f"{valor:.3f}".replace(".", ",")
    return f"{valor / 1000:.1f} s".replace(".", ",") if valor >= 1000 else f"{valor:.0f} ms"


def cmd_lighthouse(pasta):
    pasta = Path(pasta)
    md = ["### Lighthouse", "", "| Tela | Desempenho | Acessibilidade | Boas práticas | SEO |", "|---|---|---|---|---|"]
    for tela, nome in (("celular", "Celular (3 execuções, mediana)"), ("computador", "Computador (1 execução)")):
        manifesto = ler_json(pasta / f"lighthouse-{tela}" / "manifest.json") if (pasta / f"lighthouse-{tela}" / "manifest.json").exists() else None
        rep = next((r for r in (manifesto or []) if r.get("isRepresentativeRun")), None)
        if not rep:
            md.append(f"| {nome} | não rodou | | | |")
            continue
        s = rep.get("summary", {})
        notas = [("—" if s.get(c) is None else str(round(s[c] * 100))) for c, _ in CATEGORIAS]
        md.append(f"| {nome} | " + " | ".join(notas) + " |")

    estourados = []
    res = pasta / "lighthouse-celular" / "assertion-results.json"
    for a in (ler_json(res) or []) if res.exists() else []:
        if a.get("passed"):
            continue
        # Notas de categoria vêm como auditId "categories" + auditProperty "performance" etc.
        if a.get("auditId") == "categories":
            chave = f"categories:{a.get('auditProperty')}"
        else:
            chave = a.get("auditId") or a.get("name")
        nome = NOMES.get(chave, a.get("auditTitle") or chave)
        estourados.append((nome, fmt(chave, a.get("actual")), fmt(chave, a.get("expected")), a.get("operator")))

    md.append("")
    if estourados:
        md += ["**Metas do celular que não bateram:**", "", "| O quê | Agora | Meta |", "|---|---|---|"]
        for nome, atual, meta, op in estourados:
            sinal = "no mínimo" if op == ">=" else "no máximo"
            md.append(f"| {nome} | {atual} | {sinal} {meta} |")
            aviso(f"{nome}: {atual} (meta: {sinal} {meta}). Detalhes no relatório do Lighthouse (artefato 'relatorios').",
                  "Lighthouse (celular)")
        md.append("")
    elif res.exists():
        md += ["Todas as metas do celular bateram.", ""]
    md.append("Os relatórios completos (abra o `.html` no navegador) ficam no artefato **relatorios**, no fim desta página.")
    md.append("No computador a nota de desempenho costuma sair mais baixa aqui do que na vida real "
              "(e às vezes o teste nem termina, porque o Lighthouse acha que a página travou): "
              "o servidor do GitHub não tem placa de vídeo e o fundo animado pesa mais nele. A meta que vale é a do celular.")
    resumo("\n".join(md))
    return 1 if estourados else 0


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == "html":
        return cmd_html(args[0] if args else "relatorios/html-validate.json")
    if cmd == "css":
        return cmd_css(args[0] if args else "relatorios/stylelint.json")
    if cmd == "arquivos":
        return cmd_arquivos()
    if cmd == "lighthouse":
        return cmd_lighthouse(args[0] if args else "relatorios")
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
