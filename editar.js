// Editor do site: mostra o site ao lado e um painel para mudar textos, ordem, fotos, cores e flashes.
// Publicar = enviar os arquivos alterados para o repositório do GitHub (o site atualiza em ~1 minuto).
const $ = (s, raiz = document) => raiz.querySelector(s);
const quadro = $("#site");
const previa = {}; // caminho de foto nova -> data URL (só para ver no editor antes de publicar)
const novas = new Map(); // caminho de foto nova -> conteúdo em base64 (vai no publicar)
let S = null; // window.SITE do site que está no quadro
let C = null; // conteúdo (o mesmo objeto que o site usa)
let original = "";
let quadroFlashes = null;

const NOMES_SECOES = {
  tattoos: "galeria de tattoos",
  flashes: "flashes",
  respiro: "foto das flores",
  mona: "minha história",
  orcamento: "orçamento",
  infos: "informações",
};
const NOMES_CORES = { marrom: "letras e botões", laranja: "destaques", nude: "faixa do topo", creme: "fundo do site" };
const NOMES_LETRAS = { fonteTitulo: ["títulos", "titulo"], fonteTexto: ["textos", "texto"], fonteDestaque: ["destaques (letra de mão)", "destaque"] };

function fazer(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...filhos);
  return e;
}
function aviso(texto, erro = false, ms = 6000) {
  const a = $("#aviso-topo");
  a.textContent = texto;
  a.className = erro ? "erro" : "";
  a.hidden = false;
  clearTimeout(aviso.t);
  if (ms) aviso.t = setTimeout(() => { a.hidden = true; }, ms);
}
const mover = (lista, i, d) => {
  const j = i + d;
  if (j < 0 || j >= lista.length) return false;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return true;
};
const semHtml = (h) => { const t = document.createElement("template"); t.innerHTML = String(h).replace(/<br\s*\/?>/gi, " "); return t.content.textContent.replace(/\s+/g, " ").trim(); };

// ---------- estado e botão publicar ----------
const painelFlashes = () => (quadroFlashes && quadroFlashes.contentWindow && quadroFlashes.contentWindow.painelEmbutido) || null;
function pendencias() {
  const itens = [];
  if (C && JSON.stringify(C) !== original) itens.push("site");
  if (novas.size) itens.push("fotos");
  const p = painelFlashes();
  if (p && p.mudou()) itens.push("flashes");
  return itens;
}
function atualizarStatus() {
  const itens = pendencias();
  const s = $("#status");
  s.textContent = itens.length ? "● mudanças ainda não publicadas" : "✓ tudo publicado";
  s.className = itens.length ? "pendente" : "";
  $("#publicar").disabled = !itens.length;
  $("#descartar").disabled = !itens.length;
}
setInterval(atualizarStatus, 800);
window.addEventListener("beforeunload", (e) => { if (pendencias().length) e.preventDefault(); });
const mudou = () => atualizarStatus();

// ---------- carregar o site no quadro ----------
function carregar() {
  C = null;
  quadro.src = "index.html?editor=1&v=" + Date.now();
}
quadro.addEventListener("load", () => {
  const w = quadro.contentWindow;
  if (!w.SITE) { aviso("Não consegui abrir o site na prévia.", true); return; }
  S = w.SITE;
  C = S.C;
  w.PREVIA = previa;
  w.aoEditar = aoEditar;
  w.aoMudarEstrutura = aoMudarEstrutura;
  w.pedirFoto = pedirFoto;
  original = JSON.stringify(C);
  S.aplicarImagens();
  S.montarTattoos();
  desenharTudo();
  atualizarStatus();
});

// Quando alguém escreve direto no site.
function aoEditar(el) {
  if (el.matches("#historia p")) {
    const i = [...el.parentNode.children].indexOf(el);
    C.historia[i] = S.limparHtml(el.innerHTML);
    desenharHistoria();
  } else {
    C.textos[el.dataset.t] = el.hasAttribute("data-rico") ? S.limparHtml(el.innerHTML) : el.textContent;
  }
  mudou();
}

