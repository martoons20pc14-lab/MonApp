/**
 * MonApp — Simulador Visual y Funcional de Billetera Digital
 * Proyecto 100% local (HTML/CSS/JS Vanilla + localStorage).
 * Sin conexión bancaria ni transacciones reales.
 */

const STORAGE_KEY = "monapp_sim_state_v1";

const DEFAULT_STATE = {
  user: {
    name: "Camila Rojas",
    phone: "3000000000",
    pin: "1234",
    initialBalance: 1250000
  },
  settings: {
    hideBalance: false,
    hideOnStart: false,
    notificationsEnabled: true,
    darkMode: false
  },
  balance: 1250000,
  pockets: [
    { id: "pkt_1", name: "Viaje Cartagena", goal: 800000, saved: 250000 },
    { id: "pkt_2", name: "Fondo Emergencia", goal: 500000, saved: 150000 }
  ],
  contacts: [
    { id: "cnt_1", name: "Mateo Gómez", phone: "3100001122" },
    { id: "cnt_2", name: "Laura Méndez", phone: "3200003344" },
    { id: "cnt_3", name: "Andrés Silva", phone: "3150005566" }
  ],
  notifications: [
    {
      id: "ntf_1",
      title: "Bienvenido a MonApp Simulador",
      body: "Todos los saldos y movimientos son ficticios para fines educativos.",
      time: "Hoy"
    }
  ],
  transactions: []
};

function createSeedTransactions(initialBal) {
  const now = new Date();
  const fmtIso = (minsAgo) => new Date(now.getTime() - minsAgo * 60000).toISOString();
  return [
    {
      id: "TX-SIM-1003",
      type: "egreso",
      category: "Pago Comercio",
      title: "Café Central Demo",
      target: "3009998877",
      reference: "FAC-1029",
      note: "Desayuno",
      amount: 18500,
      balanceAfter: initialBal,
      timestamp: fmtIso(45)
    },
    {
      id: "TX-SIM-1002",
      type: "ingreso",
      category: "Recibir plata",
      title: "Laura Méndez",
      target: "3200003344",
      reference: "REC-4410",
      note: "Aporte compartido",
      amount: 68500,
      balanceAfter: initialBal + 18500,
      timestamp: fmtIso(320)
    },
    {
      id: "TX-SIM-1001",
      type: "ingreso",
      category: "Saldo Inicial",
      title: "Carga inicial simulador",
      target: "Sistema MonApp",
      reference: "INIT-0001",
      note: "Capital ficticio",
      amount: 1200000,
      balanceAfter: 1200000,
      timestamp: fmtIso(1440)
    }
  ];
}

let state = loadState();
let pinBuffer = "";
let cardRevealed = false;
let selectedOperator = "Claro Sim";
let selectedPayMode = "comercio";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = structuredClone(DEFAULT_STATE);
      fresh.transactions = createSeedTransactions(fresh.balance);
      saveState(fresh);
      return fresh;
    }
    return JSON.parse(raw);
  } catch (e) {
    const fallback = structuredClone(DEFAULT_STATE);
    fallback.transactions = createSeedTransactions(fallback.balance);
    return fallback;
  }
}

function saveState(nextState = state) {
  state = nextState;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* ==================== FORMATEADORES ==================== */
function formatCOP(value) {
  const num = Number(value) || 0;
  return "$ " + num.toLocaleString("es-CO", { maximumFractionDigits: 0 });
}

function formatPhone(phone) {
  const clean = String(phone || "").replace(/\D/g, "");
  if (clean.length === 10) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6)}`;
  }
  return clean || "300 000 0000";
}

function formatDateTime(isoString) {
  const d = new Date(isoString);
  return {
    date: d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
  };
}

function generateRef(prefix = "SIM") {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${rand}`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días,";
  if (h < 19) return "Buenas tardes,";
  return "Buenas noches,";
}

/* ==================== PANTALLA DE BLOQUEO PIN ==================== */
function initLockScreen() {
  const greetingEl = document.getElementById("lockGreeting");
  greetingEl.textContent = `Hola, ${state.user.name.split(" ")[0]}`;
  updatePinDots();

  document.getElementById("pinKeypad").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const key = btn.dataset.key;
    const action = btn.dataset.action;
    const errEl = document.getElementById("pinError");
    errEl.textContent = "";

    if (key !== undefined) {
      if (pinBuffer.length < 4) {
        pinBuffer += key;
        updatePinDots();
        if (pinBuffer.length === 4) {
          setTimeout(verifyPin, 140);
        }
      }
    } else if (action === "back") {
      pinBuffer = pinBuffer.slice(0, -1);
      updatePinDots();
    } else if (action === "hint") {
      errEl.textContent = `PIN actual configurado: ${state.user.pin}`;
    }
  });
}

function updatePinDots() {
  const dots = document.querySelectorAll("#pinDots span");
  dots.forEach((dot, idx) => {
    dot.classList.toggle("filled", idx < pinBuffer.length);
  });
}

function verifyPin() {
  if (pinBuffer === state.user.pin) {
    pinBuffer = "";
    updatePinDots();
    document.getElementById("lockScreen").classList.add("hidden");
    document.getElementById("appShell").classList.remove("hidden");
    if (state.settings.hideOnStart) {
      state.settings.hideBalance = true;
    }
    renderAll();
    showToast(`Sesión iniciada como ${state.user.name}`);
  } else {
    document.getElementById("pinError").textContent = "PIN incorrecto. Intenta de nuevo.";
    pinBuffer = "";
    updatePinDots();
  }
}

/* ==================== NAVEGACIÓN ENTRE VISTAS ==================== */
function navigateTo(viewName) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".bottom-nav .nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === viewName);
  });

  if (viewName === "receive") drawSimulatedQR();
  if (viewName === "history") renderHistoryList();
  if (viewName === "pockets") renderPockets();
  if (viewName === "profile") syncProfileForm();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ==================== RENDERIZADO PRINCIPAL ==================== */
function renderAll() {
  applyTheme();
  renderHeaderAndBalance();
  renderContacts();
  renderHomeRecentTx();
  renderHistoryList();
  renderPockets();
  syncProfileForm();
  updateNotifBadge();
}

function applyTheme() {
  document.body.classList.toggle("dark-mode", Boolean(state.settings.darkMode));
}

function renderHeaderAndBalance() {
  document.getElementById("greetingLabel").textContent = getGreeting();
  document.getElementById("headerUserName").textContent = state.user.name;
  document.getElementById("headerAvatar").textContent = state.user.name.charAt(0).toUpperCase();
  document.getElementById("cardPhoneDisplay").textContent = formatPhone(state.user.phone);
  document.getElementById("receiveUserName").textContent = state.user.name;
  document.getElementById("receivePhoneText").textContent = formatPhone(state.user.phone);
  document.getElementById("virtualCardHolder").textContent = state.user.name.toUpperCase();

  const pocketsSum = state.pockets.reduce((acc, p) => acc + p.saved, 0);
  const hidden = state.settings.hideBalance;

  document.getElementById("mainBalanceDisplay").textContent = hidden ? "$ •••••••" : formatCOP(state.balance);
  document.getElementById("pocketsTotalDisplay").textContent = hidden ? "$ •••••" : formatCOP(pocketsSum);
  document.getElementById("pocketsBannerTotal").textContent = formatCOP(pocketsSum);
}

function renderContacts() {
  const homeStrip = document.getElementById("homeFavoritesList");
  const sendStrip = document.getElementById("sendContactsStrip");

  const html = state.contacts
    .map(
      (c) => `
      <button type="button" class="contact-chip" data-contact-id="${c.id}">
        <div class="contact-avatar">${c.name.charAt(0).toUpperCase()}</div>
        <div class="contact-info">
          <strong>${c.name}</strong>
          <small>${formatPhone(c.phone)}</small>
        </div>
      </button>
    `
    )
    .join("");

  homeStrip.innerHTML = html || `<span class="muted-small">Sin contactos favoritos</span>`;
  sendStrip.innerHTML = html || `<span class="muted-small">Agrega contactos al enviar</span>`;

  homeStrip.querySelectorAll(".contact-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const c = state.contacts.find((item) => item.id === chip.dataset.contactId);
      if (!c) return;
      navigateTo("send");
      document.getElementById("sendPhone").value = c.phone;
      document.getElementById("sendName").value = c.name;
    });
  });

  sendStrip.querySelectorAll(".contact-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const c = state.contacts.find((item) => item.id === chip.dataset.contactId);
      if (!c) return;
      document.getElementById("sendPhone").value = c.phone;
      document.getElementById("sendName").value = c.name;
    });
  });
}

function buildTxItemHTML(tx) {
  const isIn = tx.type === "ingreso";
  const dt = formatDateTime(tx.timestamp);
  const sign = isIn ? "+" : "-";
  return `
    <div class="tx-item" data-tx-id="${tx.id}">
      <div class="tx-left">
        <div class="tx-badge ${isIn ? "in" : "out"}">${isIn ? "↓" : "↑"}</div>
        <div class="tx-meta">
          <strong>${tx.title}</strong>
          <span>${tx.category} • ${dt.date} ${dt.time}</span>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${isIn ? "in" : "out"}">${sign}${formatCOP(tx.amount)}</span>
        <span class="tx-balance-after">Saldo: ${formatCOP(tx.balanceAfter)}</span>
      </div>
    </div>
  `;
}

function renderHomeRecentTx() {
  const container = document.getElementById("homeRecentTxList");
  const recent = state.transactions.slice(0, 4);
  if (!recent.length) {
    container.innerHTML = `<div class="empty-state">Aún no hay movimientos registrados.</div>`;
    return;
  }
  container.innerHTML = recent.map(buildTxItemHTML).join("");
  attachTxClickHandlers(container);
}

