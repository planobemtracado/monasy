// Textos, fotos, cores e ordem vêm de conteudo.js (quem edita é o editar.html).
// Os flashes (nome, categoria, tamanho, valor, status) vêm de flashes-dados.js.
// Aqui não precisa mexer.
const C = window.CONTEUDO || {};
const DADOS = window.FLASHES_DADOS || { total: 0, categorias: [], flashes: {} };
// Dentro do editar.html o site abre com ?editor: os textos ficam editáveis e os links não navegam.
const EDITOR = new URLSearchParams(location.search).has("editor");
const WHATSAPP = () => String(C.whatsapp || "").replace(/\D/g, "");

// Letras que dá para escolher no editor (nome no Google Fonts).
const FONTES = {
  titulo: ["Rozha One", "Playfair Display", "DM Serif Display", "Abril Fatface", "Cormorant Garamond", "Lora"],
  texto: ["Jost", "Montserrat", "Raleway", "Nunito", "Figtree", "Cormorant Garamond"],
  destaque: ["Dancing Script", "Caveat", "Pacifico", "Great Vibes", "Sacramento", "Satisfy"],
};
const FONTES_PADRAO = ["Rozha One", "Jost", "Dancing Script"];

// Deixa passar só negrito, itálico, quebra de linha e link (o resto vira texto).
function limparHtml(html) {
  const caixa = document.createElement("template");
  caixa.innerHTML = String(html ?? "");
  const permitidas = new Set(["B", "STRONG", "I", "EM", "BR", "A"]);
  (function limpar(no) {
    [...no.childNodes].forEach((filho) => {
      if (filho.nodeType === 3) return;
      if (filho.nodeType !== 1) { filho.remove(); return; }
      if (["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(filho.tagName)) { filho.remove(); return; }
      limpar(filho);
      if (!permitidas.has(filho.tagName)) { filho.replaceWith(...filho.childNodes); return; }
      const href = filho.tagName === "A" ? filho.getAttribute("href") || "" : "";
      [...filho.attributes].forEach((a) => filho.removeAttribute(a.name));
      if (filho.tagName === "A" && /^(https?:|mailto:|#)/i.test(href)) {
        filho.setAttribute("href", href);
        filho.target = "_blank";
        filho.rel = "noopener";
      }
    });
  })(caixa.content);
  return caixa.innerHTML;
}

function carregarFonte(nome, tipo) {
  if (!nome || FONTES_PADRAO.includes(nome)) return;
  const id = "fonte-" + nome.replace(/\s+/g, "-");
  if (document.getElementById(id)) return;
  const pesos = tipo === "texto" ? ":ital,wght@0,300;0,400;0,500;1,300;1,600" : "";
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${nome.replace(/\s+/g, "+")}${pesos}&display=swap`;
  document.head.append(link);
}
function aplicarTema() {
  const t = C.tema || {};
  const raiz = document.documentElement.style;
  ["marrom", "laranja", "nude", "creme"].forEach((c) => { if (t[c]) raiz.setProperty("--" + c, t[c]); });
  [["titulo", "fonteTitulo"], ["texto", "fonteTexto"], ["destaque", "fonteDestaque"]].forEach(([tipo, chave]) => {
    if (!t[chave]) return;
    carregarFonte(t[chave], tipo);
    raiz.setProperty("--f-" + tipo, `"${t[chave]}"`);
  });
}
function aplicarTextos() {
  document.querySelectorAll("[data-t]").forEach((el) => {
    const valor = (C.textos || {})[el.dataset.t];
    if (valor == null) return;
    if (el.hasAttribute("data-rico")) el.innerHTML = limparHtml(valor);
    else el.textContent = valor;
  });
}
// No editor, fotos novas ainda não publicadas aparecem pela prévia (window.PREVIA).
const fonte = (caminho) => (window.PREVIA && window.PREVIA[caminho]) || caminho;
function aplicarImagens() {
  const i = C.imagens || {};
  if (i.capa) document.getElementById("img-capa").src = fonte(i.capa);
  if (i.respiro) document.getElementById("respiro").src = fonte(i.respiro);
  if (i.logo) document.getElementById("logo").src = fonte(i.logo);
}
// Ordem das seções e quais ficam escondidas.
function aplicarSecoes() {
  const principal = document.getElementById("inicio");
  const ocultas = new Set(C.ocultas || []);
  (C.secoes || []).forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    principal.append(el);
    el.hidden = ocultas.has(id);
    const link = document.querySelector(`nav a[href="#${id}"]`);
    if (link) link.hidden = ocultas.has(id);
  });
  document.querySelectorAll("[data-orcamento]").forEach((a) => { a.hidden = ocultas.has("orcamento"); });
}
function montarHistoria() {
  const lugar = document.getElementById("historia");
  lugar.replaceChildren(...(C.historia || []).map((texto) => {
    const p = document.createElement("p");
    p.innerHTML = limparHtml(texto);
    return p;
  }));
  if (EDITOR) {
    lugar.querySelectorAll("p").forEach((p) => { p.contentEditable = "true"; p.spellcheck = false; });
    decorar();
  }
}
function montarInfos() {
  document.getElementById("lista-infos").replaceChildren(...(C.infos || []).map((i) => {
    const a = document.createElement("a");
    a.href = i.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = i.texto;
    return a;
  }));
  decorar();
}

// Abre um link numa nova aba, como se fosse um clique (funciona melhor que window.open no celular).
function abrirLink(url) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}

// Abre o WhatsApp com a mensagem pronta. Sem número, copia e leva ao Instagram.
function enviar(texto) {
  if (!WHATSAPP()) return false;
  abrirLink(`https://wa.me/${WHATSAPP()}?text=${encodeURIComponent(texto)}`);
  return true;
}

// Botões "fazer orçamento": abrem o WhatsApp já com a mensagem e os 4 itens para preencher.
function aplicarContato() {
  const mensagem = C.mensagemOrcamento || "oi! quero fazer um orçamento ♡";
  document.querySelectorAll("[data-orcamento]").forEach((botao) => {
    botao.href = `https://wa.me/${WHATSAPP()}?text=${encodeURIComponent(mensagem)}`;
    botao.target = "_blank";
    botao.rel = "noopener";
  });
}

const listaFlashes = document.getElementById("lista-flashes");
const maisFlashes = document.getElementById("mais-flashes");
const filtrosFlashes = document.getElementById("filtros-flashes");
const escapar = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const formatarValor = (v) => {
  v = String(v || "").trim();
  return /^[\d.,]+$/.test(v) ? "R$ " + v : v;
};

const cartoes = [];
for (let i = 1; i <= DADOS.total; i++) {
  const numero = String(i).padStart(3, "0");
  const info = DADOS.flashes[numero] || {};
  if (info.status === "vendido" || info.status === "arquivado") continue;
  const nome = (info.nome || "").trim();
  // Cada opção é um tamanho com o seu valor. Aceita também o formato antigo (tamanho/valor soltos).
  const opcoes = (Array.isArray(info.opcoes) ? info.opcoes : [{ tamanho: info.tamanho, valor: info.valor }])
    .map((o) => ({ tamanho: String(o.tamanho || "").trim(), valor: formatarValor(o.valor) }))
    .filter((o) => o.tamanho || o.valor);
  const reservado = info.status === "reservado";
  const cartao = document.createElement("article");
  cartao.className = "flash";
  // Um flash pode estar em várias categorias (aceita também o formato antigo, com uma só).
  const categoriasDoFlash = Array.isArray(info.categorias) && info.categorias.length ? info.categorias : [info.categoria || "outros"];
  cartao.dataset.cat = categoriasDoFlash.join("|");
  // Rótulo pequeno acima do nome: a coleção, se tiver; senão, as categorias.
  const colecao = String(info.colecao || "").trim();
  const rotulo = colecao || categoriasDoFlash.filter((c) => c !== "outros").join(" · ");
  const chip = (o, k, tag) => `<${tag} ${tag === "button" ? `type="button" aria-pressed="${k === 0}"` : 'class="unico"'}>
      ${o.tamanho ? `<small>${escapar(o.tamanho)}</small>` : ""}${o.valor ? `<strong>${escapar(o.valor)}</strong>` : ""}</${tag}>`;
  cartao.innerHTML = `<button type="button" class="desenho"><img src="fotos/flashes/flash-${numero}.jpg" alt="${escapar(nome || "flash " + numero)}" loading="lazy"><span class="num">${numero}</span></button>
    <div class="info">
      ${rotulo ? `<p class="rotulo">${escapar(rotulo)}</p>` : ""}
      <h3>${nome ? escapar(nome) : "flash #" + numero}</h3>
      <div class="tamanhos">${opcoes.length > 1
        ? opcoes.map((o, k) => chip(o, k, "button")).join("")
        : chip(opcoes[0] || { tamanho: "", valor: "valor sob consulta" }, 0, "div")}</div>
      <button type="button" class="botao" ${reservado ? "disabled" : ""}>${reservado ? "reservado" : "quero este ↗"}</button>
    </div>`;
  let escolhida = 0;
  cartao.querySelectorAll(".tamanhos button").forEach((botao, k) => {
    botao.addEventListener("click", () => {
      escolhida = k;
      cartao.querySelectorAll(".tamanhos button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    });
  });
  cartao.querySelector(".botao").addEventListener("click", () => {
    const opcao = opcoes[escolhida];
    const detalhes = opcao ? [opcao.tamanho, opcao.valor].filter(Boolean).join(", ") : "";
    const resto = detalhes ? ` (${detalhes})` : ". pode me passar o tamanho e o valor?";
    // o link no fim faz o WhatsApp mostrar a miniatura do flash na conversa
    enviar(`oi, mona! quero o flash #${numero}${nome ? ` "${nome}"` : ""}${resto} ♡\nhttps://monasy.com.br/f/${numero}.html`);
  });
  listaFlashes.append(cartao);
  cartoes.push(cartao);
}

let filtroFlash = "todos";
let limiteFlashes = 8;
const flashesDoFiltro = () => cartoes.filter((c) => filtroFlash === "todos" || c.dataset.cat.split("|").includes(filtroFlash));
function mostrarFlashes() {
  const doFiltro = flashesDoFiltro();
  cartoes.forEach((c) => { c.hidden = true; });
  doFiltro.slice(0, limiteFlashes).forEach((c) => { c.hidden = false; });
  maisFlashes.hidden = doFiltro.length <= limiteFlashes;
}
["todos", ...DADOS.categorias.filter((c) => cartoes.some((x) => x.dataset.cat.split("|").includes(c)))].forEach((cat) => {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = cat;
  botao.setAttribute("aria-pressed", String(cat === "todos"));
  botao.addEventListener("click", () => {
    filtrosFlashes.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    filtroFlash = cat;
    limiteFlashes = 8;
    mostrarFlashes();
  });
  filtrosFlashes.append(botao);
});
maisFlashes.addEventListener("click", () => { limiteFlashes += 8; mostrarFlashes(); });
mostrarFlashes();

const mais = document.getElementById("mais");
const galeria = document.getElementById("galeria");
const filtrosTattoos = document.getElementById("filtros-tattoos");
let tattoos = [];
let filtro = "todas";
let limite = EDITOR ? Infinity : 8; // no editor aparecem todas, para ver a ordem
const tattoosDoFiltro = () => tattoos.filter((t) => filtro === "todas" || t.dataset.cat === filtro);
function mostrar() {
  const doFiltro = tattoosDoFiltro();
  tattoos.forEach((t) => { t.hidden = true; });
  doFiltro.slice(0, limite).forEach((t) => { t.hidden = false; });
  mais.hidden = doFiltro.length <= limite;
}
// (Re)monta os botões de categoria e as fotos a partir do conteudo.js.
function montarTattoos() {
  const categorias = C.categorias || [];
  if (filtro !== "todas" && !categorias.some((c) => c.id === filtro)) filtro = "todas";
  filtrosTattoos.replaceChildren(...[{ id: "todas", nome: (C.textos || {}).filtro_todas || "todas" }, ...categorias].map((c) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = c.nome;
    botao.dataset.filtro = c.id;
    botao.setAttribute("aria-pressed", String(c.id === filtro));
    botao.addEventListener("click", () => {
      filtrosTattoos.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
      filtro = c.id;
      limite = EDITOR ? Infinity : 8;
      mostrar();
    });
    return botao;
  }));
  const nomes = Object.fromEntries(categorias.map((c) => [c.id, c.nome]));
  galeria.replaceChildren(...(C.tattoos || []).map((t, i) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "tattoo";
    botao.dataset.cat = t.cat;
    const foto = document.createElement("img");
    foto.src = fonte(t.arq);
    foto.alt = `tattoo ${nomes[t.cat] || ""} ${i + 1}`.replace(/\s+/g, " ");
    foto.loading = "lazy";
    botao.append(foto);
    return botao;
  }));
  tattoos = [...galeria.children];
  mostrar();
  decorar();
}
galeria.addEventListener("click", (e) => {
  const botao = e.target.closest(".tattoo");
  if (!botao) return;
  if (EDITOR) ferramentaTattoo(botao);
  else abrirAmpliada(botao, tattoosDoFiltro);
});
mais.addEventListener("click", () => { limite += 8; mostrar(); });

// Foto ampliada, com setas (e teclas ← →, e deslizar o dedo) para passar entre as fotos do mesmo grupo.
const ampliada = document.getElementById("ampliada");
const fotoAmpliada = ampliada.querySelector("img");
const contador = ampliada.querySelector(".contador");
let grupo = [];
let posicao = 0;

function mostrarAmpliada() {
  const foto = grupo[posicao].querySelector("img");
  Object.assign(fotoAmpliada, { src: foto.src, alt: foto.alt });
  contador.textContent = `${posicao + 1} / ${grupo.length}`;
  ampliada.classList.toggle("sozinha", grupo.length < 2);
}
function passar(passo) {
  if (grupo.length < 2) return;
  posicao = (posicao + passo + grupo.length) % grupo.length;
  mostrarAmpliada();
}
function abrirAmpliada(elemento, lista) {
  // todas as fotos do filtro escolhido, tenha apertado "ver mais" ou não
  grupo = lista();
  posicao = Math.max(grupo.indexOf(elemento), 0);
  mostrarAmpliada();
  ampliada.showModal();
}
document.querySelectorAll(".desenho").forEach((t) => t.addEventListener("click", () => abrirAmpliada(t, () => flashesDoFiltro().map((c) => c.querySelector(".desenho")))));
ampliada.querySelector(".ant").addEventListener("click", () => passar(-1));
ampliada.querySelector(".prox").addEventListener("click", () => passar(1));
document.addEventListener("keydown", (e) => {
  if (!ampliada.open) return;
  if (e.key === "ArrowLeft") passar(-1);
  if (e.key === "ArrowRight") passar(1);
});
let toqueInicial = null;
ampliada.addEventListener("touchstart", (e) => { toqueInicial = e.changedTouches[0].clientX; }, { passive: true });
ampliada.addEventListener("touchend", (e) => {
  if (toqueInicial === null) return;
  const diferenca = e.changedTouches[0].clientX - toqueInicial;
  toqueInicial = null;
  if (Math.abs(diferenca) > 50) passar(diferenca < 0 ? 1 : -1);
}, { passive: true });
ampliada.addEventListener("click", (e) => { if (e.target === ampliada) ampliada.close(); });

document.getElementById("form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const dados = new FormData(evento.target);
  const texto = [
    `oi, mona! eu sou ${dados.get("nome")} e quero um orçamento ♡`,
    `01. ideia: ${dados.get("ideia")}`,
    `02. tamanho: ${dados.get("tamanho")}`,
    `03. cor: ${dados.get("cor")}`,
    `04. local do corpo: ${dados.get("local")}`,
  ].join("\n");

  if (enviar(texto)) return;

  // Sem número ainda: mostra a mensagem para copiar e mandar no Instagram.
  const caixa = document.getElementById("mensagem");
  caixa.value = texto;
  caixa.hidden = false;
  caixa.select();
  document.getElementById("aviso").textContent = "copie a mensagem abaixo e me envie no instagram @monasy";
});

// ---------- modo editor: arrastar direto no site ----------
const ARRASTAVEIS = {
  secao: { lista: () => C.secoes, indice: (el) => C.secoes.indexOf(el.id), refazer: () => aplicarSecoes(), vertical: true },
  tattoo: { lista: () => C.tattoos, indice: (el) => [...galeria.children].indexOf(el), refazer: () => montarTattoos(), vertical: false },
  paragrafo: { lista: () => C.historia, indice: (el) => [...el.parentNode.children].indexOf(el), refazer: () => montarHistoria(), vertical: true },
  info: { lista: () => C.infos, indice: (el) => [...el.parentNode.children].indexOf(el), refazer: () => montarInfos(), vertical: false },
};
// Põe as alças e o "arrastável" nos elementos (de novo, sempre que o site remonta alguma parte).
function decorar() {
  if (!EDITOR) return;
  (C.secoes || []).forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.dataset.arrasto = "secao";
    if (el.tagName === "SECTION" && !el.querySelector(":scope > .alca-secao")) {
      const alca = document.createElement("span");
      alca.className = "alca-secao";
      alca.contentEditable = "false";
      alca.textContent = "⠿ mover esta parte do site";
      alca.addEventListener("mousedown", () => { el.draggable = true; });
      el.prepend(alca);
    } else if (el.tagName === "IMG") {
      el.draggable = true; // a foto das flores se arrasta inteira
    }
  });
  galeria.querySelectorAll(".tattoo").forEach((b) => { b.dataset.arrasto = "tattoo"; b.draggable = true; b.querySelector("img").draggable = false; });
  document.querySelectorAll("#lista-infos a").forEach((a) => { a.dataset.arrasto = "info"; a.draggable = true; });
  document.querySelectorAll("#historia p").forEach((p) => { p.dataset.arrasto = "paragrafo"; });
}
function prepararArraste() {
  let origem = null; // { tipo, el }
  const limpar = () => document.querySelectorAll(".alvo-antes, .alvo-depois").forEach((e) => e.classList.remove("alvo-antes", "alvo-depois"));
  // parágrafos: só se arrastam pela margem esquerda (o resto é para escrever)
  document.getElementById("historia").addEventListener("mousedown", (e) => {
    const p = e.target.closest("p");
    if (p) p.draggable = e.clientX - p.getBoundingClientRect().left < 30;
  });
  document.addEventListener("dragstart", (e) => {
    const el = e.target.closest ? e.target.closest("[data-arrasto]") : null;
    if (!el || !el.draggable) return;
    origem = { tipo: el.dataset.arrasto, el };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", origem.tipo);
    document.documentElement.classList.add("arrastando");
  });
  document.addEventListener("dragover", (e) => {
    if (!origem) return;
    const alvo = e.target.closest(`[data-arrasto="${origem.tipo}"]`);
    limpar();
    if (!alvo || alvo === origem.el) return;
    e.preventDefault();
    const r = alvo.getBoundingClientRect();
    const depois = ARRASTAVEIS[origem.tipo].vertical ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
    alvo.classList.add(depois ? "alvo-depois" : "alvo-antes");
    alvo.dataset.depois = depois ? "1" : "";
  });
  document.addEventListener("drop", (e) => {
    if (!origem) return;
    const alvo = e.target.closest(`[data-arrasto="${origem.tipo}"]`);
    const cfg = ARRASTAVEIS[origem.tipo];
    if (alvo && alvo !== origem.el) {
      e.preventDefault();
      const de = cfg.indice(origem.el);
      let para = cfg.indice(alvo) + (alvo.dataset.depois ? 1 : 0);
      if (de < para) para--;
      if (de >= 0 && para >= 0 && de !== para) {
        const lista = cfg.lista();
        lista.splice(para, 0, lista.splice(de, 1)[0]);
        cfg.refazer();
        if (window.aoMudarEstrutura) window.aoMudarEstrutura();
      }
    }
  });
  document.addEventListener("dragend", () => {
    if (origem && origem.el.tagName === "SECTION") origem.el.draggable = false;
    document.querySelectorAll("#historia p").forEach((p) => { p.draggable = false; });
    origem = null;
    limpar();
    document.documentElement.classList.remove("arrastando");
  });
}

// Clicar numa foto da galeria (no editor) abre uma caixinha: categoria, mover e tirar.
function ferramentaTattoo(botao) {
  document.querySelectorAll(".ferramenta-tattoo").forEach((e) => e.remove());
  const i = [...galeria.children].indexOf(botao);
  const t = C.tattoos[i];
  if (!t) return;
  const caixa = document.createElement("div");
  caixa.className = "ferramenta-tattoo";
  const sel = document.createElement("select");
  (C.categorias || []).forEach((c) => sel.append(new Option(c.nome, c.id)));
  sel.value = t.cat;
  sel.addEventListener("change", () => { t.cat = sel.value; montarTattoos(); window.aoMudarEstrutura && window.aoMudarEstrutura(); });
  const botoes = [["◀", "para antes", () => { if (i > 0) { C.tattoos.splice(i - 1, 0, C.tattoos.splice(i, 1)[0]); } }],
    ["▶", "para depois", () => { if (i < C.tattoos.length - 1) { C.tattoos.splice(i + 1, 0, C.tattoos.splice(i, 1)[0]); } }],
    ["✕ tirar", "tirar do site", () => { C.tattoos.splice(i, 1); }]].map(([texto, titulo, fn]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.title = titulo;
    b.addEventListener("click", () => { fn(); caixa.remove(); montarTattoos(); window.aoMudarEstrutura && window.aoMudarEstrutura(); });
    return b;
  });
  caixa.append(sel, ...botoes);
  const r = botao.getBoundingClientRect();
  caixa.style.top = `${window.scrollY + r.top + 6}px`;
  caixa.style.left = `${Math.max(6, Math.min(window.scrollX + r.left + 6, document.documentElement.clientWidth - 230))}px`;
  document.body.append(caixa);
}
if (EDITOR) document.addEventListener("click", (e) => { if (!e.target.closest(".ferramenta-tattoo, .tattoo")) document.querySelectorAll(".ferramenta-tattoo").forEach((x) => x.remove()); });

// Monta tudo a partir do conteudo.js.
aplicarTema();
aplicarTextos();
aplicarImagens();
montarTattoos();
montarHistoria();
montarInfos();
aplicarSecoes();
aplicarContato();

// Modo editor (usado pelo editar.html): textos editáveis direto no site, links sem navegar.
if (EDITOR) {
  document.documentElement.classList.add("modo-editor");
  document.querySelectorAll("[data-t]").forEach((el) => {
    el.contentEditable = "true";
    el.spellcheck = false;
    if (!el.hasAttribute("data-rico")) el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } });
  });
  document.addEventListener("click", (e) => { if (e.target.closest("a, button[data-t]")) e.preventDefault(); }, true);
  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-t], #historia p");
    if (el && window.aoEditar) window.aoEditar(el);
  });
  prepararArraste();
  decorar();
  // clicar nas fotos grandes e no logo troca a foto
  [["img-capa", "capa"], ["respiro", "respiro"], ["logo", "logo"]].forEach(([id, chave]) => {
    const img = document.getElementById(id);
    img.title = "clique para trocar a foto";
    img.addEventListener("click", () => { if (window.pedirFoto) window.pedirFoto(chave); });
  });
}
window.SITE = { C, FONTES, fonte, limparHtml, aplicarTema, aplicarTextos, aplicarImagens, aplicarSecoes, aplicarContato, montarTattoos, montarHistoria, montarInfos };
