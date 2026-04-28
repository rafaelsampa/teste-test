// ── Config ────────────────────────────────────────────────────────────────────
const MESA_ID = parseInt(new URLSearchParams(location.search).get("mesa") || "1");
const API = "";
const POLLING_INTERVAL = 4000; // ms

document.getElementById("mesa-numero").textContent = MESA_ID;

// ── Estado ────────────────────────────────────────────────────────────────────
let carrinho = [];          // [{ produto, quantidade, observacao }]
let pedidoAtualId = null;
let pollingTimer = null;
let produtoPendente = null; // produto aguardando modal

// ── Utils ─────────────────────────────────────────────────────────────────────
function fmtBRL(v) {
  return "R$ " + Number(v).toFixed(2).replace(".", ",");
}

function toast(msg, tipo = "info") {
  const el = document.createElement("div");
  el.className = `toast ${tipo}`;
  el.textContent = msg;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

// ── Cardápio ──────────────────────────────────────────────────────────────────
async function carregarCardapio() {
  const lista = document.getElementById("cardapio-lista");
  try {
    const res = await fetch(`${API}/api/cardapio`);
    if (!res.ok) throw new Error("Erro ao carregar cardápio");
    const produtos = await res.json();

    lista.innerHTML = "";

    // Agrupar por categoria
    const categorias = {};
    for (const p of produtos) {
      const cat = p.categoria || "Outros";
      if (!categorias[cat]) categorias[cat] = [];
      categorias[cat].push(p);
    }

    for (const [cat, itens] of Object.entries(categorias)) {
      const label = document.createElement("p");
      label.className = "categoria-label";
      label.textContent = cat;
      lista.appendChild(label);

      const grid = document.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:8px";

      for (const p of itens) {
        const card = document.createElement("div");
        card.className = "produto-card";
        card.dataset.testid = `produto-card-${p.id}`;
        card.innerHTML = `
          <div class="produto-nome">${p.nome}</div>
          <div class="produto-descricao">${p.descricao || ""}</div>
          <div class="produto-footer">
            <span class="produto-preco">${fmtBRL(p.preco)}</span>
            <button class="btn-add-item"
              id="btn-add-${p.id}"
              data-testid="btn-add-produto-${p.id}"
              aria-label="Adicionar ${p.nome} ao carrinho"
              title="Adicionar ao pedido">+</button>
          </div>
        `;
        card.querySelector(".btn-add-item").addEventListener("click", () => abrirModal(p));
        grid.appendChild(card);
      }
      lista.appendChild(grid);
    }
  } catch (e) {
    lista.innerHTML = `<div class="loading" style="color:var(--danger)">⚠ Falha ao carregar o cardápio. Verifique se o servidor está rodando.</div>`;
  }
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function abrirModal(produto) {
  produtoPendente = produto;
  document.getElementById("modal-produto-nome").textContent = produto.nome;
  document.getElementById("modal-observacao-input").value = "";
  document.getElementById("modal-overlay").classList.add("visible");
  document.getElementById("modal-observacao-input").focus();
}

function fecharModal() {
  document.getElementById("modal-overlay").classList.remove("visible");
  produtoPendente = null;
}

document.getElementById("modal-cancelar-btn").addEventListener("click", fecharModal);

document.getElementById("modal-confirmar-btn").addEventListener("click", () => {
  if (!produtoPendente) return;
  const obs = document.getElementById("modal-observacao-input").value.trim();
  adicionarAoCarrinho(produtoPendente, obs);
  fecharModal();
});

document.getElementById("modal-overlay").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharModal();
});

document.getElementById("modal-observacao-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("modal-confirmar-btn").click();
  if (e.key === "Escape") fecharModal();
});

// ── Carrinho ──────────────────────────────────────────────────────────────────
function adicionarAoCarrinho(produto, observacao = "") {
  // Itens com mesma observacao são agrupados; senão cria novo
  const idx = carrinho.findIndex(i => i.produto.id === produto.id && i.observacao === observacao);
  if (idx >= 0) {
    carrinho[idx].quantidade += 1;
  } else {
    carrinho.push({ produto, quantidade: 1, observacao });
  }
  renderCarrinho();
  toast(`${produto.nome} adicionado!`, "success");
}

