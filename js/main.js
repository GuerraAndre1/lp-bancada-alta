/* GG.Custom · LP: checkout, vídeo, comparador, portfólio, feixes do fundo e rastreamento. */
(function () {
  "use strict";
  var C = window.LP || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var reduz = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var largo = function () { return window.innerWidth > 760; }; // igual ao CSS: até 760 px é celular (@media max-width: 760px)
  var brl = function (v) { return "R$ " + Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); };

  /* ---------- segurança: a chave do editor (editar.html) não fica ao alcance do Pixel/GA ----------
     Se a LP abrir na mesma aba em que o editor foi usado, apaga a chave guardada antes de carregar qualquer script de fora.
     Dentro da prévia do editor (iframe) não apaga. */
  if (window.top === window.self) { try { sessionStorage.removeItem("gg-editor-chave"); } catch (e) {} }

  /* ---------- checkout: mesmo link em todos os botões, levando as UTMs do anúncio ---------- */
  function linkCheckout() {
    var url = String(C.checkout || "").trim();
    if (!url) return "";
    try {
      var destino = new URL(url, location.href);
      if (destino.protocol !== "https:") return ""; // só aceita link https (nada de javascript: ou http:)
      new URLSearchParams(location.search).forEach(function (v, k) {
        if (/^(utm_|src$|sck$|fbclid$|gclid$)/.test(k) && !destino.searchParams.has(k)) destino.searchParams.set(k, v);
      });
      return destino.toString();
    } catch (e) { return ""; }
  }
  var checkout = linkCheckout();
  $$("[data-checkout]").forEach(function (a) {
    if (checkout) { a.href = checkout; a.rel = "noopener"; }
    a.addEventListener("click", function () {
      if (!checkout) return; // sem link de checkout o botão só desce até a oferta: não conta como início de compra
      if (window.fbq) window.fbq("track", "InitiateCheckout");
      if (window.gtag) window.gtag("event", "begin_checkout");
    });
  });


  /* ---------- contato ---------- */
  var contato = String(C.contato || "").trim();
  $$("[data-contato]").forEach(function (a) {
    if (!contato) { a.hidden = true; return; }
    var d = contato.replace(/\D/g, "");
    if (/^(https?:|mailto:|tel:)/i.test(contato)) a.href = contato;
    else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contato)) a.href = "mailto:" + contato;
    else if (d.length >= 10 && d.length <= 13) { a.href = "https://wa.me/" + (d.length <= 11 ? "55" + d : d); a.target = "_blank"; a.rel = "noopener"; }
  });

  /* ---------- vídeo de apresentação (carrega o player só no clique) ---------- */
  (function () {
    var box = $("#vsl"), tela = $("#vsl-tela");
    var u = String(C.video || "").trim();
    if (!box || !u) return;
    var m, iframe = function (src) {
      var f = document.createElement("iframe");
      // tela cheia pelo allowfullscreen (o mesmo do código oficial do YouTube; funciona em todo navegador, inclusive Safari)
      f.src = src; f.title = "Vídeo de apresentação do curso"; f.allowFullscreen = true;
      f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      tela.innerHTML = ""; tela.appendChild(f);
    };
    box.hidden = false;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/))) {
      var id = m[1];
      tela.innerHTML = '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy">' +
        '<button class="vsl-play" type="button" aria-label="Assistir ao vídeo"><span></span></button>';
      var capa = tela.querySelector("img");
      capa.addEventListener("error", function () { capa.remove(); });
      tela.querySelector("button").addEventListener("click", function () {
        iframe("https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1");
      });
    } else if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([\da-f]+)|.*[?&]h=([\da-f]+))?/i))) {
      // vídeo "não listado" do Vimeo tem um código depois do número (vimeo.com/123/abc): o player precisa dele no h=
      var h = m[2] || m[3];
      iframe("https://player.vimeo.com/video/" + m[1] + "?title=0&byline=0&portrait=0" + (h ? "&h=" + h : ""));
    } else if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)) {
      var vid = document.createElement("video");
      vid.src = u; vid.controls = true; vid.playsInline = true; vid.preload = "metadata";
      tela.innerHTML = ""; tela.appendChild(vid);
    } else if (/^https:\/\//i.test(u)) {
      iframe(u);
    } else {
      box.hidden = true;
    }
  })();

  /* ---------- vídeo de fundo do hero ----------
     No computador carrega a versão larga; no celular, a versão quadrada e leve,
     só depois que a página terminou de carregar. Não carrega com economia de dados
     nem com "reduzir movimento" ligado. Fora da tela ele pausa (poupa bateria no resto da página). */
  (function () {
    var v = $("#hero-video");
    var economia = navigator.connection && navigator.connection.saveData;
    if (!v || reduz || economia) return;
    var naTela = true;
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function tocar() {
      v.src = largo() ? v.dataset.src : (v.dataset.srcCelular || v.dataset.src);
      v.muted = true;
      if (naTela) play();
    }
    if (window.IntersectionObserver) new IntersectionObserver(function (e) {
      naTela = e[0].isIntersecting;
      if (!v.getAttribute("src")) return;
      if (naTela) play(); else v.pause();
    }).observe(v);
    if (largo() || document.readyState === "complete") tocar();
    else window.addEventListener("load", tocar, { once: true });
  })();

  /* ---------- antes e depois ---------- */
  (function () {
    var box = $("#comparar");
    var INICIO = 25; // começa mostrando mais do "depois" (o PC pronto); puxando, aparece o "antes"
    if (!box) return;
    var antes = $(".antes-wrap", box), linha = $(".linha", box), puxador = $(".puxador", box);
    var rA = $(".r-antes", box), rD = $(".r-depois", box), arrastando = false, toque = null;
    function aplicar(pct) {
      pct = Math.max(0, Math.min(100, pct));
      antes.style.clipPath = "inset(0 " + (100 - pct).toFixed(2) + "% 0 0)";
      linha.style.left = pct + "%";
      puxador.setAttribute("aria-valuenow", Math.round(pct));
      puxador.setAttribute("aria-valuetext", Math.round(pct) + "% antes, " + (100 - Math.round(pct)) + "% depois");
      rA.style.opacity = pct > 20 ? 1 : 0;
      rD.style.opacity = pct < 80 ? 1 : 0;
      box.dataset.pct = pct;
    }
    function porX(x) { var r = box.getBoundingClientRect(); aplicar(((x - r.left) / Math.max(1, r.width)) * 100); }
    function segura(id) { arrastando = true; try { box.setPointerCapture(id); } catch (e) {} }
    // mouse: arrasta na hora. Toque: só arrasta quando o dedo anda pro lado; rolar a página
    // por cima da foto não mexe na linha, e um toque simples leva a linha até o ponto tocado.
    box.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") { segura(e.pointerId); porX(e.clientX); return; }
      toque = { x: e.clientX, y: e.clientY };
    });
    box.addEventListener("pointermove", function (e) {
      if (toque && !arrastando) {
        var dx = Math.abs(e.clientX - toque.x), dy = Math.abs(e.clientY - toque.y);
        if (dx > 6 && dx >= dy) segura(e.pointerId);
        else if (dy > 10) { toque = null; return; }
      }
      if (arrastando) porX(e.clientX);
    });
    box.addEventListener("pointerup", function () { if (toque && !arrastando) porX(toque.x); arrastando = false; toque = null; });
    box.addEventListener("pointercancel", function () { arrastando = false; toque = null; });
    box.addEventListener("dblclick", function () { aplicar(INICIO); });
    puxador.addEventListener("keydown", function (e) {
      var p = Number(box.dataset.pct || INICIO);
      var novo = { ArrowLeft: p - 5, ArrowDown: p - 5, ArrowRight: p + 5, ArrowUp: p + 5, PageDown: p - 20, PageUp: p + 20, Home: 0, End: 100 }[e.key];
      if (novo !== undefined) { aplicar(novo); e.preventDefault(); }
    });
    aplicar(INICIO);
  })();

  /* ---------- módulos: no celular começam todos fechados (as aulas abrem no toque) ---------- */
  if (!largo()) $$("details.modulo-item[open]").forEach(function (d) { d.open = false; });
  /* no computador os carrosséis do celular viram grade: tira a parada de Tab que não faz nada */
  if (largo()) $$(".etapas, .kit, .case-passos").forEach(function (e) { e.removeAttribute("tabindex"); });

  /* ---------- telas do buscador em abas ----------
     Passa sozinho de uma tela pra outra enquanto o bloco está à vista; depois que a pessoa clica numa aba, para.
     A troca automática também espera enquanto o mouse ou o foco do teclado estão na janela e enquanto a tela ampliada está aberta.
     Tocar/clicar na tela abre a imagem ampliada (<dialog> em tela cheia, com as mesmas abas). Fecha no X, no Esc,
     tocando fora da imagem ou no botão voltar do celular, e o foco volta pra onde estava. */
  (function () {
    var janela = $(".janela"), abas = $$(".janela .aba"), telas = $$(".janela-telas img");
    if (!janela || !abas.length || abas.length !== telas.length) return;
    var atual = Math.max(0, abas.findIndex(function (a) { return a.getAttribute("aria-selected") === "true"; }));
    var timer = 0, parado = reduz, visivel = false, mouse = false, foco = false, aberto = false;
    var zoom = $("#buscador-zoom"), ampliar = $(".janela-ampliar"), area = $("#buscador-zoom-area");
    var abasZoom = [], imgZoom = null;

    function marcar(lista) {
      lista.forEach(function (a, k) { a.setAttribute("aria-selected", k === atual ? "true" : "false"); a.tabIndex = k === atual ? 0 : -1; });
    }
    function mostrar(i, focar) {
      atual = (i + telas.length) % telas.length;
      marcar(abas); marcar(abasZoom);
      telas.forEach(function (t, k) {
        t.classList.toggle("ativa", k === atual);
        if (k === atual) t.removeAttribute("aria-hidden"); else t.setAttribute("aria-hidden", "true");
      });
      if (imgZoom) { imgZoom.src = telas[atual].currentSrc || telas[atual].src; imgZoom.alt = telas[atual].alt; }
      if (focar) focar[atual].focus();
    }
    function rodar() {
      clearInterval(timer); timer = 0;
      if (!parado && visivel && !mouse && !foco && !aberto) timer = setInterval(function () { mostrar(atual + 1); }, 4500);
    }
    function parar() { parado = true; rodar(); }
    function ligarAbas(lista) {
      lista.forEach(function (a, i) {
        a.addEventListener("click", function () { parar(); mostrar(i); });
        a.addEventListener("keydown", function (e) {
          var ir = { ArrowRight: atual + 1, ArrowLeft: atual - 1, Home: 0, End: lista.length - 1 }[e.key];
          if (ir === undefined) return;
          e.preventDefault(); parar(); mostrar(ir, lista);
        });
      });
    }
    ligarAbas(abas);
    mostrar(atual);

    janela.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { mouse = true; rodar(); } });
    janela.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { mouse = false; rodar(); } });
    // só o foco de teclado segura a troca: o foco que volta depois de fechar a ampliação pelo toque não conta
    var teclado = false;
    document.addEventListener("keydown", function () { teclado = true; }, true);
    document.addEventListener("pointerdown", function () { teclado = false; }, true);
    janela.addEventListener("focusin", function () { foco = teclado; rodar(); });
    janela.addEventListener("focusout", function (e) { if (!janela.contains(e.relatedTarget)) { foco = false; rodar(); } });
    if (!parado && window.IntersectionObserver) {
      new IntersectionObserver(function (e) { visivel = e[0].isIntersecting; rodar(); }, { threshold: 0.4 }).observe(janela);
    }

    /* tela ampliada */
    if (!ampliar) return;
    if (!zoom || !area || typeof zoom.showModal !== "function") { ampliar.hidden = true; return; }
    var lista = $(".janela-zoom-abas", zoom), fechar = $(".janela-zoom-fechar", zoom), dica = $(".janela-zoom-dica", zoom);
    var voltarPara = null, noHistorico = false, tempoDica = 0;
    abasZoom = abas.map(function (a) {
      var c = a.cloneNode(true);
      c.removeAttribute("data-ed");
      c.setAttribute("aria-controls", area.id);
      lista.appendChild(c);
      return c;
    });
    ligarAbas(abasZoom);
    imgZoom = document.createElement("img");
    imgZoom.width = 840; imgZoom.height = 820; imgZoom.decoding = "async";
    area.appendChild(imgZoom);
    mostrar(atual);

    function abrir() {
      if (zoom.open) return;
      // no iPhone o botão tocado não recebe foco: aí o foco volta pro próprio botão de ampliar
      voltarPara = document.activeElement && document.activeElement !== document.body ? document.activeElement : ampliar;
      aberto = true; rodar();
      mostrar(atual);
      zoom.showModal();
      area.scrollTop = 0; area.scrollLeft = 0;
      fechar.focus();
      if (dica) {
        dica.classList.remove("some");
        clearTimeout(tempoDica);
        tempoDica = setTimeout(function () { dica.classList.add("some"); }, 4000);
      }
      // o botão voltar do celular fecha a tela ampliada em vez de sair da página
      try { history.pushState({ lpZoom: 1 }, ""); noHistorico = true; } catch (e) { noHistorico = false; }
    }
    ampliar.addEventListener("click", abrir);
    fechar.addEventListener("click", function () { zoom.close(); });
    // tocar fora da imagem (no fundo escuro) fecha
    zoom.addEventListener("click", function (e) { if (e.target === zoom || e.target === area) zoom.close(); });
    area.addEventListener("scroll", function () { if (dica) dica.classList.add("some"); }, { passive: true });
    zoom.addEventListener("close", function () {
      aberto = false;
      clearTimeout(tempoDica);
      if (noHistorico) { noHistorico = false; history.back(); }
      if (voltarPara && voltarPara.focus && document.contains(voltarPara)) voltarPara.focus({ preventScroll: true });
      voltarPara = null;
      rodar();
    });
    window.addEventListener("popstate", function () {
      if (zoom.open && !(history.state && history.state.lpZoom)) { noHistorico = false; zoom.close(); }
    });
  })();

  /* ---------- portfólio em pilha ---------- */
  (function () {
    var pilha = $("#pilha");
    if (!pilha) return;
    // moveu: a pessoa arrastou (com mouse ou dedo). O click que o navegador dispara ao soltar
    // não pode desfazer o arrasto; só zera no próximo pointerdown.
    var cartas = $$(".carta", pilha), n = cartas.length, ativo = 0, arr = { on: false, x: 0, dx: 0, moveu: false };
    var contador = $("#contador");
    function desloc(i) { var raw = i - ativo, alt = raw > 0 ? raw - n : raw + n; return Math.abs(alt) < Math.abs(raw) ? alt : raw; }
    function desenhar() {
      var passo = largo() ? 110 : 62;
      cartas.forEach(function (c, i) {
        var real = desloc(i), vis = Math.abs(real) <= 2, off = Math.max(-3, Math.min(3, real)), abs = Math.abs(off), at = off === 0;
        var x = off * passo + (at ? arr.dx : 0), rot = off * 10 + (at ? arr.dx * 0.04 : 0), esc = at ? 1.06 : 1 - abs * 0.07;
        c.style.transform = "translateX(" + x + "px) translateY(-" + abs * 14 + "px) rotate(" + rot + "deg) scale(" + esc + ")";
        c.style.opacity = vis ? 1 : 0;
        c.style.pointerEvents = vis ? "auto" : "none";
        c.style.zIndex = 100 - abs;
        c.style.transition = arr.on && at ? "none" : "";
        c.classList.toggle("ativa", at);
        c.setAttribute("aria-hidden", at ? "false" : "true");
        var img = c.querySelector("img");
        if (vis && img.dataset.src) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
      });
      contador.textContent = String(ativo + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0");
    }
    function ir(i) { ativo = ((i % n) + n) % n; desenhar(); }
    cartas.forEach(function (c, i) { c.addEventListener("click", function () { if (i !== ativo && !arr.moveu) ir(i); }); });
    $("#pilha-ant").addEventListener("click", function () { ir(ativo - 1); });
    $("#pilha-prox").addEventListener("click", function () { ir(ativo + 1); });
    pilha.addEventListener("pointerdown", function (e) {
      if (e.button) return; // só o botão principal (ou o dedo)
      arr.on = true; arr.x = e.clientX; arr.dx = 0; arr.moveu = false;
    });
    pilha.addEventListener("pointermove", function (e) {
      if (!arr.on) return;
      arr.dx = e.clientX - arr.x;
      if (Math.abs(arr.dx) > 4) { arr.moveu = true; desenhar(); }
    });
    function soltar() {
      if (!arr.on) return;
      arr.on = false;
      var dx = arr.dx;
      if (dx > 60) ativo = (ativo - 1 + n) % n; else if (dx < -60) ativo = (ativo + 1) % n;
      arr.dx = 0; desenhar();
    }
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { pilha.addEventListener(t, soltar); });
    pilha.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") ir(ativo - 1);
      if (e.key === "ArrowRight") ir(ativo + 1);
    });
    window.addEventListener("resize", desenhar);
    desenhar();
  })();

  /* ---------- extrato do case ---------- */
  (function () {
    var box = $("#extrato"), c = C.caseNumeros || {};
    var pecas = Number(c.pecas) || 0, cust = Number(c.customizacao) || 0, venda = Number(c.venda) || 0;
    if (!box || !pecas || !venda) return;
    $("#ex-pecas").textContent = brl(pecas);
    $("#ex-custom").textContent = brl(cust);
    $("#ex-venda").textContent = brl(venda);
    $("#ex-lucro").textContent = brl(venda - pecas - cust);
    if (!cust) $("#ex-custom").closest(".extrato-linha").hidden = true;
    box.hidden = false;
  })();

  /* ---------- feixes de luz ----------
     Faixas em degradê subindo na diagonal, desenhadas num canvas de resolução bem baixa (a ampliação
     e o desfoque deixam macio; desenhar pouco pixel é o que deixa leve, inclusive em PC sem placa de vídeo).
     Ciano ao roxo, como o RGB do PC do vídeo. Fundo fixo atrás da página toda (no celular, versão leve)
     e, no computador, um segundo canvas por cima do vídeo do hero, atrás do título.
     Desenha o primeiro quadro na hora e só começa a mexer depois que a página carregou, a 30 quadros por segundo
     (luz desfocada andando devagar não precisa de mais). Para quando sai da tela ou quando a aba fica em segundo
     plano; não roda com "reduzir movimento". */
  function feixes(canvas, o) {
    var tela = canvas.getContext && canvas.getContext("2d");
    if (!tela) return;
    var w = 0, h = 0, lista = [], raf = 0, antes = 0, naTela = true, carregou = document.readyState === "complete";
    var intervalo = 1000 / 30, ctx = tela, rascunho = null, desfoque = 0;
    // O quanto desfocar vem do filter: blur do CSS do canvas. Se o navegador sabe desfocar dentro do canvas, o desfoque
    // é feito aqui, no canvas pequeno, e sai do CSS: assim a tela não precisa desfocar a área toda a cada quadro
    // (no celular isso pesava). Os feixes são desenhados num rascunho e passam pro canvas já desfocados, igual ao CSS.
    // Onde o navegador não sabe, fica o blur do CSS, como antes.
    var mb = /blur\(([\d.]+)px\)/.exec(getComputedStyle(canvas).filter || "");
    if (mb && typeof tela.filter === "string") {
      desfoque = parseFloat(mb[1]) * o.esc;
      rascunho = document.createElement("canvas");
      ctx = rascunho.getContext("2d");
      canvas.style.filter = "none";
    }
    var sorte = function (a) { return a[0] + Math.random() * (a[1] - a[0]); };
    function sorteia(f, inicio) {
      // o feixe desce para a direita a partir do ponto (x, y), então "recuo" começa alguns à esquerda da tela
      f.x = sorte([o.x[0] * w - o.recuo * h, o.x[1] * w]);
      f.y = inicio ? Math.random() * h * 1.6 - h * 0.3 : h + 120;
      f.larg = sorte(o.larg); f.comp = h * o.comp; f.ang = -35 + Math.random() * 10;
      f.vel = sorte(o.vel); f.op = sorte(o.op); f.vp = sorte(o.vp);
      f.tom = o.tons[Math.floor(Math.random() * o.tons.length)]; f.pulso = Math.random() * Math.PI * 2;
      return f;
    }
    function medir() {
      var nw = canvas.clientWidth || 1, nh = canvas.clientHeight || 1, outraLargura = Math.abs(nw - w) >= 40;
      if (lista.length && !outraLargura && Math.abs(nh - h) < 80) return;
      w = nw; h = nh;
      canvas.width = Math.round(w * o.esc); canvas.height = Math.round(h * o.esc);
      if (rascunho) { rascunho.width = canvas.width; rascunho.height = canvas.height; }
      ctx.setTransform(o.esc, 0, 0, o.esc, 0, 0);
      // a barra do navegador do celular aparecendo/sumindo muda só a altura: os feixes ficam onde estão, sem pular
      if (lista.length && !outraLargura) { lista.forEach(function (f) { f.comp = h * o.comp; }); return; }
      lista = [];
      for (var i = 0; i < o.n; i++) lista.push(sorteia({}, true));
    }
    function quadro(agora) {
      raf = requestAnimationFrame(quadro);
      if (antes && agora - antes < intervalo - 4) return; // pula quadro: fica em ~30 por segundo em tela de 60 Hz ou 120 Hz
      var dt = antes ? Math.min(agora - antes, 100) / 16.7 : 1; // mesma velocidade de antes (medida em quadros de 60 Hz)
      antes = agora;
      desenha(dt);
    }
    function desenha(dt) {
      ctx.clearRect(0, 0, w, h);
      lista.forEach(function (f) {
        f.y -= f.vel * dt; f.pulso += f.vp * dt;
        if (f.y + f.comp < -120) sorteia(f, false);
        var a = f.op * (0.8 + Math.sin(f.pulso) * 0.2) * o.forca, c = "hsla(" + f.tom + "," + o.sat + "%," + o.luz + "%,";
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang * Math.PI / 180);
        var g = ctx.createLinearGradient(0, 0, 0, f.comp);
        g.addColorStop(0, c + "0)"); g.addColorStop(0.1, c + (a * 0.5).toFixed(3) + ")");
        g.addColorStop(0.42, c + a.toFixed(3) + ")"); g.addColorStop(0.62, c + a.toFixed(3) + ")");
        g.addColorStop(0.9, c + (a * 0.5).toFixed(3) + ")"); g.addColorStop(1, c + "0)");
        ctx.fillStyle = g; ctx.fillRect(-f.larg / 2, 0, f.larg, f.comp); ctx.restore();
      });
      if (rascunho) {
        tela.clearRect(0, 0, canvas.width, canvas.height);
        tela.filter = "blur(" + desfoque.toFixed(2) + "px)";
        tela.drawImage(rascunho, 0, 0);
      }
    }
    function liga() { if (!raf && carregou && naTela && !document.hidden) { antes = 0; raf = requestAnimationFrame(quadro); } }
    function desliga() { cancelAnimationFrame(raf); raf = 0; }
    medir();
    desenha(1);
    if (window.ResizeObserver) new ResizeObserver(function () { medir(); if (!raf) desenha(0); }).observe(canvas);
    else window.addEventListener("resize", medir);
    document.addEventListener("visibilitychange", function () { if (document.hidden) desliga(); else liga(); });
    if (o.soNaTela && window.IntersectionObserver) {
      new IntersectionObserver(function (e) { naTela = e[0].isIntersecting; if (naTela) liga(); else desliga(); }).observe(canvas);
    }
    if (carregou) liga();
    else window.addEventListener("load", function () { carregou = true; liga(); }, { once: true });
  }
  (function () {
    var fundo = $("#feixes"), hero = $("#feixes-hero"), cel = !largo();
    // Android fraco (2 GB de memória ou menos) fica sem feixes, pra página não engasgar.
    // Não usa o número de núcleos: o Safari do iPhone sempre informa 2, então todo iPhone ficava sem.
    var fraco = (navigator.deviceMemory || 8) <= 2;
    if (reduz || fraco) { if (fundo) fundo.remove(); if (hero) hero.remove(); return; }
    var cores = [188, 194, 200, 206, 214, 224, 236, 250];
    // fundo da página inteira (fixo atrás de todas as seções)
    // o canvas é minúsculo (10 a 12% da tela): a ampliação e o blur do CSS deixam os feixes macios e custa quase nada
    if (fundo) feixes(fundo, { n: cel ? 10 : 24, esc: cel ? 0.12 : 0.1, x: [0, 1], recuo: cel ? 1.2 : 1.6,
      comp: 1.8, larg: cel ? [80, 160] : [90, 180], vel: [0.4, 0.8], op: cel ? [0.18, 0.3] : [0.22, 0.36], vp: [0.02, 0.05],
      tons: cores, sat: 85, luz: 65, forca: cel ? 0.8 : 1 });
    // hero no computador: o vídeo cobre o fundo, então os feixes vêm por cima dele, só no lado do texto.
    // No celular o vídeo fica só no topo e o texto já está em cima do fundo, então não precisa de um segundo canvas.
    if (hero && cel) hero.remove();
    else if (hero) feixes(hero, { n: 12, esc: 0.12, x: [-0.05, 0.42], recuo: 1, comp: 1.8, larg: [80, 170],
      vel: [0.4, 0.7], op: [0.08, 0.14], vp: [0.02, 0.05], tons: cores, sat: 75, luz: 62, forca: 0.8, soNaTela: true });
  })();

  /* ---------- Pixel da Meta e Google Analytics (só se configurados) ---------- */
  if (/^\d+$/.test(String(C.metaPixel || ""))) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", String(C.metaPixel));
    window.fbq("track", "PageView");
  }
  if (/^G-[A-Z0-9]+$/i.test(String(C.ga4 || ""))) {
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + C.ga4;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", C.ga4);
  }
})();