// ---------- abas ----------
document.querySelectorAll(".abas button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".abas button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
  document.querySelectorAll(".conteudo > section").forEach((s) => s.classList.toggle("ativa", s.id === "aba-" + b.dataset.aba));
  $("#painel").classList.toggle("larga", b.dataset.aba === "flashes");
  if (b.dataset.aba === "flashes" && !quadroFlashes) {
    quadroFlashes = fazer("iframe", { id: "quadro-flashes", title: "painel dos flashes", src: "painel.html?embed=1&v=" + Date.now() });
    $("#aba-flashes").append(quadroFlashes);
  }
}));
document.querySelectorAll("[data-visao]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("[data-visao]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  $("#previa").classList.toggle("celular", b.dataset.visao === "cel");
}));

// ---------- textos ----------
function formatar(comando, valor) {
  const d = quadro.contentDocument;
  d.execCommand(comando, false, valor);
}
for (const [id, fn] of [
  ["#negrito", () => formatar("bold")],
  ["#italico", () => formatar("italic")],
  ["#sem-link", () => formatar("unlink")],
  ["#link", () => {
    const url = prompt("endereço do link (ex.: https://instagram.com/monasy):");
    if (url) formatar("createLink", url);
  }],
]) {
  const b = $(id);
  b.addEventListener("mousedown", (e) => e.preventDefault()); // não tira a seleção do texto
  b.addEventListener("click", fn);
}

function desenharHistoria() {
  const lugar = $("#lista-historia");
  lugar.replaceChildren(...C.historia.map((texto, i) => fazer("div", { class: "linha item" },
    fazer("span", { class: "rotulo", title: semHtml(texto) }, `${i + 1}. ` + (semHtml(texto).slice(0, 60) || "(vazio)")),
    fazer("button", { class: "mini claro", type: "button", title: "subir", onclick: () => { if (mover(C.historia, i, -1)) { S.montarHistoria(); desenharHistoria(); mudou(); } } }, "▲"),
    fazer("button", { class: "mini claro", type: "button", title: "descer", onclick: () => { if (mover(C.historia, i, 1)) { S.montarHistoria(); desenharHistoria(); mudou(); } } }, "▼"),
    fazer("button", { class: "mini claro", type: "button", title: "apagar", onclick: () => { if (confirm("apagar este parágrafo?")) { C.historia.splice(i, 1); S.montarHistoria(); desenharHistoria(); mudou(); } } }, "✕"))));
}
$("#novo-paragrafo").addEventListener("click", () => {
  C.historia.push("novo parágrafo, clique aqui no site para escrever.");
  S.montarHistoria();
  desenharHistoria();
  mudou();
  const p = quadro.contentDocument.querySelector("#historia p:last-child");
  if (p) { p.scrollIntoView({ block: "center" }); p.focus(); }
});

function desenharInfos() {
  const refazer = () => { S.montarInfos(); desenharInfos(); mudou(); };
  $("#lista-infos").replaceChildren(...C.infos.map((info, i) => fazer("div", { class: "linha item" },
    fazer("div", { class: "duas" },
      fazer("input", { type: "text", value: info.texto, "aria-label": "texto do link", oninput: (e) => { info.texto = e.target.value; S.montarInfos(); mudou(); } }),
      fazer("input", { type: "url", value: info.url, "aria-label": "endereço", placeholder: "https://...", oninput: (e) => { info.url = e.target.value; S.montarInfos(); mudou(); } })),
    fazer("button", { class: "mini claro", type: "button", title: "subir", onclick: () => { if (mover(C.infos, i, -1)) refazer(); } }, "▲"),
    fazer("button", { class: "mini claro", type: "button", title: "descer", onclick: () => { if (mover(C.infos, i, 1)) refazer(); } }, "▼"),
    fazer("button", { class: "mini claro", type: "button", title: "apagar", onclick: () => { C.infos.splice(i, 1); refazer(); } }, "✕"))));
}
$("#novo-info").addEventListener("click", () => {
  C.infos.push({ texto: "novo link", url: "https://" });
  S.montarInfos();
  desenharInfos();
  mudou();
});

