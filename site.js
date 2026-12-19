// Número que recebe os orçamentos, só dígitos, com 55 + DDD (ex.: 5531999999999).
const WHATSAPP = "5531991980686";

// Os flashes (nome, categoria, tamanho, valor, status) vêm de flashes-dados.js,
// que o painel.html atualiza. Aqui não precisa mexer.
const DADOS = window.FLASHES_DADOS || { total: 0, categorias: [], flashes: {} };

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
  if (!WHATSAPP) return false;
  abrirLink(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`);
  return true;
}

// Botões "fazer orçamento": abrem o WhatsApp já com a mensagem e os 4 itens para preencher.
const MENSAGEM_ORCAMENTO = [
  "oi, mona! quero fazer um orçamento ♡",
  "01. minha ideia: ",
  "02. tamanho em cm: ",
  "03. preta ou colorida: ",
  "04. local do corpo: ",
].join("\n");
document.querySelectorAll("[data-orcamento]").forEach((botao) => {
  botao.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(MENSAGEM_ORCAMENTO)}`;
  botao.target = "_blank";
  botao.rel = "noopener";
});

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

const filtros = document.querySelectorAll("[data-filtro]");
const tattoos = [...document.querySelectorAll(".tattoo")];
const mais = document.getElementById("mais");
let filtro = "todas";
let limite = 8;
const tattoosDoFiltro = () => tattoos.filter((t) => filtro === "todas" || t.dataset.cat === filtro);
function mostrar() {
  const doFiltro = tattoosDoFiltro();
  tattoos.forEach((t) => { t.hidden = true; });
  doFiltro.slice(0, limite).forEach((t) => { t.hidden = false; });
  mais.hidden = doFiltro.length <= limite;
}
filtros.forEach((botao) => {
  botao.addEventListener("click", () => {
    filtros.forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    filtro = botao.dataset.filtro;
    limite = 8;
    mostrar();
  });
});
mais.addEventListener("click", () => { limite += 8; mostrar(); });
mostrar();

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
document.querySelectorAll(".tattoo").forEach((t) => t.addEventListener("click", () => abrirAmpliada(t, tattoosDoFiltro)));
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
