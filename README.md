> **Situação em 22/12/2026:** a LP está FORA DO AR. O ggcustom.com.br mostra só a página "Em breve" (branch `main`).
> A LP completa fica guardada nesta branch `lp`. Edições na LP até o lançamento são feitas aqui.
> **Para relançar** (a main passa a ser igual à `lp`, sem force push):
> `git checkout -B relancar lp && git merge -s ours main -m "Relança a LP" && git push origin relancar:main`

# Landing page · Método Bancada Alta (GG.Custom)

Site estático (HTML, CSS e JS puros). Não precisa de build nem de servidor: é só subir os arquivos.

## O que editar

Quase tudo que muda com frequência fica em **`js/config.js`**:

| Campo | O que é | Vazio |
|---|---|---|
| `checkout` | Link do checkout (Hotmart, Kiwify etc.). Os botões "Quero entrar" passam a abrir ele, levando junto os UTMs do anúncio. | Os botões rolam até a oferta |
| `video` | Link do VSL (YouTube, Vimeo ou .mp4) | O bloco do vídeo some |
| `contato` | WhatsApp só com números (`5531999999999`), e-mail ou link | O link "Contato" do rodapé some |
| `metaPixel` / `ga4` | IDs do Pixel da Meta e do Google Analytics 4 | Nada é carregado |
| `caseNumeros` | `pecas`, `customizacao` e `venda` do case, em reais | O extrato do case fica escondido |

Textos, preços e perguntas ficam no **`index.html`**. Para trocar uma foto, substitua o arquivo em `assets/` mantendo o mesmo nome.

Antes de publicar, preencha os campos `PREENCHER` em `termos.html` e `privacidade.html`. Se o site for para um subdomínio, troque `https://ggcustom.com.br/` pelo endereço certo nas tags `og:image` e `og:url` do `index.html` (é a imagem que aparece quando o link é compartilhado).

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `lp-bancada-alta`). No plano grátis ele precisa ser público, o que não é problema: tudo aqui já fica público no site.
2. No Terminal do Mac, dentro desta pasta:
   ```bash
   git init
   git add .
   git commit -m "Landing page Bancada Alta"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/lp-bancada-alta.git
   git push -u origin main
   ```
3. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, pasta `/ (root)`, **Save**.
4. Em **Custom domain**, coloque o domínio (veja abaixo) e salve. Depois que o DNS propagar, marque **Enforce HTTPS**.

## Apontar o domínio no Registro.br

No Registro.br, abra o domínio `ggcustom.com.br` → **DNS** → **Editar zona** (se estiver usando os servidores DNS do próprio Registro.br).

**Opção A: o curso no domínio principal (`ggcustom.com.br`)**

| Tipo | Nome | Valor |
|---|---|---|
| A | (vazio) | 185.199.108.153 |
| A | (vazio) | 185.199.109.153 |
| A | (vazio) | 185.199.110.153 |
| A | (vazio) | 185.199.111.153 |
| CNAME | www | SEU_USUARIO.github.io |

**Opção B: o curso num subdomínio (`curso.ggcustom.com.br`)**, mantendo o que já existe no domínio principal

| Tipo | Nome | Valor |
|---|---|---|
| CNAME | curso | SEU_USUARIO.github.io |

A propagação costuma levar de alguns minutos a algumas horas.

## Atualizar o site depois

Edite os arquivos e rode:

```bash
git add .
git commit -m "o que mudou"
git push
```

O GitHub publica sozinho em 1 ou 2 minutos.

## Verificações automáticas

Toda vez que algo muda na branch `main` (inclusive pelo editor visual) ou chega um pull request, o GitHub roda sozinho uma bateria de testes na página. **Elas só avisam: não impedem o site de publicar e não mudam nada nele.** O GitHub Pages continua publicando do mesmo jeito.

**O que é testado**

| Verificação | O que confere |
|---|---|
| HTML (html-validate) | Erros no código das páginas: tag mal fechada, atributo errado, imagem sem texto alternativo |
| CSS (stylelint) | Erros de digitação no CSS (propriedade ou valor que não existe, `{` sem fechar) |
| Links (lychee) | Links e âncoras internas quebrados (botão apontando pra `#preco` que não existe, foto que sumiu). Não acessa sites de fora |
| Arquivos | Arquivo citado que não existe (inclusive fotos do portfólio e fontes), foto com mais de 200 KB ou vídeo com mais de 2 MB, e arquivos que ninguém usa |
| Lighthouse | Nota do Google pra velocidade, acessibilidade, boas práticas e SEO, simulando um celular em 4G (com metas) e um computador (só informativo) |
| Acessibilidade (axe-core) | Contraste de cor, botões e links sem nome, navegação por teclado, no celular e no computador. Também acusa erro de JavaScript na página |
| Segredos (gitleaks) | Senha, token ou chave que tenha ido parar no código por engano, no histórico inteiro |

**Onde ver o resultado**

1. No repositório no GitHub, abra a aba **Actions**.
2. Clique na execução mais recente de **Verificações da LP** (leva uns 5 minutos pra terminar).
3. No topo aparecem os avisos amarelos. Descendo a página tem o **Resumo das verificações**, com ✅ (ok) ou ⚠️ (tem aviso) pra cada item, e os detalhes de cada um.
4. Os relatórios completos ficam no fim da página, em **Artifacts → relatorios** (baixa um .zip; o relatório do Lighthouse é o `.html`, que abre no navegador). Ficam guardados por 14 dias.

A execução fica verde mesmo com avisos: ⚠️ quer dizer "vale corrigir quando der". A única coisa que deixa a execução vermelha (e faz o GitHub mandar e-mail) é o gitleaks achar uma senha, token ou chave no código. Nesse caso, troque essa chave no serviço de onde ela veio e apague do código. Mesmo assim o site continua publicando.

Pra rodar na hora, sem esperar um commit: aba **Actions → Verificações da LP → Run workflow**.

**Metas do Lighthouse no celular:** nota 90 ou mais em desempenho, 95 ou mais em acessibilidade, boas práticas e SEO, conteúdo principal aparecendo em até 2,5 s, página sem "pular" enquanto carrega, no máximo 300 ms travada e no máximo 1,5 MB no total. A nota de desempenho varia alguns pontos de uma execução pra outra (depende da máquina do GitHub), e a do computador sai mais baixa lá do que na vida real (às vezes o teste do computador nem termina), porque a máquina do GitHub não tem placa de vídeo pra desenhar o fundo animado.

**Onde fica cada coisa:** o workflow está em `.github/workflows/qualidade.yml`. As regras de cada ferramenta ficam na raiz (`.htmlvalidate.json`, `.stylelintrc.json`, `lighthouserc.json`) e os scripts e versões das ferramentas em `.github/qualidade/`. Nada disso é carregado pela página. No html-validate ficam desligadas só três regras que acusariam coisas feitas de propósito: atributos como `hidden=""` (é o formato que o editor visual salva), `style="..."` direto na tag (usado pra ajustar o enquadramento de algumas fotos) e imagem sem `src` (as fotos do portfólio carregam depois, pelo JavaScript, pra página abrir mais rápido).