// ---------- ordem das seções ----------
function desenharSecoes() {
  const refazer = () => { S.aplicarSecoes(); desenharSecoes(); mudou(); };
  $("#lista-secoes").replaceChildren(...C.secoes.map((id, i) => fazer("div", { class: "linha item" },
    fazer("label", { class: "rotulo cresce" },
      fazer("input", { type: "checkbox", checked: !C.ocultas.includes(id), onchange: (e) => {
        C.ocultas = C.ocultas.filter((x) => x !== id);
        if (!e.target.checked) C.ocultas.push(id);
        refazer();
      } }), " " + (NOMES_SECOES[id] || id)),
    fazer("button", { class: "mini claro", type: "button", onclick: () => { if (mover(C.secoes, i, -1)) { refazer(); rolarPara(id); } } }, "▲"),
    fazer("button", { class: "mini claro", type: "button", onclick: () => { if (mover(C.secoes, i, 1)) { refazer(); rolarPara(id); } } }, "▼"))));
}
function rolarPara(id) {
  const e = quadro.contentDocument.getElementById(id);
  if (e) e.scrollIntoView({ block: "start" });
}

// ---------- fotos de tattoos ----------
async function prepararImagem(arquivo, maximo, tipo = "image/jpeg") {
  const bmp = await createImageBitmap(arquivo);
  const esc = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(bmp.width * esc);
  tela.height = Math.round(bmp.height * esc);
  const ctx = tela.getContext("2d");
  if (tipo === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, tela.width, tela.height); }
  ctx.drawImage(bmp, 0, 0, tela.width, tela.height);
  const url = tela.toDataURL(tipo, 0.86);
  return { url, base64: url.split(",")[1] };
}
let contadorFotos = 0;
async function guardarFoto(arquivo, maximo, prefixo, tipo = "image/jpeg") {
  const { url, base64 } = await prepararImagem(arquivo, maximo, tipo);
  const caminho = `fotos/novas/${prefixo}-${Date.now()}-${++contadorFotos}.${tipo === "image/png" ? "png" : "jpg"}`;
  previa[caminho] = url;
  novas.set(caminho, base64);
  return caminho;
}

function desenharTattoos() {
  const refazer = () => { S.montarTattoos(); desenharTattoos(); mudou(); };
  // categorias
  const usadas = (id) => C.tattoos.filter((t) => t.cat === id).length;
  $("#lista-categorias").replaceChildren(...C.categorias.map((c, i) => fazer("div", { class: "linha item" },
    fazer("input", { type: "text", value: c.nome, "aria-label": "nome da categoria", class: "cresce", oninput: (e) => { c.nome = e.target.value; S.montarTattoos(); mudou(); } }),
    fazer("span", { title: "fotos nesta categoria" }, String(usadas(c.id))),
    fazer("button", { class: "mini claro", type: "button", title: "subir", onclick: () => { if (mover(C.categorias, i, -1)) refazer(); } }, "▲"),
    fazer("button", { class: "mini claro", type: "button", title: "descer", onclick: () => { if (mover(C.categorias, i, 1)) refazer(); } }, "▼"),
    fazer("button", { class: "mini claro", type: "button", title: usadas(c.id) ? "mude as fotos de categoria antes de apagar" : "apagar", disabled: usadas(c.id) > 0, onclick: () => { C.categorias.splice(i, 1); refazer(); } }, "✕"))));
  const opcoes = () => C.categorias.map((c) => fazer("option", { value: c.id }, c.nome));
  const catNovas = $("#cat-novas");
  const antes = catNovas.value;
  catNovas.replaceChildren(...opcoes());
  if (antes) catNovas.value = antes;

  // fotos
  const grade = $("#grade-tattoos");
  grade.replaceChildren(...C.tattoos.map((t, i) => {
    const cartao = fazer("div", { class: "foto", draggable: "true" },
      fazer("img", { src: S.fonte(t.arq), alt: `foto ${i + 1}`, loading: "lazy", draggable: "false" }),
      fazer("select", { "aria-label": "categoria da foto", onchange: (e) => { t.cat = e.target.value; refazer(); } }, ...opcoes()),
      fazer("div", { class: "acoes" },
        fazer("button", { class: "mini claro", type: "button", title: "para antes", onclick: () => { if (mover(C.tattoos, i, -1)) refazer(); } }, "◀"),
        fazer("span", {}, String(i + 1)),
        fazer("button", { class: "mini claro", type: "button", title: "para depois", onclick: () => { if (mover(C.tattoos, i, 1)) refazer(); } }, "▶"),
        fazer("button", { class: "mini claro", type: "button", title: "tirar do site", onclick: () => { C.tattoos.splice(i, 1); refazer(); } }, "✕")));
    cartao.querySelector("select").value = t.cat;
    cartao.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", String(i)); cartao.classList.add("arrastando"); });
    cartao.addEventListener("dragend", () => cartao.classList.remove("arrastando"));
    cartao.addEventListener("dragover", (e) => { e.preventDefault(); cartao.classList.add("alvo"); });
    cartao.addEventListener("dragleave", () => cartao.classList.remove("alvo"));
    cartao.addEventListener("drop", (e) => {
      e.preventDefault();
      const de = Number(e.dataTransfer.getData("text/plain"));
      if (Number.isNaN(de) || de === i) return;
      C.tattoos.splice(i, 0, C.tattoos.splice(de, 1)[0]);
      refazer();
    });
    return cartao;
  }));
}
$("#criar-categoria").addEventListener("click", () => {
  const nome = $("#nova-categoria").value.trim();
  if (!nome) return;
  let id = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cat";
  while (C.categorias.some((c) => c.id === id)) id += "-2";
  C.categorias.push({ id, nome });
  $("#nova-categoria").value = "";
  S.montarTattoos();
  desenharTattoos();
  mudou();
});
$("#arquivos-tattoo").addEventListener("change", async (e) => {
  const arquivos = [...e.target.files];
  if (!arquivos.length) return;
  const cat = $("#cat-novas").value;
  aviso(`preparando ${arquivos.length} foto(s)...`, false, 0);
  try {
    for (const arq of arquivos) C.tattoos.unshift({ arq: await guardarFoto(arq, 1400, "tattoo"), cat });
  } catch {
    aviso("Uma das fotos não abriu. Use JPG ou PNG.", true);
  }
  e.target.value = "";
  S.montarTattoos();
  desenharTattoos();
  mudou();
  aviso("pronto! as fotos novas entram no começo da galeria.");
});

// ---------- cores, letras e fotos do site ----------
function desenharVisual() {
  $("#cores").replaceChildren(...Object.entries(NOMES_CORES).map(([chave, nome]) => fazer("label", {}, nome,
    fazer("input", { type: "color", value: C.tema[chave], oninput: (e) => { C.tema[chave] = e.target.value; S.aplicarTema(); mudou(); } }))));
  $("#letras").replaceChildren(...Object.entries(NOMES_LETRAS).map(([chave, [nome, tipo]]) => {
    const opcoes = S.FONTES[tipo].map((f) => fazer("option", { value: f }, f));
    const sel = fazer("select", { id: "letra-" + tipo, onchange: (e) => { C.tema[chave] = e.target.value; S.aplicarTema(); mudou(); } }, ...opcoes);
    sel.value = C.tema[chave];
    return fazer("div", { class: "campo", style: "margin-bottom:10px" }, fazer("label", { for: "letra-" + tipo }, nome), sel);
  }));
  $("#fotos-site").replaceChildren(...SLOTS_FOTO.map(([chave, nome]) => fazer("div", { class: "imagem-troca" },
    fazer("img", { src: S.fonte(C.imagens[chave]), alt: nome }),
    fazer("div", {}, fazer("div", {}, nome),
      fazer("input", { type: "file", accept: "image/*", "aria-label": "trocar " + nome, onchange: (e) => { if (e.target.files[0]) trocarImagem(chave, e.target.files[0]); } })))));
}
const SLOTS_FOTO = [["capa", "foto grande do topo", 1800, "image/jpeg"], ["respiro", "foto das flores", 1800, "image/jpeg"], ["logo", "logo (fica com fundo transparente)", 800, "image/png"]];
async function trocarImagem(chave, arquivo) {
  const [, nome, maximo, tipo] = SLOTS_FOTO.find((s) => s[0] === chave);
  try {
    C.imagens[chave] = await guardarFoto(arquivo, maximo, chave, tipo);
    S.aplicarImagens();
    desenharVisual();
    mudou();
    aviso(`${nome}: trocada!`);
  } catch { aviso("Essa foto não abriu. Use JPG ou PNG.", true); }
}
// Clique na foto, direto no site: abre a escolha de arquivo.
function pedirFoto(chave) {
  const entrada = fazer("input", { type: "file", accept: "image/*" });
  entrada.addEventListener("change", () => { if (entrada.files[0]) trocarImagem(chave, entrada.files[0]); });
  entrada.click();
}
// Arrastou ou mexeu direto no site: atualiza as listas do painel.
function aoMudarEstrutura() {
  desenharTattoos();
  desenharSecoes();
  desenharHistoria();
  desenharInfos();
  mudou();
}

