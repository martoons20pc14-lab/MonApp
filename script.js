/**
 * MonApp — Billetera digital
 * Almacenamiento local en navegador (HTML/CSS/JS Vanilla + localStorage).
 */

const STORAGE_KEY = "monapp_sim_state_v5";

const DEFAULT_STATE = {
  user: {
    name: "Martin Romero",
    phone: "3213640731",
    pin: "1411",
    initialBalance: 200000
  },
  settings: {
    hideBalance: false,
    hideOnStart: false,
    notificationsEnabled: true,
    darkMode: false
  },
  balance: 200000,
  pockets: [
    { id: "pkt_1", name: "Viaje Pasto", goal: 800000, saved: 250000 },
    { id: "pkt_2", name: "Fondo Ahorro", goal: 500000, saved: 150000 }
  ],
  contacts: [
    { id: "cnt_1", name: "Mami", phone: "3226564902" },
    { id: "cnt_2", name: "Thomas M Amigo", phone: "3229459041" },
    { id: "cnt_3", name: "Liam Primo 😎", phone: "3208049108" }
  ],
  notifications: [
    {
      id: "ntf_1",
      title: "Hola Martin",
      body: "Maneja tu plata a tu estilo",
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
      id: "TX-1003",
      type: "egreso",
      category: "Pago comercio",
      title: "Café Central",
      target: "3009998877",
      reference: "FAC-1029",
      note: "Desayuno",
      amount: 18500,
      balanceAfter: initialBal,
      timestamp: fmtIso(45)
    },
    {
      id: "TX-1002",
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
      id: "TX-1001",
      type: "ingreso",
      category: "Saldo inicial",
      title: "Recarga inicial",
      target: "MonApp",
      reference: "INIT-0001",
      note: "Saldo disponible",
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

function generateRef(prefix = "MON") {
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
      errEl.textContent = `Tu clave actual es: ${state.user.pin}`;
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
    showToast(`Hola ${state.user.name.split(" ")[0]}, bienvenido a MonApp`);
  } else {
    document.getElementById("pinError").textContent = "Clave incorrecta. Intenta de nuevo.";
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

  if (viewName === "receive") drawQR();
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

  homeStrip.innerHTML = html || `<span class="muted-small">No tienes favoritos aún</span>`;
  sendStrip.innerHTML = html || `<span class="muted-small">Guarda contactos al enviar plata</span>`;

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
        <span class="tx-balance-after">Disponible: ${formatCOP(tx.balanceAfter)}</span>
      </div>
    </div>
  `;
}

function renderHomeRecentTx() {
  const container = document.getElementById("homeRecentTxList");
  const recent = state.transactions.slice(0, 4);
  if (!recent.length) {
    container.innerHTML = `<div class="empty-state">Aún no tienes movimientos.</div>`;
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
    container.innerHTML = `<div class="empty-state">No hay movimientos con esos filtros.</div>`;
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
    id: `TX-${Date.now().toString().slice(-6)}`,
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
    `${type === "ingreso" ? "Te llegó plata" : "Movimiento realizado"}: ${formatCOP(numericAmount)}`,
    `${category} • ${title}`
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

function ensureToastAndModalContainers() {
  if (!document.getElementById("toastContainer")) {
    const div = document.createElement("div");
    div.id = "toastContainer";
    div.className = "toast-container";
    document.body.appendChild(div);
  }
  if (!document.getElementById("modalOverlay")) {
    const overlay = document.createElement("div");
    overlay.id = "modalOverlay";
    overlay.className = "modal-overlay hidden";
    overlay.innerHTML = `<div id="modalContent" class="modal-content"></div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => {
      if (e.target.id === "modalOverlay") closeModal();
    });
  }
}

function showToast(message) {
  ensureToastAndModalContainers();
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
  ensureToastAndModalContainers();
  const overlay = document.getElementById("modalOverlay");
  const content = document.getElementById("modalContent");
  content.innerHTML = html;
  overlay.classList.remove("hidden");
}

function closeModal() {
  const overlay = document.getElementById("modalOverlay");
  if (overlay) overlay.classList.add("hidden");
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
    <span class="badge-sim">CONFIRMA TU OPERACIÓN</span>
    <h3 style="margin-bottom:8px;">${title}</h3>
    <p class="muted-small">Revisa los datos antes de continuar.</p>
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
      <span class="badge-sim">MONAPP</span>
      <h3>${isNew ? "¡Listo, salió todo bien!" : "Detalle del movimiento"}</h3>
      <h2 style="color:var(--brand-magenta); margin:8px 0;">${tx.type === "ingreso" ? "+" : "-"}${formatCOP(tx.amount)}</h2>
    </div>

    <div class="receipt-box">
      <div class="receipt-row"><span class="muted-small">Tipo</span><strong>${tx.category}</strong></div>
      <div class="receipt-row"><span class="muted-small">Para / De</span><strong>${tx.title}</strong></div>
      <div class="receipt-row"><span class="muted-small">Cuenta / Ref</span><strong>${tx.target}</strong></div>
      <div class="receipt-row"><span class="muted-small">N.° de movimiento</span><strong>${tx.id}</strong></div>
      <div class="receipt-row"><span class="muted-small">Referencia</span><strong>${tx.reference}</strong></div>
      <div class="receipt-row"><span class="muted-small">Fecha y hora</span><strong>${dt.date} • ${dt.time}</strong></div>
      <div class="receipt-row"><span class="muted-small">Estado</span><strong style="color:var(--success);">APROBADO</strong></div>
      <div class="receipt-row"><span class="muted-small">Disponible</span><strong>${formatCOP(tx.balanceAfter)}</strong></div>
      ${tx.note ? `<div class="receipt-row"><span class="muted-small">Mensaje</span><strong>${tx.note}</strong></div>` : ""}
    </div>

    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
      <button type="button" id="btnDownloadReceiptImg" class="btn-secondary">Descargar PNG</button>
      <button type="button" id="btnRepeatTx" class="btn-secondary">Repetir</button>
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
  ctx.fillText("TU BILLETERA DIGITAL • A TU RITMO", 36, 102);

  const dt = formatDateTime(tx.timestamp);
  const lines = [
    ["Estado:", "APROBADO"],
    ["Movimiento:", tx.category],
    ["Para / De:", tx.title],
    ["Cuenta / Ref:", tx.target],
    ["Valor:", `${tx.type === "ingreso" ? "+" : "-"}${formatCOP(tx.amount)}`],
    ["N.° movimiento:", tx.id],
    ["Referencia:", tx.reference],
    ["Fecha y hora:", `${dt.date} ${dt.time}`],
    ["Disponible:", formatCOP(tx.balanceAfter)]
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
  ctx.fillText("COMPROBANTE GENERADO EN MONAPP.", 36, 770);

  const link = document.createElement("a");
  link.download = `Comprobante_MonApp_${tx.id}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  showToast("Comprobante descargado");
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

/* ==================== CÓDIGO QR ==================== */
function drawQR() {
  const canvas = document.getElementById("receiveQrCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const cells = 21;
  const cellSize = Math.floor(size / cells);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const seedStr = `${state.user.name}-${state.user.phone}-MONAPP`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash +
