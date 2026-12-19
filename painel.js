const CHAVE = "monasy-flashes-rascunho";
// Cada flash tem uma lista "opcoes": [{ tamanho, valor }, ...] (um ou mais tamanhos).
// Dados antigos, com "tamanho" e "valor" soltos, são convertidos aqui.
function normalizar(dados) {
  for (const d of Object.values(dados.flashes)) {
    if (!Array.isArray(d.opcoes)) d.opcoes = d.tamanho || d.valor ? [{ tamanho: d.tamanho || "", valor: d.valor || "" }] : [];
    delete d.tamanho;
    delete d.valor;
    // Um flash pode estar em várias categorias: "categorias" é uma lista.
    if (!Array.isArray(d.categorias)) d.categorias = d.categoria ? [d.categoria] : ["outros"];
    delete d.categoria;
  }
  return dados;
}
const limpo = (dados) => {
  const copia = JSON.parse(JSON.stringify(dados));
  for (const d of Object.values(copia.flashes)) {
    d.opcoes = d.opcoes.filter((o) => String(o.tamanho).trim() || String(o.valor).trim());
    if (!d.categorias.length) d.categorias = ["outros"];
  }
  return copia;
};

const salvoNoSite = JSON.stringify(normalizar(JSON.parse(JSON.stringify(window.FLASHES_DADOS))));
let estado;
try {
  estado = normalizar(JSON.parse(localStorage.getItem(CHAVE)) || JSON.parse(salvoNoSite));
} catch {
  estado = normalizar(JSON.parse(salvoNoSite));
}
let ultimoSalvo = salvoNoSite;
const marcados = new Set();

const $ = (id) => document.getElementById(id);
const numeros = () => Array.from({ length: estado.total }, (_, i) => String(i + 1).padStart(3, "0"));
const dado = (n) => (estado.flashes[n] ||= { nome: "", categorias: ["outros"], opcoes: [], status: "disponivel" });
const semValor = (n) => !dado(n).opcoes.some((o) => String(o.valor).trim());

// Lista de linhas "tamanho + valor", com botão para acrescentar mais um tamanho.
function editorOpcoes(lista, aoMudar) {
  const caixa = document.createElement("div");
  caixa.className = "opcoes";
  const desenharLinhas = () => {
    if (!lista.length) lista.push({ tamanho: "", valor: "" });
    caixa.innerHTML = "";
    lista.forEach((opcao, i) => {
      const linha = document.createElement("div");
      linha.className = "par";
      linha.innerHTML = `<input type="text" data-o="tamanho" placeholder="tamanho (ex.: 10-12cm)"><input type="text" data-o="valor" placeholder="valor (ex.: 450)"><button type="button" class="x" title="tirar este tamanho">×</button>`;
      linha.querySelectorAll("input").forEach((campo) => {
        campo.value = opcao[campo.dataset.o];
        campo.addEventListener("input", () => { opcao[campo.dataset.o] = campo.value; aoMudar(); });
      });
      const tirar = linha.querySelector(".x");
      tirar.hidden = lista.length < 2;
      tirar.addEventListener("click", () => { lista.splice(i, 1); desenharLinhas(); aoMudar(); });
      caixa.append(linha);
    });
    const mais = document.createElement("button");
    mais.type = "button";
    mais.className = "claro mais-tam";
    mais.textContent = "+ outro tamanho";
    mais.addEventListener("click", () => { lista.push({ tamanho: "", valor: "" }); desenharLinhas(); });
    caixa.append(mais);
  };
  desenharLinhas();
  return caixa;
}
const opcoesDaMassa = [];
const categoriasDaMassa = [];

// Caixinha "categorias": abre uma lista com marcação, e o flash pode ter várias.
function seletorCategorias(lista, aoMudar, vazio) {
  const caixa = document.createElement("details");
  caixa.className = "cats";
  const resumo = document.createElement("summary");
  const atualizarResumo = () => { resumo.textContent = lista.length ? lista.join(", ") : vazio; };
  atualizarResumo();
  const corpo = document.createElement("div");
  estado.categorias.forEach((cat) => {
    const rotulo = document.createElement("label");
    rotulo.innerHTML = `<input type="checkbox"> ${cat}`;
    const marca = rotulo.querySelector("input");
    marca.checked = lista.includes(cat);
    marca.addEventListener("change", () => {
      const i = lista.indexOf(cat);
      if (marca.checked && i < 0) lista.push(cat);
      if (!marca.checked && i >= 0) lista.splice(i, 1);
      lista.sort((a, b) => estado.categorias.indexOf(a) - estado.categorias.indexOf(b));
      atualizarResumo();
      aoMudar();
    });
    corpo.append(rotulo);
  });
  caixa.append(resumo, corpo);
  return caixa;
}

function opcoesCategorias(extra) {
  return (extra ? `<option value="">${extra}</option>` : "") +
    estado.categorias.map((c) => `<option value="${c}">${c}</option>`).join("");
}

function guardar() {
  localStorage.setItem(CHAVE, JSON.stringify(estado));
  atualizarSituacao();
}

function atualizarSituacao() {
  const pendente = JSON.stringify(limpo(estado)) !== ultimoSalvo;
  const s = $("situacao");
  const embutido = document.body.classList.contains("embutido");
  s.textContent = pendente ? (embutido ? "● alterações nos flashes (clique em publicar)" : "● alterações ainda não salvas no site") : "✓ site em dia";
  s.className = pendente ? "pendente" : "";
  const com = numeros().filter((n) => !semValor(n)).length;
  $("contagem").textContent = `${com} de ${estado.total} com valor`;
}

function visiveis() {
  const cat = $("f-cat").value;
  const st = $("f-status").value;
  return numeros().filter((n) => {
    const d = dado(n);
    if (cat && !d.categorias.includes(cat)) return false;
    if (st === "__semvalor") return d.status !== "arquivado" && semValor(n);
    if (st === "__todos") return true;
    if (!st) return d.status !== "arquivado";
    return d.status === st;
  });
}

function atualizarMassa() {
  $("massa").classList.toggle("aberta", marcados.size > 0);
  $("massa-titulo").textContent = `${marcados.size} flash(es) marcado(s)`;
}

function desenhar() {
  const grade = $("grade");
  grade.innerHTML = "";
  for (const n of visiveis()) {
    const d = dado(n);
    const cartao = document.createElement("article");
    cartao.className = "cartao" + (marcados.has(n) ? " marcado" : "") + (d.status === "vendido" || d.status === "arquivado" ? " fora" : "");
    cartao.innerHTML = `
      <div class="topo"><span>#${n}</span><label><input type="checkbox" ${marcados.has(n) ? "checked" : ""}> marcar</label></div>
      <img src="fotos/flashes/flash-${n}.jpg" alt="flash ${n}" loading="lazy">
      <input type="text" data-c="nome" placeholder="nome (ex.: leoa com filhote)">
      <input type="text" data-c="colecao" placeholder="coleção (se tiver, ex.: mata atlântica)">
      <div class="lugar-cats"></div>
      <div class="lugar-opcoes"></div>
      <select data-c="status">
        <option value="disponivel">disponível</option>
        <option value="reservado">reservado</option>
        <option value="vendido">vendido (sai do site)</option>
        <option value="arquivado">arquivado (oculto, guardado aqui)</option>
      </select>`;
    cartao.querySelectorAll("[data-c]").forEach((campo) => {
      campo.value = d[campo.dataset.c] ?? "";
      campo.addEventListener("input", () => {
        d[campo.dataset.c] = campo.value;
        if (campo.dataset.c === "status") cartao.classList.toggle("fora", campo.value === "vendido" || campo.value === "arquivado");
        guardar();
      });
      if (campo.tagName === "SELECT") campo.addEventListener("change", () => { if (!campo.closest("#massa")) desenhar(); });
    });
    cartao.querySelector(".lugar-opcoes").append(editorOpcoes(d.opcoes, guardar));
    cartao.querySelector(".lugar-cats").append(seletorCategorias(d.categorias, guardar, "escolher categorias"));
    cartao.querySelector("input[type=checkbox]").addEventListener("change", (e) => {
      e.target.checked ? marcados.add(n) : marcados.delete(n);
      cartao.classList.toggle("marcado", e.target.checked);
      atualizarMassa();
    });
    cartao.querySelector("img").addEventListener("click", (e) => {
      Object.assign($("ampliada").querySelector("img"), { src: e.target.src, alt: e.target.alt });
      $("ampliada").showModal();
    });
    grade.append(cartao);
  }
  atualizarSituacao();
  atualizarMassa();
}