function renderHistoryList() {
  const container = document.getElementById("fullHistoryList");
  const query = document.getElementById("historySearch").value.trim().toLowerCase();
  const typeFilter = document.getElementById("historyTypeFilter").value;
  const dateFilter = document.getElementById("historyDateFilter").value;
  const now = new Date();

  const filtered = state.transactions.filter((tx) => {
    if (typeFilter !== "all" && tx.type !== typeFilter) return false;
    if (query) {
      const haystack = `${tx.title} ${tx.category} ${tx.reference} ${tx.note || ""} ${tx.target}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (dateFilter !== "all") {
      const txDate = new Date(tx.timestamp);
      const diffDays = (now - txDate) / (1000 * 60 * 60 * 24);
      if (dateFilter === "today" && txDate.toDateString() !== now.toDateString()) return false;
      if (dateFilter === "7days" && diffDays > 7) return false;
      if (dateFilter === "30days" && diffDays > 30) return false;
    }
    return true;
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state">No se encontraron movimientos con esos filtros.</div>`;
    return;
  }

  container.innerHTML = filtered.map(buildTxItemHTML).join("");
  attachTxClickHandlers(container);
}

function attachTxClickHandlers(container) {
  container.querySelectorAll(".tx-item").forEach((el) => {
    el.addEventListener("click", () => {
      const tx = state.transactions.find((t) => t.id === el.dataset.txId);
      if (tx) openReceiptModal(tx, false);
    });
  });
}

/* ==================== REGISTRO DE TRANSACCIONES ==================== */
function recordTransaction({ type, category, title, target, reference, note, amount }) {
  const numericAmount = Number(amount);
  if (type === "egreso") {
    state.balance -= numericAmount;
  } else {
    state.balance += numericAmount;
  }

  const tx = {
    id: `TX-SIM-${Date.now().toString().slice(-6)}`,
    type,
    category,
    title,
    target: target || "N/A",
    reference: reference || generateRef("MON"),
    note: note || "",
    amount: numericAmount,
    balanceAfter: state.balance,
    timestamp: new Date().toISOString()
  };

  state.transactions.unshift(tx);
  pushInternalNotification(
    `${type === "ingreso" ? "Ingreso recibido" : "Operación realizada"}: ${formatCOP(numericAmount)}`,
    `${category} — ${title}`
  );
  saveState();
  renderAll();
  return tx;
}

/* ==================== NOTIFICACIONES INTERNAS ==================== */
function pushInternalNotification(title, body) {
  state.notifications.unshift({
    id: `ntf_${Date.now()}`,
    title,
    body,
    time: new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
  });
  if (state.notifications.length > 20) state.notifications.pop();
  if (state.settings.notificationsEnabled) {
    showToast(`${title} • ${body}`);
  }
}

function updateNotifBadge() {
  const dot = document.getElementById("notifDot");
  dot.classList.toggle("active", state.notifications.length > 0);
}

function showToast(message) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

/* ==================== MODALES Y COMPROBANTES ==================== */
function openModal(html) {
  const overlay = document.getElementById("modalOverlay");
  const content = document.getElementById("modalContent");
  content.innerHTML = html;
  overlay.classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalOverlay").classList.add("hidden");
}

function openConfirmModal({ title, rows, onConfirm }) {
  const rowsHtml = rows
    .map(
      (r) => `
      <div class="receipt-row">
        <span class="muted-small">${r.label}</span>
        <strong>${r.value}</strong>
      </div>
    `
    )
    .join("");

  openModal(`
    <span class="badge-sim">CONFIRMACIÓN SIMULADA</span>
    <h3 style="margin-bottom:8px;">${title}</h3>
    <p class="muted-small">Verifica los datos antes de confirmar esta operación ficticia.</p>
    <div class="receipt-box">${rowsHtml}</div>
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:14px;">
      <button type="button" id="modalCancelBtn" class="btn-secondary">Cancelar</button>
      <button type="button" id="modalConfirmBtn" class="btn-primary">Confirmar</button>
    </div>
  `);

  document.getElementById("modalCancelBtn").addEventListener("click", closeModal);
  document.getElementById("modalConfirmBtn").addEventListener("click", () => {
    closeModal();
    onConfirm();
  });
}

function openReceiptModal(tx, isNew = true) {
  const dt = formatDateTime(tx.timestamp);
  openModal(`
    <div style="text-align:center;">
      <div class="success-check">✓</div>
      <span class="badge-sim">COMPROBANTE FICTICIO — SIN VALIDEZ LEGAL</span>
      <h3>${isNew ? "¡Operación exitosa!" : "Detalle del movimiento"}</h3>
      <h2 style="color:var(--brand-magenta); margin:8px 0;">${tx.type === "ingreso" ? "+" : "-"}${formatCOP(tx.amount)}</h2>
    </div>

    <div class="receipt-box">
      <div class="receipt-row"><span class="muted-small">Tipo</span><strong>${tx.category}</strong></div>
      <div class="receipt-row"><span class="muted-small">Destinatario / Origen</span><strong>${tx.title}</strong></div>
      <div class="receipt-row"><span class="muted-small">Cuenta / Ref</span><strong>${tx.target}</strong></div>
      <div class="receipt-row"><span class="muted-small">N° Transacción</span><strong>${tx.id}</strong></div>
      <div class="receipt-row"><span class="muted-small">Referencia</span><strong>${tx.reference}</strong></div>
      <div class="receipt-row"><span class="muted-small">Fecha y hora</span><strong>${dt.date} • ${dt.time}</strong></div>
      <div class="receipt-row"><span class="muted-small">Estado</span><strong style="color:var(--success);">APROBADA (SIMULADOR)</strong></div>
      <div class="receipt-row"><span class="muted-small">Saldo posterior</span><strong>${formatCOP(tx.balanceAfter)}</strong></div>
      ${tx.note ? `<div class="receipt-row"><span class="muted-small">Nota</span><strong>${tx.note}</strong></div>` : ""}
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
      <button type="button" id="btnDownloadReceiptImg" class="btn-secondary">Descargar PNG</button>
      <button type="button" id="btnRepeatTx" class="btn-secondary">Repetir operación</button>
    </div>
    <button type="button" id="btnCloseReceipt" class="btn-primary" style="margin-top:10px;">Listo</button>
  `);

  document.getElementById("btnCloseReceipt").addEventListener("click", closeModal);
  document.getElementById("btnDownloadReceiptImg").addEventListener("click", () => downloadReceiptPNG(tx));
  document.getElementById("btnRepeatTx").addEventListener("click", () => {
    closeModal();
    repeatTransaction(tx);
  });
}

function downloadReceiptPNG(tx) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 820;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#200020";
  ctx.fillRect(0, 0, canvas.width, 130);

  ctx.fillStyle = "#da0081";
  ctx.fillRect(0, 130, canvas.width, 14);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 34px sans-serif";
  ctx.fillText("MonApp — Comprobante", 36, 65);
  ctx.font = "bold 18px sans-serif";
  ctx.fillStyle = "#ffb3df";
  ctx.fillText("SIMULACIÓN EDUCATIVA • DINERO FICTICIO", 36, 102);

  const dt = formatDateTime(tx.timestamp);
  const lines = [
    ["Estado:", "APROBADO (SIMULADOR)"],
    ["Operación:", tx.category],
    ["Titular / Comercio:", tx.title],
    ["Destino / Cuenta:", tx.target],
    ["Valor:", `${tx.type === "ingreso" ? "+" : "-"}${formatCOP(tx.amount)}`],
    ["N° Transacción:", tx.id],
    ["Referencia:", tx.reference],
    ["Fecha y Hora:", `${dt.date} ${dt.time}`],
    ["Saldo Posterior:", formatCOP(tx.balanceAfter)]
  ];

  let y = 210;
  lines.forEach(([label, val]) => {
    ctx.fillStyle = "#6b5e73";
    ctx.font = "20px sans-serif";
    ctx.fillText(label, 36, y);

    ctx.fillStyle = "#200020";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText(String(val), 260, y);

    ctx.strokeStyle = "#eee6f3";
    ctx.beginPath();
    ctx.moveTo(36, y + 18);
    ctx.lineTo(604, y + 18);
    ctx.stroke();
    y += 56;
  });

  ctx.fillStyle = "#da0081";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("ESTE DOCUMENTO ES UNA SIMULACIÓN SIN VALOR FINANCIERO REAL.", 36, 770);

  const link = document.createElement("a");
  link.download = `Comprobante_MonApp_${tx.id}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  showToast("Comprobante descargado en PNG");
}

function repeatTransaction(tx) {
  if (tx.category === "Envío de plata") {
    navigateTo("send");
    document.getElementById("sendPhone").value = tx.target.replace(/\D/g, "");
    document.getElementById("sendName").value = tx.title;
    document.getElementById("sendAmount").value = tx.amount;
    document.getElementById("sendNote").value = tx.note || "";
  } else if (tx.category === "Recibir plata") {
    navigateTo("receive");
    document.getElementById("receiveSender").value = tx.title;
    document.getElementById("receiveAmount").value = tx.amount;
  } else {
    navigateTo("pay");
    document.getElementById("payTargetName").value = tx.title;
    document.getElementById("payReference").value = tx.reference;
    document.getElementById("payAmount").value = tx.amount;
  }
}

/* ==================== CÓDIGO QR SIMULADO ==================== */
function drawSimulatedQR() {
  const canvas = document.getElementById("receiveQrCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cellSize = Math.floor(size / cells);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const seedStr = `${state.user.name}-${state.user.phone}-MONAPP-SIM`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash + seedStr.charCodeAt(i);
    hash |= 0;
  }

  const drawFinder = (gx, gy) => {
    ctx.fillStyle = "#200020";
    ctx.fillRect(gx * cellSize, gy * cellSize, 7 * cellSize, 7 * cellSize);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect((gx + 1) * cellSize, (gy + 1) * cellSize, 5 * cellSize, 5 * cellSize);
    ctx.fillStyle = "#da0081";
    ctx.fillRect((gx + 2) * cellSize, (gy + 2) * cellSize, 3 * cellSize, 3 * cellSize);
  };

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inTopLeft = r < 7 && c < 7;
      const inTopRight = r < 7 && c >= cells - 7;
      const inBotLeft = r >= cells - 7 && c < 7;
      if (inTopLeft || inTopRight || inBotLeft) continue;

      const bit = Math.abs(Math.sin(hash + r * 31 + c * 17));
      if (bit > 0.48) {
        ctx.fillStyle = (r + c) % 5 === 0 ? "#da0081" : "#200020";
        ctx.fillRect(c * cellSize, r * cellSize, cellSize - 1, cellSize - 1);
      }
    }
  }

  drawFinder(0, 0);
  drawFinder(cells - 7, 0);
  drawFinder(0, cells - 7);
}

/* ==================== BOLSILLOS ==================== */
function renderPockets() {
  const listEl = document.getElementById("pocketsList");
  const totalSaved = state.pockets.reduce((acc, p) => acc + p.saved, 0);
  document.getElementById("pocketsBannerTotal").textContent = formatCOP(totalSaved);

  if (!state.pockets.length) {
    listEl.innerHTML = `<div class="empty-state">No tienes bolsillos creados. Pulsa "+ Crear" para empezar una meta de ahorro ficticia.</div>`;
    return;
  }

  listEl.innerHTML = state.pockets
    .map((p) => {
      const pct = Math.min(100, Math.round((p.saved / Math.max(1, p.goal)) * 100));
      return `
        <div class="pocket-card">
          <div class="pocket-top">
            <h4>${p.name}</h4>
            <span class="pill-tag">${pct}%</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:13px;">
            <span>Ahorrado: <strong>${formatCOP(p.saved)}</strong></span>
            <span class="muted-small">Meta: ${formatCOP(p.goal)}</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <div class="pocket-actions">
            <button type="button" class="btn-small" data-pkt-add="${p.id}">+ Meter plata</button>
            <button type="button" class="btn-secondary" style="padding:6px 10px; font-size:12px;" data-pkt-withdraw="${p.id}">Sacar</button>
            <button type="button" class="btn-danger" style="padding:6px 10px; font-size:12px;" data-pkt-del="${p.id}">✕</button>
          </div>
        </div>
      `;
    })
    .join("");

  listEl.querySelectorAll("[data-pkt-add]").forEach((btn) => {
    btn.addEventListener("click", () => openPocketMoveModal(btn.dataset.pktAdd, "add"));
  });
  listEl.querySelectorAll("[data-pkt-withdraw]").forEach((btn) => {
    btn.addEventListener("click", () => openPocketMoveModal(btn.dataset.pktWithdraw, "withdraw"));
  });
  listEl.querySelectorAll("[data-pkt-del]").forEach((btn) => {
    btn.addEventListener("click", () => deletePocket(btn.dataset.pktDel));
  });
}

function openCreatePocketModal() {
  openModal(`
    <h3>Crear bolsillo ficticio</h3>
    <form id="newPocketForm" class="form-stack" style="margin-top:12px;">
      <div class="form-group">
        <label for="pktNameInput">Nombre del bolsillo</label>
        <input type="text" id="pktNameInput" placeholder="Ej: Vacaciones, Moto, Universidad" required />
      </div>
      <div class="form-group">
        <label for="pktGoalInput">Meta de ahorro (COP)</label>
        <input type="number" id="pktGoalInput" min="1000" step="1000" placeholder="500000" required />
      </div>
      <p id="pktModalErr" class="error-msg"></p>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <button type="button" id="cancelPktModal" class="btn-secondary">Cancelar</button>
        <button type="submit" class="btn-primary">Crear bolsillo</button>
      </div>
    </form>
  `);

  document.getElementById("cancelPktModal").addEventListener("click", closeModal);
  document.getElementById("newPocketForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("pktNameInput").value.trim();
    const goal = Number(document.getElementById("pktGoalInput").value);
    if (!name || goal < 1000) {
      document.getElementById("pktModalErr").textContent = "Ingresa un nombre y una meta mínima de $1.000.";
      return;
    }
    state.pockets.push({ id: `pkt_${Date.now()}`, name, goal, saved: 0 });
    saveState();
    closeModal();
    renderAll();
    showToast(`Bolsillo "${name}" creado`);
  });
}

function openPocketMoveModal(pocketId, mode) {
  const pocket = state.pockets.find((p) => p.id === pocketId);
  if (!pocket) return;
  const isAdd = mode === "add";

  openModal(`
    <h3>${isAdd ? "Meter plata al bolsillo" : "Sacar plata del bolsillo"}</h3>
    <p class="muted-small" style="margin:6px 0 12px;">
      Bolsillo: <strong>${pocket.name}</strong> • Guardado: <strong>${formatCOP(pocket.saved)}</strong><br/>
      Disponible principal: <strong>${formatCOP(state.balance)}</strong>
    </p>
    <form id="pocketMoveForm" class="form-stack">
      <div class="form-group">
        <label for="pktMoveAmount">Valor (COP)</label>
        <input type="number" id="pktMoveAmount" min="100" step="100" placeholder="20000" required />
      </div>
      <p id="pktMoveErr" class="error-msg"></p>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <button type="button" id="cancelPktMove" class="btn-secondary">Cancelar</button>
        <button type="submit" class="btn-primary">${isAdd ? "Transferir" : "Retirar al disponible"}</button>
      </div>
    </form>
  `);

  document.getElementById("cancelPktMove").addEventListener("click", closeModal);
  document.getElementById("pocketMoveForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const amt = Number(document.getElementById("pktMoveAmount").value);
    const err = document.getElementById("pktMoveErr");

    if (!amt || amt <= 0) {
      err.textContent = "Ingresa un valor válido.";
      return;
    }

    if (isAdd) {
      if (amt > state.balance) {
        err.textContent = "Saldo disponible insuficiente.";
        return;
      }
      pocket.saved += amt;
      recordTransaction({
        type: "egreso",
        category: "Ahorro Bolsillo",
        title: `Bolsillo: ${pocket.name}`,
        target: pocket.id,
        reference: generateRef("PKT"),
        note: "Transferencia a bolsillo",
        amount: amt
      });
    } else {
      if (amt > pocket.saved) {
        err.textContent = "No tienes suficiente saldo en este bolsillo.";
        return;
      }
      pocket.saved -= amt;
      recordTransaction({
        type: "ingreso",
        category: "Retiro Bolsillo",
        title: `Bolsillo: ${pocket.name}`,
        target: pocket.id,
        reference: generateRef("PKT"),
        note: "Regreso a saldo disponible",
        amount: amt
      });
    }
    closeModal();
  });
}

function deletePocket(pocketId) {
  const idx = state.pockets.findIndex((p) => p.id === pocketId);
  if (idx === -1) return;
  const pkt = state.pockets[idx];
  if (pkt.saved > 0) {
    recordTransaction({
      type: "ingreso",
      category: "Cierre Bolsillo",
      title: `Devolución: ${pkt.name}`,
      target: pkt.id,
      reference: generateRef("PKT"),
      note: "Bolsillo eliminado",
      amount: pkt.saved
    });
  }
  state.pockets.splice(idx, 1);
  saveState();
  renderAll();
  showToast(`Bolsillo "${pkt.name}" eliminado`);
}

/* ==================== PERFIL Y CONFIGURACIÓN ==================== */
function syncProfileForm() {
  document.getElementById("cfgUserName").value = state.user.name;
  document.getElementById("cfgUserPhone").value = state.user.phone;
  document.getElementById("cfgInitialBalance").value = state.user.initialBalance;
  document.getElementById("cfgHideOnStart").checked = Boolean(state.settings.hideOnStart);
  document.getElementById("cfgEnableNotifs").checked = Boolean(state.settings.notificationsEnabled);
  document.getElementById("cfgDarkMode").checked = Boolean(state.settings.darkMode);
}

function exportHistoryCSV() {
  if (!state.transactions.length) {
    showToast("No hay movimientos para exportar.");
    return;
  }
  const headers = ["ID", "Tipo", "Categoria", "Titulo", "Destino", "Referencia", "Monto", "SaldoPosterior", "FechaISO", "Nota"];
  const rows = state.transactions.map((t) => [
    t.id,
    t.type,
    `"${t.category}"`,
    `"${t.title}"`,
    `"${t.target}"`,
    t.reference,
    t.amount,
    t.balanceAfter,
    t.timestamp,
    `"${(t.note || "").replace(/"/g, '""')}"`
  ]);
  