// ---------- whatsapp ----------
function desenharContato() {
  $("#zap").value = C.whatsapp || "";
  $("#msg").value = C.mensagemOrcamento || "";
  atualizarTesteZap();
}
function atualizarTesteZap() {
  $("#testar-zap").href = `https://wa.me/${String(C.whatsapp || "").replace(/\D/g, "")}?text=${encodeURIComponent(C.mensagemOrcamento || "")}`;
}
$("#zap").addEventListener("input", (e) => { C.whatsapp = e.target.value.replace(/\D/g, ""); S.aplicarContato(); atualizarTesteZap(); mudou(); });
$("#msg").addEventListener("input", (e) => { C.mensagemOrcamento = e.target.value; S.aplicarContato(); atualizarTesteZap(); mudou(); });

function desenharTudo() {
  desenharHistoria();
  desenharInfos();
  desenharSecoes();
  desenharTattoos();
  desenharVisual();
  desenharContato();
}

// ---------- descartar ----------
$("#descartar").addEventListener("click", () => {
  if (!confirm("descartar tudo o que você mudou e ainda não publicou?")) return;
  novas.clear();
  for (const k of Object.keys(previa)) delete previa[k];
  try { localStorage.removeItem("monasy-flashes-rascunho"); } catch { /* sem problema */ }
  if (quadroFlashes) quadroFlashes.src = "painel.html?embed=1&v=" + Date.now();
  carregar();
});