function removerDoCarrinho(idx) {
  carrinho.splice(idx, 1);
  renderCarrinho();
}

function alterarQtd(idx, delta) {
  carrinho[idx].quantidade += delta;
  if (carrinho[idx].quantidade <= 0) removerDoCarrinho(idx);
  else renderCarrinho();
}

function renderCarrinho() {
  const lista = document.getElementById("carrinho-lista");
  const vazio = document.getElementById("carrinho-vazio");
  const count = document.getElementById("carrinho-count");
  const subtotalEl = document.getElementById("subtotal-valor");
  const btnEnviar = document.getElementById("btn-enviar");

  const total = carrinho.reduce((s, i) => s + i.produto.preco * i.quantidade, 0);
  const totalItens = carrinho.reduce((s, i) => s + i.quantidade, 0);

  subtotalEl.textContent = fmtBRL(total);
  count.textContent = totalItens;
  btnEnviar.disabled = carrinho.length === 0 || pedidoAtualId !== null;

  if (carrinho.length === 0) {
    lista.innerHTML = "";
    lista.appendChild(document.getElementById("carrinho-vazio"));
    vazio.style.display = "";
    return;
  }

  // Remove o elemento vazio do DOM temporariamente
  if (vazio.parentNode) vazio.parentNode.removeChild(vazio);
  lista.innerHTML = "";

  carrinho.forEach((item, idx) => {
    const div = document.createElement("div");
    div.className = "carrinho-item";
    div.dataset.testid = `carrinho-item-${idx}`;
    div.innerHTML = `
      <div class="item-nome">${item.produto.nome}</div>
      <input
        class="item-observacao-input"
        id="obs-input-${idx}"
        data-testid="obs-input-${idx}"
        type="text"
        placeholder="Observação (ex: sem cebola)"
        value="${escapeHtml(item.observacao)}"
        maxlength="120"
      />
      <div class="item-controls">
        <div class="qty-controls">
          <button class="btn-qty" id="btn-dec-${idx}" data-testid="btn-dec-${idx}" aria-label="Diminuir quantidade">−</button>
          <span class="qty-valor" id="qty-${idx}" data-testid="qty-${idx}">${item.quantidade}</span>
          <button class="btn-qty" id="btn-inc-${idx}" data-testid="btn-inc-${idx}" aria-label="Aumentar quantidade">+</button>
        </div>
        <span class="item-preco">${fmtBRL(item.produto.preco * item.quantidade)}</span>
        <button class="btn-remover-item" id="btn-rem-${idx}" data-testid="btn-rem-${idx}" aria-label="Remover item">×</button>
      </div>
    `;

    div.querySelector(`#btn-dec-${idx}`).addEventListener("click", () => alterarQtd(idx, -1));
    div.querySelector(`#btn-inc-${idx}`).addEventListener("click", () => alterarQtd(idx, +1));
    div.querySelector(`#btn-rem-${idx}`).addEventListener("click", () => removerDoCarrinho(idx));
    div.querySelector(`#obs-input-${idx}`).addEventListener("change", (e) => {
      carrinho[idx].observacao = e.target.value;
    });

    lista.appendChild(div);
  });
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

document.getElementById("btn-limpar").addEventListener("click", () => {
  if (carrinho.length === 0) return;
  carrinho = [];
  renderCarrinho();
  toast("Carrinho limpo.", "info");
});

// ── Enviar Pedido ─────────────────────────────────────────────────────────────
document.getElementById("btn-enviar").addEventListener("click", async () => {
  if (carrinho.length === 0) return;
  const btn = document.getElementById("btn-enviar");
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Enviando...';

  const payload = {
    mesa_id: MESA_ID,
    itens: carrinho.map(i => ({
      produto_id: i.produto.id,
      quantidade: i.quantidade,
      observacao: i.observacao || "",
    })),
  };

  try {
    const res = await fetch(`${API}/api/pedidos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Erro ao enviar pedido");
    const pedido = await res.json();
    pedidoAtualId = pedido.id;
    toast(`Pedido #${pedido.id} enviado com sucesso! 🎉`, "success");
    carrinho = [];
    renderCarrinho();
    document.getElementById("btn-pagar").disabled = false;
    iniciarPolling(pedido.id);
  } catch (e) {
    toast("Falha ao enviar pedido. Tente novamente.", "error");
    btn.disabled = false;
  }

  btn.innerHTML = "Enviar Pedido";
});

// ── Polling de Status ─────────────────────────────────────────────────────────
const STATUS_STEPS = ["CRIADO", "PREPARANDO", "PRONTO", "A CAMINHO", "FINALIZADO"];
const STATUS_MSGS = {
  CRIADO:     "Pedido recebido! Aguardando confirmação da cozinha.",
  PREPARANDO: "🍳 Seu pedido está sendo preparado!",
  PRONTO:     "✅ Pedido pronto! Já vai sair.",
  "A CAMINHO":"🏃 O seu pedido está a caminho!",
  FINALIZADO: "🎉 Pedido finalizado. Obrigado pela visita!",
};

function atualizarStatusUI(status, id) {
  const section = document.getElementById("status-section");
  section.classList.add("visible");
  document.getElementById("status-pedido-id").textContent = id;

  const badge = document.getElementById("status-badge");
  badge.textContent = status;
  badge.className = "status-badge status-" + status.replace(" ", ".");

  const stepIdx = STATUS_STEPS.indexOf(status);
  document.querySelectorAll(".track-step").forEach((el, i) => {
    el.classList.remove("ativo", "passado");
    if (i < stepIdx) el.classList.add("passado");
    else if (i === stepIdx) el.classList.add("ativo");
  });

  document.getElementById("status-mensagem").textContent = STATUS_MSGS[status] || "";
}

function iniciarPolling(pedidoId) {
  pararPolling();
  pollingTimer = setInterval(async () => {
    try {
      const res = await fetch(`${API}/api/pedidos/${pedidoId}/status`);
      if (!res.ok) return;
      const data = await res.json();
      atualizarStatusUI(data.status, data.id);
      if (data.status === "FINALIZADO") pararPolling();
    } catch (_) {}
  }, POLLING_INTERVAL);
}

function pararPolling() {
  if (pollingTimer) { clearInterval(pollingTimer); pollingTimer = null; }
}

// ── Suporte ───────────────────────────────────────────────────────────────────
async function chamarSuporte(tipo) {
  const btn = document.getElementById(tipo === "garcom" ? "btn-garcom" : "btn-gerente");
  btn.disabled = true;

  try {
    const res = await fetch(`${API}/api/mesas/${MESA_ID}/suporte`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo }),
    });
    if (!res.ok) throw new Error();
    const emoji = tipo === "garcom" ? "🔔" : "👔";
    toast(`${emoji} ${tipo === "garcom" ? "Garçom" : "Gerente"} chamado! Aguarde.`, "info");
  } catch {
    toast("Falha ao chamar suporte. Tente novamente.", "error");
  }

  setTimeout(() => { btn.disabled = false; }, 5000);
}

document.getElementById("btn-garcom").addEventListener("click", () => chamarSuporte("garcom"));
document.getElementById("btn-gerente").addEventListener("click", () => chamarSuporte("gerente"));

// ── Pagamento ─────────────────────────────────────────────────────────────────
document.getElementById("btn-pagar").addEventListener("click", async () => {
  if (!pedidoAtualId) return;
  const btn = document.getElementById("btn-pagar");
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Processando pagamento...';

  try {
    const res = await fetch(`${API}/api/pedidos/${pedidoAtualId}/pagar`, { method: "POST" });
    if (!res.ok) throw new Error();
    const data = await res.json();
    toast("💳 Pagamento aprovado! Obrigado. 🎉", "success");
    atualizarStatusUI("FINALIZADO", data.id);
    pararPolling();
    btn.innerHTML = "✅ Pago";
    pedidoAtualId = null;
  } catch {
    toast("Falha no pagamento. Tente novamente.", "error");
    btn.disabled = false;
    btn.innerHTML = "💳 Solicitar Pagamento";
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────
carregarCardapio();
renderCarrinho();
