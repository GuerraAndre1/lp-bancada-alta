/* Editor visual da LP: abre a página de verdade, deixa clicar e editar os textos (o estilo continua o mesmo)
   e salva o index.html no GitHub, que publica o site sozinho. Só mexe em texto: layout, cores e imagens ficam iguais. */
(function () {
  "use strict";
  // dentro de um iframe de outro site, o editor não liga (proteção contra clickjacking)
  if (window.top !== window.self) { document.body.textContent = "Abra o editor direto no endereço do site."; return; }
  var REPO = "GuerraAndre1/lp-bancada-alta", ARQ = "index.html", RAMO = "main";
  var API = "https://api.github.com/repos/" + REPO + "/contents/" + ARQ;
  var CHAVE_SALVA = "gg-editor-chave";
  var PULA = { SCRIPT: 1, STYLE: 1, SVG: 1, TEMPLATE: 1, NOSCRIPT: 1, VIDEO: 1, CANVAS: 1, SELECT: 1, TEXTAREA: 1, IFRAME: 1, PICTURE: 1 };
  var CSS_EDICAO = "[data-ed]{cursor:text;border-radius:3px}" +
    "[data-ed]:hover{outline:1px dashed rgba(78,168,217,.8);outline-offset:3px}" +
    "[data-ed].ed-mudou{outline:1px solid #7fe3ae;outline-offset:3px}" +
    "[data-ed]:focus{outline:2px solid #4ea8d9;outline-offset:3px}";

  var $ = function (s) { return document.querySelector(s); };
  var quadro = $("#quadro"), statusEl = $("#status");
  var doc = null, fonte = "", sha = null, original = {}, mudou = {}, chave = null, modo = "pc";
  try { localStorage.removeItem(CHAVE_SALVA); } catch (e) {} // versões antigas guardavam a chave aqui: apaga
  try { chave = sessionStorage.getItem(CHAVE_SALVA); } catch (e) {}

  function status(txt, tipo) { statusEl.textContent = txt; statusEl.className = "dica" + (tipo ? " " + tipo : ""); }
  function qtd() { return Object.keys(mudou).length; }
  function atualizar(msg) {
    var n = qtd();
    $("#descartar").disabled = $("#baixar").disabled = $("#publicar").disabled = !n;
    if (msg) return;
    status(n ? n + (n === 1 ? " texto alterado. Clique em Publicar quando terminar." : " textos alterados. Clique em Publicar quando terminar.")
             : "Clique em qualquer texto pra editar. O estilo continua o mesmo. Ctrl+Z desfaz.");
  }
  function cabecalhos(extra) {
    var h = { "Accept": "application/vnd.github+json" };
    if (chave) h.Authorization = "Bearer " + chave;
    for (var k in extra) h[k] = extra[k];
    return h;
  }
  function b64ParaTexto(b64) {
    var bin = atob(b64.replace(/\s/g, "")), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function textoParaB64(txt) {
    var bytes = new TextEncoder().encode(txt), s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  // Busca a versão mais nova direto do GitHub (o site pode estar alguns minutos atrasado).
  function lerGitHub() {
    return fetch(API + "?ref=" + RAMO + "&t=" + Date.now(), { headers: cabecalhos(), cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("GitHub " + r.status);
      return r.json();
    }).then(function (j) { return { html: b64ParaTexto(j.content), sha: j.sha }; });
  }

  function carregar() {
    status("Carregando a página…");
    return lerGitHub().catch(function () {
      return fetch(ARQ + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.text(); })
        .then(function (html) { return { html: html, sha: null }; });
    }).then(function (v) {
      fonte = v.html; sha = v.sha;
      doc = new DOMParser().parseFromString(fonte, "text/html");
      marcar();
      original = {}; mudou = {};
      Array.prototype.forEach.call(doc.querySelectorAll("[data-ed]"), function (el) { original[el.getAttribute("data-ed")] = el.innerHTML; });
      desenhar();
      atualizar();
    }).catch(function (e) { status("Não consegui carregar a página: " + e.message, "erro"); });
  }

  // Marca como editável cada elemento que tem texto próprio (o primeiro, de fora pra dentro).
  function marcar() {
    var n = 0;
    (function andar(el) {
      Array.prototype.forEach.call(el.children, function (f) {
        if (PULA[f.tagName.toUpperCase()] || f.hasAttribute("hidden") || f.hasAttribute("data-ed")) return;
        var temTexto = Array.prototype.some.call(f.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); });
        if (temTexto) f.setAttribute("data-ed", String(++n)); else andar(f);
      });
    })(doc.body);
  }

  function desenhar() {
    var rolagem = 0;
    try { rolagem = quadro.contentWindow.scrollY || 0; } catch (e) {}
    var html = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
    // no editor, nada de Pixel/Analytics (não suja as métricas do tráfego). Se esta troca falhar, a CSP do editor bloqueia os dois do mesmo jeito.
    // O texto do <script> abaixo tem o hash liberado na CSP do editar.html: se mudar, recalcule o hash (instrução no editar.html).
    html = html.replace(/(<script\b[^>]*\bsrc="js\/config\.js(?:\?[^"]*)?"[^>]*><\/script>)/, '$1<script>window.LP=window.LP||{};LP.metaPixel="";LP.ga4="";<\/script>');
    html = html.replace("</head>", "<style>" + CSS_EDICAO + "</style></head>");
    // a prévia usa a CSP do editar.html (herdada pelo srcdoc, mais restrita: sem Pixel/Analytics), não a da LP
    html = html.replace(/<meta\b[^>]*\bhttp-equiv="Content-Security-Policy"[^>]*>/gi, "");
    quadro.onload = function () { preparar(); try { quadro.contentWindow.scrollTo(0, rolagem); } catch (e) {} };
    quadro.srcdoc = html;
  }

  function editavel(alvo) { return alvo && alvo.closest ? alvo.closest("[data-ed]") : null; }

  function preparar() {
    var d = quadro.contentDocument;
    Array.prototype.forEach.call(d.querySelectorAll("[data-ed]"), function (el) {
      try { el.contentEditable = "plaintext-only"; } catch (e) {}
      if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
      if (mudou[el.getAttribute("data-ed")]) el.classList.add("ed-mudou");
    });
    // editando, os links e o abre/fecha dos módulos não podem disparar
    d.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest && t.closest("a")) e.preventDefault();
      if (t.closest && t.closest("summary") && editavel(t)) e.preventDefault();
      if (t.closest && t.closest("button") && editavel(t)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    d.addEventListener("keydown", function (e) {
      var el = editavel(e.target);
      if (!el) return;
      if (e.key === "Enter") { e.preventDefault(); return; }
      if (e.key === " " && el.closest("summary")) { e.preventDefault(); d.execCommand("insertText", false, " "); }
    }, true);
    d.addEventListener("paste", function (e) {
      if (!editavel(e.target)) return;
      e.preventDefault();
      var txt = (e.clipboardData && e.clipboardData.getData("text/plain")) || "";
      d.execCommand("insertText", false, txt.replace(/\s*\n\s*/g, " "));
    }, true);
    d.addEventListener("drop", function (e) { if (editavel(e.target)) e.preventDefault(); }, true);
    d.addEventListener("input", function (e) {
      var el = editavel(e.target);
      if (!el) return;
      var id = el.getAttribute("data-ed"), limpo = doc.querySelector('[data-ed="' + id + '"]');
      if (!limpo) return;
      limpo.innerHTML = el.innerHTML;
      if (limpo.innerHTML === original[id]) { delete mudou[id]; el.classList.remove("ed-mudou"); }
      else { mudou[id] = 1; el.classList.add("ed-mudou"); }
      atualizar();
    }, true);
  }

  function gerar() {
    var c = doc.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll("[data-ed]"), function (el) { el.removeAttribute("data-ed"); });
    // o fim do arquivo sai sempre igual, pra não ganhar uma linha em branco a cada salvamento
    return ("<!DOCTYPE html>\n" + c.documentElement.outerHTML).replace(/\s*<\/body>\s*<\/html>\s*$/, "\n</body>\n</html>\n");
  }

  function baixar() {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([gerar()], { type: "text/html" }));
    a.download = "index.html";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function publicar() {
    if (!qtd()) return;
    if (!chave) return abrirModal("");
    status("Publicando…");
    $("#publicar").disabled = true;
    // sem o sha (página lida do site, não do GitHub), confere se ninguém mudou nada antes de salvar por cima
    var antes = sha ? Promise.resolve(sha) : lerGitHub().then(function (v) {
      if (v.html !== fonte) throw { msg: "A página no GitHub é mais nova do que a que você editou. Clique em Baixar pra guardar suas mudanças e recarregue o editor." };
      return v.sha;
    });
    antes.then(function (s) {
      var n = qtd();
      return fetch(API, {
        method: "PUT",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ message: "Textos editados no editor visual (" + n + (n === 1 ? " texto)" : " textos)"), content: textoParaB64(gerar()), sha: s, branch: RAMO })
      });
    }).then(function (r) {
      if (r.status === 401) { esquecerChave(); throw { msg: "A chave não funcionou (errada ou vencida).", modal: true }; }
      // 403 por limite de uso do GitHub não é culpa da chave: não apaga
      if ((r.status === 403 || r.status === 429) && (r.headers.get("x-ratelimit-remaining") === "0" || r.headers.get("retry-after")))
        throw { msg: "O GitHub pediu pra esperar um pouco (limite de uso). Tente de novo em alguns minutos ou use Baixar." };
      if (r.status === 403 || r.status === 404) { esquecerChave(); throw { msg: "Essa chave não tem permissão de escrita no lp-bancada-alta (Contents: Read and write).", modal: true }; }
      if (r.status === 409) throw { msg: "A página mudou no GitHub enquanto você editava. Clique em Baixar pra guardar suas mudanças e recarregue o editor." };
      if (!r.ok) throw { msg: "O GitHub recusou (erro " + r.status + "). Tente de novo ou use Baixar." };
      return r.json();
    }).then(function (j) {
      sha = j.content.sha; fonte = gerar();
      Array.prototype.forEach.call(doc.querySelectorAll("[data-ed]"), function (el) { original[el.getAttribute("data-ed")] = el.innerHTML; });
      mudou = {};
      Array.prototype.forEach.call(quadro.contentDocument.querySelectorAll(".ed-mudou"), function (el) { el.classList.remove("ed-mudou"); });
      atualizar(true);
      status("Publicado! O site atualiza em 1 ou 2 minutos.", "ok");
    }).catch(function (e) {
      atualizar(true);
      $("#publicar").disabled = !qtd();
      var msg = (e && e.msg) || "Sem conexão com o GitHub. Tente de novo ou use Baixar.";
      if (e && e.modal) abrirModal(msg); else status(msg, "erro");
    });
  }

  function esquecerChave() { chave = null; try { sessionStorage.removeItem(CHAVE_SALVA); } catch (e) {} }
  function abrirModal(erro) {
    $("#modal-erro").textContent = erro || "";
    $("#chave").value = "";
    $("#modal").hidden = false;
    setTimeout(function () { $("#chave").focus(); }, 0);
  }
  function fecharModal() { $("#modal").hidden = true; }

  $("#cancelar").addEventListener("click", function () { fecharModal(); atualizar(); });
  $("#conectar").addEventListener("click", function () {
    var v = $("#chave").value.trim();
    $("#chave").value = ""; // a chave não fica parada no campo da tela
    if (!/^github_pat_\w{20,}$/.test(v)) { $("#modal-erro").textContent = "Use uma chave fine-grained (começa com github_pat_). A clássica (ghp_) costuma abrir todos os seus repositórios."; return; }
    chave = v;
    if ($("#lembrar").checked) { try { sessionStorage.setItem(CHAVE_SALVA, v); } catch (e) {} }
    fecharModal();
    publicar();
  });
  $("#chave").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#conectar").click(); });
  $("#publicar").addEventListener("click", publicar);
  $("#baixar").addEventListener("click", baixar);
  $("#descartar").addEventListener("click", function () {
    if (confirm("Descartar as alterações que ainda não foram publicadas?")) carregar();
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-modo]"), function (b) {
    b.addEventListener("click", function () {
      if (b.getAttribute("data-modo") === modo) return;
      modo = b.getAttribute("data-modo");
      Array.prototype.forEach.call(document.querySelectorAll("[data-modo]"), function (x) { x.classList.toggle("ativo", x === b); });
      $("#palco").classList.toggle("celular", modo === "celular");
      desenhar(); // redesenha pra página pegar o layout do tamanho novo, mantendo o que já foi editado
    });
  });
  window.addEventListener("beforeunload", function (e) { if (qtd()) { e.preventDefault(); e.returnValue = ""; } });
  window.__editor = { gerar: gerar, fonte: function () { return fonte; }, qtd: qtd };

  carregar();
})();