// ---------- conexão com o GitHub e publicar ----------
const CHAVE_GH = "monasy-editor-github";
const lerConfig = () => { try { return JSON.parse(localStorage.getItem(CHAVE_GH)) || {}; } catch { return {}; } };
const REPO_PADRAO = "planobemtracado/monasy";
function abrirConfig() {
  const cfg = lerConfig();
  $("#cfg-repo").value = cfg.repo || REPO_PADRAO;
  $("#cfg-token").value = "";
  $("#cfg-token").placeholder = cfg.token ? "(já guardada: cole outra para trocar)" : "github_pat_...";
  $("#cfg-resultado").textContent = cfg.token ? "Já existe uma chave guardada neste navegador." : "";
  $("#dialogo-config").showModal();
}
$("#config").addEventListener("click", abrirConfig);
$("#cfg-fechar").addEventListener("click", () => $("#dialogo-config").close());
$("#cfg-esquecer").addEventListener("click", () => {
  localStorage.removeItem(CHAVE_GH);
  $("#cfg-resultado").textContent = "Chave apagada deste navegador.";
});
$("#cfg-salvar").addEventListener("click", async () => {
  const antiga = lerConfig();
  const repo = $("#cfg-repo").value.trim() || REPO_PADRAO;
  const token = $("#cfg-token").value.trim() || antiga.token;
  const r = $("#cfg-resultado");
  if (!token) { r.textContent = "Cole a chave do GitHub."; return; }
  r.textContent = "testando...";
  try {
    const resp = await fetch(`https://api.github.com/repos/${repo}`, { headers: cabecalho(token) });
    if (resp.status === 401) throw new Error("O GitHub não aceitou essa chave. Confira se copiou inteira.");
    if (resp.status === 404) throw new Error("Não achei o repositório " + repo + " com essa chave. Confira o nome e se a chave tem acesso a ele.");
    if (!resp.ok) throw new Error("O GitHub respondeu com erro " + resp.status + ".");
    const dados = await resp.json();
    if (dados.permissions && !dados.permissions.push) throw new Error("Essa chave só consegue ler. Em Permissions, deixe Contents como Read and write.");
    localStorage.setItem(CHAVE_GH, JSON.stringify({ repo, token }));
    r.textContent = "✓ conectado! Agora é só clicar em publicar.";
  } catch (erro) {
    r.textContent = erro.message || "Não consegui falar com o GitHub. Confira a internet.";
  }
});
const cabecalho = (token) => ({ Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" });

const conteudoComoArquivo = () =>
  "// Conteúdo do site (textos, fotos, cores, ordem). Quem edita é o editar.html.\n" +
  "// Pode editar à mão também, mas cuidado com aspas e vírgulas.\n" +
  "window.CONTEUDO = " + JSON.stringify(C, null, 1) + ";\n";

async function publicar() {
  const cfg = lerConfig();
  if (!cfg.token) { abrirConfig(); return; }
  const itens = pendencias();
  if (!itens.length) return;
  const botao = $("#publicar");
  botao.disabled = true;
  botao.textContent = "publicando...";
  try {
    const arquivos = [];
    if (itens.includes("site")) arquivos.push({ path: "conteudo.js", texto: conteudoComoArquivo() });
    const p = painelFlashes();
    const flashesMudaram = p && p.mudou();
    if (flashesMudaram) arquivos.push({ path: "flashes-dados.js", texto: p.texto() });
    // só manda as fotos novas que ainda estão em uso
    const emUso = new Set([...C.tattoos.map((t) => t.arq), ...Object.values(C.imagens)]);
    novas.forEach((base64, path) => { if (emUso.has(path)) arquivos.push({ path, base64 }); });

    const api = async (caminho, opcoes = {}) => {
      const resp = await fetch(`https://api.github.com/repos/${cfg.repo}${caminho}`, {
        ...opcoes,
        headers: { ...cabecalho(cfg.token), "Content-Type": "application/json" },
        body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
      });
      if (!resp.ok) { const e = new Error("github " + resp.status); e.status = resp.status; throw e; }
      return resp.json();
    };
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      try {
        const ref = await api("/git/ref/heads/main");
        const base = await api("/git/commits/" + ref.object.sha);
        const arvore = [];
        for (const a of arquivos) {
          const blob = await api("/git/blobs", { method: "POST", body: a.base64 ? { content: a.base64, encoding: "base64" } : { content: a.texto, encoding: "utf-8" } });
          arvore.push({ path: a.path, mode: "100644", type: "blob", sha: blob.sha });
        }
        const nova = await api("/git/trees", { method: "POST", body: { base_tree: base.tree.sha, tree: arvore } });
        const commit = await api("/git/commits", { method: "POST", body: { message: "Atualização feita pelo editor do site", tree: nova.sha, parents: [ref.object.sha] } });
        await api("/git/refs/heads/main", { method: "PATCH", body: { sha: commit.sha } });
        break;
      } catch (erro) {
        if (tentativa === 0 && erro.status === 422) continue; // outra publicação entrou no meio: tenta de novo
        throw erro;
      }
    }
    original = JSON.stringify(C);
    arquivos.filter((a) => a.base64).forEach((a) => novas.delete(a.path));
    novas.clear();
    if (flashesMudaram) p.publicado();
    aviso("✓ publicado! O site atualiza em cerca de 1 minuto. Se ele parecer antigo, recarregue a página.", false, 12000);
  } catch (erro) {
    const quando = { 401: "A chave do GitHub não vale mais. Clique em conexão e cole uma nova.", 403: "A chave não tem permissão para mexer no site. Em conexão, confira se Contents está em Read and write.", 404: "Não achei o repositório. Clique em conexão e confira o nome." };
    aviso(quando[erro.status] || "Não consegui publicar (" + (erro.message || "erro") + "). Suas mudanças continuam aqui; tente de novo.", true, 12000);
  } finally {
    botao.textContent = "publicar";
    atualizarStatus();
  }
}
$("#publicar").addEventListener("click", publicar);

carregar();