const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Historial_MonApp_Simulador_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Historial descargado en CSV");
}

/* ==================== EVENTOS GLOBALES ==================== */
document.addEventListener("DOMContentLoaded", () => {
  initLockScreen();

  // Navegación por data-nav
  document.body.addEventListener("click", (e) => {
    const navTrigger = e.target.closest("[data-nav]");
    if (navTrigger) {
      navigateTo(navTrigger.dataset.nav);
    }

    // Botones de montos rápidos
    const amtBtn = e.target.closest(".quick-amounts button");
    if (amtBtn) {
      const targetId = amtBtn.parentElement.dataset.target;
      const input = document.getElementById(targetId);
      if (input) input.value = amtBtn.dataset.val;
    }
  });

  // Cerrar modal al tocar fondo
  document.getElementById("modalOverlay").addEventListener("click", (e) => {
    if (e.target.id === "modalOverlay") closeModal();
  });

  // Header acciones
  document.getElementById("btnOpenProfile").addEventListener("click", () => navigateTo("profile"));
  document.getElementById("btnToggleBalance").addEventListener("click", () => {
    state.settings.hideBalance = !state.settings.hideBalance;
    saveState();
    renderHeaderAndBalance();
  });

  document.getElementById("btnThemeToggle").addEventListener("click", () => {
    state.settings.darkMode = !state.settings.darkMode;
    saveState();
    renderAll();
  });

  document.getElementById("btnLockApp").addEventListener("click", () => {
    document.getElementById("appShell").classList.add("hidden");
    document.getElementById("lockScreen").classList.remove("hidden");
    document.getElementById("lockGreeting").textContent = `Hola, ${state.user.name.split(" ")[0]}`;
  });

  document.getElementById("btnNotifications").addEventListener("click", () => {
    const itemsHtml = state.notifications.length
      ? state.notifications
          .map(
            (n) => `
          <div class="receipt-row" style="flex-direction:column; align-items:flex-start; gap:3px;">
            <div style="display:flex; justify-content:space-between; width:100%;">
              <strong>${n.title}</strong>
              <small class="muted-small">${n.time}</small>
            </div>
            <span class="muted-small">${n.body}</span>
          </div>`
          )
          .join("")
      : `<p class="muted-small">Sin notificaciones recientes.</p>`;

    openModal(`
      <h3>Notificaciones internas</h3>
      <div class="receipt-box">${itemsHtml}</div>
      <button type="button" id="closeNotifModal" class="btn-primary">Cerrar</button>
    `);
    document.getElementById("closeNotifModal").addEventListener("click", closeModal);
  });

  // Agregar contacto rápido
  document.getElementById("btnAddContactQuick").addEventListener("click", () => {
    openModal(`
      <h3>Nuevo contacto favorito</h3>
      <form id="addContactForm" class="form-stack" style="margin-top:12px;">
        <div class="form-group">
          <label for="newCntName">Nombre</label>
          <input type="text" id="newCntName" placeholder="Ej: Sofía Castro" required />
        </div>
        <div class="form-group">
          <label for="newCntPhone">Celular ficticio (10 dígitos)</label>
          <input type="tel" id="newCntPhone" maxlength="10" placeholder="3110002233" required />
        </div>
        <p id="cntErr" class="error-msg"></p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <button type="button" id="cancelCnt" class="btn-secondary">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar</button>
        </div>
      </form>
    `);
    document.getElementById("cancelCnt").addEventListener("click", closeModal);
    document.getElementById("addContactForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("newCntName").value.trim();
      const phone = document.getElementById("newCntPhone").value.replace(/\D/g, "");
      if (!name || phone.length !== 10) {
        document.getElementById("cntErr").textContent = "Ingresa nombre y número de 10 dígitos.";
        return;
      }
      state.contacts.push({ id: `cnt_${Date.now()}`, name, phone });
      saveState();
      renderContacts();
      closeModal();
      showToast("Contacto guardado en favoritos");
    });
  });

  /* ---- ENVIAR PLATA ---- */
  document.getElementById("sendForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const phone = document.getElementById("sendPhone").value.replace(/\D/g, "");
    const name = document.getElementById("sendName").value.trim();
    const amount = Number(document.getElementById("sendAmount").value);
    const note = document.getElementById("sendNote").value.trim();
    const saveFav = document.getElementById("sendSaveFavorite").checked;
    const errEl = document.getElementById("sendError");
    errEl.textContent = "";

    if (phone.length !== 10) {
      errEl.textContent = "El número ficticio debe tener 10 dígitos.";
      return;
    }
    if (!name) {
      errEl.textContent = "Ingresa el nombre del destinatario.";
      return;
    }
    if (!amount || amount < 100) {
      errEl.textContent = "El monto mínimo a enviar es $100.";
      return;
    }
    if (amount > state.balance) {
      errEl.textContent = `Saldo insuficiente. Disponible: ${formatCOP(state.balance)}.`;
      return;
    }

    openConfirmModal({
      title: "Confirmar envío de plata",
      rows: [
        { label: "Destinatario", value: name },
        { label: "Celular ficticio", value: formatPhone(phone) },
        { label: "Valor a enviar", value: formatCOP(amount) },
        { label: "Costo transacción", value: "$ 0 (Simulador)" },
        { label: "Nota", value: note || "Sin nota" }
      ],
      onConfirm: () => {
        if (saveFav && !state.contacts.some((c) => c.phone === phone)) {
          state.contacts.push({ id: `cnt_${Date.now()}`, name, phone });
        }
        const tx = recordTransaction({
          type: "egreso",
          category: "Envío de plata",
          title: name,
          target: formatPhone(phone),
          reference: generateRef("ENV"),
          note,
          amount
        });
        document.getElementById("sendForm").reset();
        openReceiptModal(tx, true);
      }
    });
  });

  /* ---- RECIBIR PLATA ---- */
  document.getElementById("btnCopyPhone").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(state.user.phone);
      showToast("Número ficticio copiado al portapapeles");
    } catch {
      showToast(`Número ficticio: ${state.user.phone}`);
    }
  });

  document.getElementById("receiveForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const sender = document.getElementById("receiveSender").value.trim();
    const amount = Number(document.getElementById("receiveAmount").value);
    const concept = document.getElementById("receiveConcept").value.trim();
    const errEl = document.getElementById("receiveError");
    errEl.textContent = "";

    if (!sender) {
      errEl.textContent = "Ingresa el nombre del remitente ficticio.";
      return;
    }
    if (!amount || amount < 100) {
      errEl.textContent = "Ingresa un monto válido (mínimo $100).";
      return;
    }

    const tx = recordTransaction({
      type: "ingreso",
      category: "Recibir plata",
      title: sender,
      target: formatPhone(state.user.phone),
      reference: generateRef("REC"),
      note: concept,
      amount
    });
    document.getElementById("receiveForm").reset();
    openReceiptModal(tx, true);
  });

  /* ---- SACAR PLATA ---- */
  document.getElementById("withdrawForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const point = document.getElementById("withdrawPoint").value;
    const amount = Number(document.getElementById("withdrawAmount").value);
    const errEl = document.getElementById("withdrawError");
    errEl.textContent = "";

    if (!amount || amount < 10000 || amount % 10000 !== 0) {
      errEl.textContent = "Ingresa un monto en múltiplos de $10.000.";
      return;
    }
    if (amount > state.balance) {
      errEl.textContent = "Saldo disponible insuficiente para este retiro.";
      return;
    }

    openConfirmModal({
      title: "Confirmar retiro ficticio",
      rows: [
        { label: "Punto de retiro", value: point },
        { label: "Monto a retirar", value: formatCOP(amount) }
      ],
      onConfirm: () => {
        const otp = `${Math.floor(100 + Math.random() * 900)} ${Math.floor(100 + Math.random() * 900)}`;
        const codeBox = document.getElementById("withdrawCodeBox");
        codeBox.classList.remove("hidden");
        document.getElementById("withdrawOtpCode").textContent = otp;
        document.getElementById("withdrawOtpMeta").textContent = `Punto: ${point} • Monto: ${formatCOP(amount)}`;

        const tx = recordTransaction({
          type: "egreso",
          category: "Retiro de plata",
          title: point,
          target: `Código ${otp}`,
          reference: generateRef("RET"),
          note: "Retiro simulado",
          amount
        });
        document.getElementById("withdrawForm").reset();
        openReceiptModal(tx, true);
      }
    });
  });

  /* ---- RECARGAS ---- */
  document.getElementById("operatorGrid").addEventListener("click", (e) => {
    const btn = e.target.closest(".op-btn");
    if (!btn) return;
    document.querySelectorAll(".op-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedOperator = btn.dataset.op;
  });

  document.getElementById("topupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const phone = document.getElementById("topupPhone").value.replace(/\D/g, "");
    const amount = Number(document.getElementById("topupAmount").value);
    const errEl = document.getElementById("topupError");
    errEl.textContent = "";

    if (phone.length !== 10) {
      errEl.textContent = "Ingresa un número de celular de 10 dígitos.";
      return;
    }
    if (!amount || amount < 1000) {
      errEl.textContent = "El monto mínimo de recarga es $1.000.";
      return;
    }
    if (amount > state.balance) {
      errEl.textContent = "Saldo disponible insuficiente.";
      return;
    }

    openConfirmModal({
      title: "Resumen de recarga",
      rows: [
        { label: "Operador", value: selectedOperator },
        { label: "Línea celular", value: formatPhone(phone) },
        { label: "Valor recarga", value: formatCOP(amount) }
      ],
      onConfirm: () => {
        const tx = recordTransaction({
          type: "egreso",
          category: "Recarga celular",
          title: selectedOperator,
          target: formatPhone(phone),
          reference: generateRef("RCL"),
          note: "Paquete / Saldo móvil",
          amount
        });
        document.getElementById("topupForm").reset();
        openReceiptModal(tx, true);
      }
    });
  });

  /* ---- PAGOS ---- */
  document.getElementById("payModeTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedPayMode = btn.dataset.mode;

    const qrBox = document.getElementById("payQrSimulator");
    const label = document.getElementById("payTargetLabel");
    qrBox.classList.toggle("hidden", selectedPayMode !== "qr");

    if (selectedPayMode === "comercio") label.textContent = "Nombre del comercio ficticio";
    if (selectedPayMode === "qr") label.textContent = "Comercio detectado por QR";
    if (selectedPayMode === "contacto") label.textContent = "Nombre o celular del contacto ficticio";
  });

  document.getElementById("btnSimulateScanQr").addEventListener("click", () => {
    const demos = [
      { name: "Panadería La Espiga Demo", ref: "QR-99210", val: 14500 },
      { name: "Droguería Bienestar Sim", ref: "QR-55104", val: 32000 },
      { name: "Tienda Tech Bogotá Demo", ref: "QR-77312", val: 85000 }
    ];
    const pick = demos[Math.floor(Math.random() * demos.length)];
    document.getElementById("payTargetName").value = pick.name;
    document.getElementById("payReference").value = pick.ref;
    document.getElementById("payAmount").value = pick.val;
    showToast(`QR simulado leído: ${pick.name}`);
  });

  document.getElementById("payForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const targetName = document.getElementById("payTargetName").value.trim();
    const ref = document.getElementById("payReference").value.trim();
    const amount = Number(document.getElementById("payAmount").value);
    const errEl = document.getElementById("payError");
    errEl.textContent = "";

    if (!targetName || !ref) {
      errEl.textContent = "Completa el destinatario/comercio y la referencia.";
      return;
    }
    if (!amount || amount < 100) {
      errEl.textContent = "Ingresa un valor válido a pagar.";
      return;
    }
    if (amount > state.balance) {
      errEl.textContent = "Saldo disponible insuficiente.";
      return;
    }

    openConfirmModal({
      title: "Confirmar pago",
      rows: [
        { label: "Modalidad", value: selectedPayMode.toUpperCase() },
        { label: "Comercio / Destino", value: targetName },
        { label: "Referencia", value: ref },
        { label: "Valor", value: formatCOP(amount) }
      ],
      onConfirm: () => {
        const tx = recordTransaction({
          type: "egreso",
          category: `Pago (${selectedPayMode})`,
          title: targetName,
          target: ref,
          reference: ref,
          note: "Pago simulado",
          amount
        });
        document.getElementById("payForm").reset();
        openReceiptModal(tx, true);
      }
    });
  });

  /* ---- BOLSILLOS ---- */
  document.getElementById("btnOpenNewPocket").addEventListener("click", openCreatePocketModal);

  /* ---- SERVICIOS PÚBLICOS ---- */
  document.getElementById("servicesGrid").addEventListener("click", (e) => {
    const tile = e.target.closest(".service-tile");
    if (!tile) return;
    document.querySelectorAll(".service-tile").forEach((t) => t.classList.remove("active"));
    tile.classList.add("active");
    const srv = tile.dataset.service;
    document.getElementById("serviceCategoryInput").value = srv;
    document.getElementById("selectedServiceTitle").textContent = `Pagar servicio: ${srv}`;
  });

  document.getElementById("servicePayForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const category = document.getElementById("serviceCategoryInput").value;
    const ref = document.getElementById("serviceRef").value.trim();
    const amount = Number(document.getElementById("serviceAmount").value);
    const errEl = document.getElementById("serviceError");
    errEl.textContent = "";

    if (!ref) {
      errEl.textContent = "Ingresa el número de referencia o contrato.";
      return;
    }
    if (!amount || amount < 1000) {
      errEl.textContent = "El valor mínimo del servicio es $1.000.";
      return;
    }
    if (amount > state.balance) {
      errEl.textContent = "Saldo disponible insuficiente.";
      return;
    }

    openConfirmModal({
      title: `Pagar servicio de ${category}`,
      rows: [
        { label: "Servicio", value: category },
        { label: "Referencia factura", value: ref },
        { label: "Valor a pagar", value: formatCOP(amount) }
      ],
      onConfirm: () => {
        const tx = recordTransaction({
          type: "egreso",
          category: `Servicio ${category}`,
          title: `Factura ${category}`,
          target: ref,
          reference: ref,
          note: "Pago de servicio público",
          amount
        });
        document.getElementById("servicePayForm").reset();
        openReceiptModal(tx, true);
      }
    });
  });

  /* ---- HISTORIAL FILTROS Y CSV ---- */
  document.getElementById("historySearch").addEventListener("input", renderHistoryList);
  document.getElementById("historyTypeFilter").addEventListener("change", renderHistoryList);
  document.getElementById("historyDateFilter").addEventListener("change", renderHistoryList);
  document.getElementById("btnExportCsv").addEventListener("click", exportHistoryCSV);

  /* ---- PERFIL, TARJETA VIRTUAL Y AJUSTES ---- */
  document.getElementById("btnToggleCardDetails").addEventListener("click", (e) => {
    cardRevealed = !cardRevealed;
    document.getElementById("virtualCardNumber").textContent = cardRevealed
      ? "4532 8810 4492 8910"
      : "4532 •••• •••• 8910";
    e.target.textContent = cardRevealed ? "Ocultar" : "Ver datos";
  });

  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newName = document.getElementById("cfgUserName").value.trim();
    const newPhone = document.getElementById("cfgUserPhone").value.replace(/\D/g, "");
    const newInitBal = Number(document.getElementById("cfgInitialBalance").value);

    if (!newName || newPhone.length !== 10 || newInitBal < 0) {
      showToast("Verifica que el nombre, celular (10 dígitos) y saldo sean válidos.");
      return;
    }

    state.user.name = newName;
    state.user.phone = newPhone;
    state.user.initialBalance = newInitBal;
    saveState();
    renderAll();
    showToast("Datos de perfil actualizados");
  });

  document.getElementById("pinChangeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newPin = document.getElementById("cfgNewPin").value.trim();
    if (!/^\d{4}$/.test(newPin)) {
      showToast("El PIN debe tener exactamente 4 dígitos numéricos.");
      return;
    }
    state.user.pin = newPin;
    saveState();
    document.getElementById("cfgNewPin").value = "";
    showToast(`PIN ficticio actualizado a ${newPin}`);
  });

  document.getElementById("cfgHideOnStart").addEventListener("change", (e) => {
    state.settings.hideOnStart = e.target.checked;
    saveState();
  });

  document.getElementById("cfgEnableNotifs").addEventListener("change", (e) => {
    state.settings.notificationsEnabled = e.target.checked;
    saveState();
  });

  document.getElementById("cfgDarkMode").addEventListener("change", (e) => {
    state.settings.darkMode = e.target.checked;
    saveState();
    applyTheme();
  });

  document.getElementById("btnHelpModal").addEventListener("click", () => {
    openModal(`
      <span class="badge-sim">GUÍA DEL SIMULADOR MONAPP</span>
      <h3>¿Cómo funciona esta simulación?</h3>
      <div class="receipt-box" style="font-size:13px; line-height:1.5;">
        <p>• <strong>Dinero 100% ficticio:</strong> Ninguna transacción se conecta con bancos reales.</p>
        <p style="margin-top:8px;">• <strong>Persistencia local:</strong> Tus movimientos, bolsillos y ajustes se guardan en el <code>localStorage</code> de este navegador.</p>
        <p style="margin-top:8px;">• <strong>Comprobantes y CSV:</strong> Puedes descargar comprobantes individuales en imagen PNG o exportar todo tu historial a CSV.</p>
      </div>
      <button type="button" id="closeHelpBtn" class="btn-primary">Entendido</button>
    `);
    document.getElementById("closeHelpBtn").addEventListener("click", closeModal);
  });

  document.getElementById("btnResetSimulation").addEventListener("click", () => {
    openConfirmModal({
      title: "Reiniciar simulación",
      rows: [
        { label: "Acción", value: "Restaurar saldo inicial configurado" },
        { label: "Saldo a restaurar", value: formatCOP(state.user.initialBalance) }
      ],
      onConfirm: () => {
        state.balance = state.user.initialBalance;
        state.pockets = [];
        state.transactions = createSeedTransactions(state.balance);
        saveState();
        renderAll();
        showToast("Simulación reiniciada al saldo inicial");
      }
    });
  });

  document.getElementById("btnWipeAllData").addEventListener("click", () => {
    openConfirmModal({
      title: "Borrar todos los datos locales",
      rows: [
        { label: "Advertencia", value: "Se restablecerán usuario, PIN (1234), bolsillos e historial" }
      ],
      onConfirm: () => {
        localStorage.removeItem(STORAGE_KEY);
        state = loadState();
        renderAll();
        showToast("Todos los datos locales fueron restablecidos");
      }
    });
  });
});