function montarFiltros() {
  const atual = $("f-cat").value;
  $("f-cat").innerHTML = opcoesCategorias("todas as categorias");
  $("f-cat").value = atual;
  categoriasDaMassa.splice(0, categoriasDaMassa.length, ...categoriasDaMassa.filter((c) => estado.categorias.includes(c)));
  $("m-cats").replaceChildren(seletorCategorias(categoriasDaMassa, () => {}, "(não mudar)"));
}

$("f-cat").addEventListener("change", desenhar);
$("f-status").addEventListener("change", desenhar);
$("marcar-todos").addEventListener("click", () => { visiveis().forEach((n) => marcados.add(n)); desenhar(); });
$("limpar-marcas").addEventListener("click", () => { marcados.clear(); desenhar(); });

$("nova-cat").addEventListener("click", () => {
  const nome = (prompt("nome da nova categoria:") || "").trim().toLowerCase();
  if (!nome || estado.categorias.includes(nome)) return;
  estado.categorias.splice(Math.max(estado.categorias.indexOf("outros"), 0), 0, nome);
  guardar();
  montarFiltros();
  desenhar();
});

$("aplicar").addEventListener("click", () => {
  const mudanca = { status: $("m-status").value, colecao: $("m-colecao").value.trim() };
  const novasOpcoes = opcoesDaMassa
    .map((o) => ({ tamanho: o.tamanho.trim(), valor: o.valor.trim() }))
    .filter((o) => o.tamanho || o.valor);
  marcados.forEach((n) => {
    for (const [campo, valor] of Object.entries(mudanca)) if (valor) dado(n)[campo] = valor;
    if (novasOpcoes.length) dado(n).opcoes = novasOpcoes.map((o) => ({ ...o }));
    if (categoriasDaMassa.length) {
      const atuais = $("m-modo").value === "trocar" ? [] : dado(n).categorias.filter((c) => c !== "outros" || categoriasDaMassa.includes("outros"));
      dado(n).categorias = [...new Set([...atuais, ...categoriasDaMassa])]
        .sort((a, b) => estado.categorias.indexOf(a) - estado.categorias.indexOf(b));
    }
  });
  marcados.clear();
  $("m-status").value = "";
  $("m-colecao").value = "";
  categoriasDaMassa.length = 0;
  $("m-cats").replaceChildren(seletorCategorias(categoriasDaMassa, () => {}, "(não mudar)"));
  opcoesDaMassa.length = 0;
  $("m-opcoes").replaceChildren(editorOpcoes(opcoesDaMassa, () => {}));
  guardar();
  desenhar();
});

const textoDoArquivo = () =>
  "// Dados dos flashes. Quem edita é o painel.html (botão \"salvar no site\").\n" +
  "// Pode editar à mão também, mas cuidado com aspas e vírgulas.\n" +
  "window.FLASHES_DADOS = " + JSON.stringify(limpo(estado), null, 1) + ";\n";

// Usado pelo editar.html, que tem o botão "publicar".
window.painelEmbutido = {
  mudou: () => JSON.stringify(limpo(estado)) !== ultimoSalvo,
  texto: textoDoArquivo,
  publicado: () => { ultimoSalvo = JSON.stringify(limpo(estado)); atualizarSituacao(); },
};

$("salvar").addEventListener("click", async () => {
  const texto = textoDoArquivo();
  try {
    if (window.showSaveFilePicker) {
      const arquivo = await showSaveFilePicker({
        suggestedName: "flashes-dados.js",
        types: [{ description: "JavaScript", accept: { "text/javascript": [".js"] } }],
      });
      const escrita = await arquivo.createWritable();
      await escrita.write(texto);
      await escrita.close();
    } else {
      throw new Error("sem seletor");
    }
  } catch (erro) {
    if (erro.name === "AbortError") return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([texto], { type: "text/javascript" }));
    link.download = "flashes-dados.js";
    link.click();
    alert("O arquivo flashes-dados.js foi baixado. Copie ele para a pasta monasy, substituindo o que já existe.");
  }
  ultimoSalvo = JSON.stringify(limpo(estado));
  atualizarSituacao();
});

$("m-opcoes").append(editorOpcoes(opcoesDaMassa, () => {}));
montarFiltros();
desenhar();
