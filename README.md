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
