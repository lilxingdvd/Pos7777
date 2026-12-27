"use strict";

// ==================================================
// CAT TOWN POS - FRONTEND
// ==================================================

const CONFIG = window.POS_CONFIG;

const state = {
  token: "",
  products: [],
  cart: [],
  customers: [],
  calculator: "0",
  cashDenominations: [
    1000, 500, 100, 50, 20, 10, 5, 2, 1
  ]
};


// ==================================================
// HELPERS
// ==================================================

const $ = id => document.getElementById(id);

const money = value => {
  return new Intl.NumberFormat(
    CONFIG.LOCALE,
    {
      style: "currency",
      currency: CONFIG.CURRENCY
    }
  ).format(Number(value || 0));
};

const number = value => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const escapeHTML = value => {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]
  );
};

function notify(message) {

  const toast = $("toast");

  toast.textContent = message;

  toast.classList.add("show");

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);

}


// ==================================================
// API CONNECTION - JSONP
// ==================================================

function api(action, data = {}) {

  return new Promise((resolve, reject) => {

    if (
      !CONFIG.API_URL ||
      CONFIG.API_URL.includes("ใส่_URL")
    ) {
      reject(new Error("กรุณาตั้งค่า API_URL ใน config.js"));
      return;
    }

    const callbackName =
      "catPosCallback_" +
      Date.now() +
      "_" +
      Math.random().toString(36).slice(2);

    const script = document.createElement("script");

    const payload = btoa(
      encodeURIComponent(
        JSON.stringify(data)
      ).replace(
        /%([0-9A-F]{2})/g,
        (_, p1) =>
          String.fromCharCode(parseInt(p1, 16))
      )
    )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

    const url = new URL(CONFIG.API_URL);

    url.searchParams.set("action", action);
    url.searchParams.set("data", payload);
    url.searchParams.set("callback", callbackName);

    if (state.token) {
      url.searchParams.set("token", state.token);
    }

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("หมดเวลารอการตอบกลับจากเซิร์ฟเวอร์"));
    }, 20000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = result => {

      cleanup();

      if (!result || result.ok !== true) {
        reject(
          new Error(result?.error || "API Error")
        );
        return;
      }

      resolve(result.data);

    };

    script.onerror = () => {
      cleanup();
      reject(new Error("เชื่อมต่อ Google Apps Script ไม่สำเร็จ"));
    };

    script.src = url.toString();

    document.body.appendChild(script);

  });

}


// ==================================================
// LOGIN
// ==================================================

async function login() {

  const pin = $("pinInput").value.trim();

  if (!pin) {
    $("loginError").textContent = "กรุณากรอก PIN";
    return;
  }

  $("loginButton").disabled = true;
  $("loginError").textContent = "";

  try {

    const result = await api("login", { pin });

    state.token = result.token;

    $("loginScreen").classList.add("hidden");
    $("app").classList.remove("hidden");

    $("connectionStatus").textContent = "● เชื่อมต่อแล้ว";

    notify("เข้าสู่ระบบสำเร็จ");

    await loadAll();

  } catch (error) {

    $("loginError").textContent = error.message;

  } finally {

    $("loginButton").disabled = false;

  }

}


function logout() {

  state.token = "";
  state.cart = [];

  $("app").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");

  $("pinInput").value = "";

  notify("ออกจากระบบแล้ว");

}


// ==================================================
// INITIAL DATA
// ==================================================

async function loadAll() {

  try {

    const data = await api("getData");

    state.products = data.products || [];
    state.customers = data.customers || [];

    renderProducts();
    renderProductTable();
    renderDashboard(data.dashboard);

  } catch (error) {

    notify(error.message);

  }

}


// ==================================================
// PRODUCT DISPLAY
// ==================================================

function renderProducts() {

  const keyword = (
    $("productSearch").value || ""
  ).toLowerCase().trim();

  const products = state.products.filter(p => {

    if (p.active === false) return false;

    const searchable = [
      p.name,
      p.sku,
      p.barcode
    ].join(" ").toLowerCase();

    return searchable.includes(keyword);

  });

  $("productCount").textContent =
    products.length + " รายการ";

  if (!products.length) {

    $("productGrid").innerHTML =
      '<div class="empty-state">ไม่พบสินค้า</div>';

    return;

  }

  $("productGrid").innerHTML = products.map(p => {

    const stock = number(p.stock);

    return `
      <button
        class="product-card"
        data-product-id="${escapeHTML(p.id)}"
        ${stock <= 0 ? "disabled" : ""}
      >
        <span class="product-name">
          ${escapeHTML(p.name)}
        </span>

        <span class="product-stock">
          คงเหลือ ${stock} ${escapeHTML(p.unit || "ชิ้น")}
        </span>

        <span class="product-price">
          ${money(p.price)}
        </span>
      </button>
    `;

  }).join("");

}


function addToCart(productId) {

  const product = state.products.find(
    p => String(p.id) === String(productId)
  );

  if (!product) return;

  const existing = state.cart.find(
    x => String(x.productId) === String(productId)
  );

  const currentQty = existing ? existing.qty : 0;

  if (currentQty + 1 > number(product.stock)) {
    notify("สินค้าไม่เพียงพอ");
    return;
  }

  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      productId: product.id,
      name: product.name,
      price: number(product.price),
      qty: 1
    });
  }

  renderCart();

}


function renderCart() {

  const container = $("cartItems");

  if (!state.cart.length) {

    container.innerHTML =
      '<div class="empty-state">ยังไม่มีสินค้า</div>';

  } else {

    container.innerHTML = state.cart.map(item => {

      return `
        <div class="cart-row">

          <div>
            <div class="cart-name">
              ${escapeHTML(item.name)}
            </div>

            <div class="cart-detail">
              ${money(item.price)} × ${item.qty}
              = ${money(item.price * item.qty)}
            </div>
          </div>

          <div class="cart-actions">

            <button
              class="qty-btn"
              data-cart-action="minus"
              data-product-id="${escapeHTML(item.productId)}"
            >−</button>

            <strong>${item.qty}</strong>

            <button
              class="qty-btn"
              data-cart-action="plus"
              data-product-id="${escapeHTML(item.productId)}"
            >+</button>

            <button
              class="remove-btn"
              data-cart-action="remove"
              data-product-id="${escapeHTML(item.productId)}"
            >✕</button>

          </div>

        </div>
      `;

    }).join("");

  }

  updateTotal();

}


function changeCart(productId, action) {

  const item = state.cart.find(
    x => String(x.productId) === String(productId)
  );

  if (!item) return;

  const product = state.products.find(
    p => String(p.id) === String(productId)
  );

  if (action === "plus") {

    if (item.qty + 1 > number(product.stock)) {
      notify("สินค้าไม่เพียงพอ");
      return;
    }

    item.qty++;

  }

  if (action === "minus") {

    item.qty--;

    if (item.qty <= 0) {
      state.cart = state.cart.filter(
        x => x !== item
      );
    }

  }

  if (action === "remove") {

    state.cart = state.cart.filter(
      x => x !== item
    );

  }

  renderCart();

}


function updateTotal() {

  const subtotal = state.cart.reduce(
    (sum, item) =>
      sum + item.price * item.qty,
    0
  );

  const discount = Math.max(
    0,
    number($("billDiscount").value)
  );

  const total = Math.max(
    0,
    subtotal - discount
  );

  $("subtotal").textContent = money(subtotal);
  $("grandTotal").textContent = money(total);

  return {
    subtotal,
    discount,
    total
  };

}


// ==================================================
// PAYMENT
// ==================================================

function updatePaymentUI() {

  const type = $("paymentType").value;

  $("cashReceivedGroup").classList.toggle(
    "hidden",
    type !== "cash"
  );

  $("customerGroup").classList.toggle(
    "hidden",
    type !== "credit"
  );

}


async function checkout() {

  if (!state.cart.length) {
    notify("กรุณาเลือกสินค้า");
    return;
  }

  const total = updateTotal().total;

  const paymentType = $("paymentType").value;

  const data = {

    items: state.cart.map(item => ({
      productId: item.productId,
      qty: item.qty,
      price: item.price
    })),

    discount: number($("billDiscount").value),

    paymentType: paymentType,

    receivedAmount:
      paymentType === "cash"
        ? number($("cashReceived").value)
        : 0,

    customerId:
      paymentType === "credit"
        ? $("customerId").value.trim()
        : ""

  };

  if (
    paymentType === "cash" &&
    data.receivedAmount < total
  ) {
    notify("เงินที่รับไม่ครบ");
    return;
  }

  if (
    paymentType === "credit" &&
    !data.customerId
  ) {
    notify("กรุณาระบุ Customer ID");
    return;
  }

  const button = $("checkoutButton");

  button.disabled = true;
  button.textContent = "กำลังบันทึก...";

  try {

    const result = await api("sell", data);

    const change =
      paymentType === "cash"
        ? data.receivedAmount - result.total
        : 0;

    alert(
      "บันทึกการขายสำเร็จ\n" +
      "เลขที่บิล: " + result.receiptNo + "\n" +
      "ยอดสุทธิ: " + money(result.total) + "\n" +
      "เงินทอน: " + money(change)
    );

    state.cart = [];

    $("billDiscount").value = 0;
    $("cashReceived").value = "";
    $("customerId").value = "";

    renderCart();

    await loadAll();

  } catch (error) {

    notify(error.message);

  } finally {

    button.disabled = false;
    button.textContent = "✓ ยืนยันการขาย";

  }

}


// ==================================================
// PRODUCT MANAGEMENT
// ==================================================

function renderProductTable() {

  const keyword = (
    $("manageProductSearch").value || ""
  ).toLowerCase();

  const list = state.products.filter(p => {

    return [
      p.name,
      p.sku,
      p.barcode
    ].join(" ").toLowerCase().includes(keyword);

  });

  $("productTable").innerHTML = list.map(p => {

    const low =
      number(p.stock) <= number(p.minStock);

    return `
      <tr>
        <td>${escapeHTML(p.sku)}</td>
        <td>${escapeHTML(p.name)}</td>
        <td>${money(p.cost)}</td>
        <td>${money(p.price)}</td>
        <td class="${low ? "low-stock" : ""}">
          ${number(p.stock)}
        </td>
        <td>
          ${low ? "สินค้าใกล้หมด" : "ปกติ"}
        </td>
      </tr>
    `;

  }).join("");

}


async function saveProduct(event) {

  event.preventDefault();

  const data = {

    name: $("newProductName").value.trim(),

    sku: $("newProductSku").value.trim(),

    barcode: $("newProductBarcode").value.trim(),

    unit: $("newProductUnit").value.trim(),

    cost: number($("newProductCost").value),

    price: number($("newProductPrice").value),

    stock: number($("newProductStock").value),

    minStock: number($("newProductMinStock").value)

  };

  try {

    await api("saveProduct", data);

    $("productForm").reset();

    $("newProductUnit").value = "ชิ้น";

    $("productModal").classList.add("hidden");

    notify("เพิ่มสินค้าเรียบร้อย");

    await loadAll();

  } catch (error) {

    notify(error.message);

  }

}


// ==================================================
// DASHBOARD
// ==================================================

function renderDashboard(data) {

  if (!data) return;

  $("dashSales").textContent =
    money(data.salesToday);

  $("dashCost").textContent =
    money(data.costToday);

  $("dashGross").textContent =
    money(data.grossProfit);

  $("dashExpense").textContent =
    money(data.expensesToday);

  $("dashNet").textContent =
    money(data.netProfit);

  $("dashCount").textContent =
    number(data.saleCount) + " บิล";

  $("dashboardMessage").textContent =
    "ยอดขายวันนี้ " + money(data.salesToday) +
    " จาก " + number(data.saleCount) + " บิล";

}


async function refreshDashboard() {

  try {

    const data = await api("getDashboard");

    renderDashboard(data);

    notify("อัปเดต Dashboard แล้ว");

  } catch (error) {

    notify(error.message);

  }

}


// ==================================================
// CASH COUNTER
// ==================================================

function renderCashCounter() {

  $("cashCounter").innerHTML =
    state.cashDenominations.map(value => {

      return `
        <div class="cash-row">

          <span>
            ${value >= 20 ? "ธนบัตร" : "เหรียญ"}
            ${value.toLocaleString("th-TH")} บาท
          </span>

          <input
            type="number"
            min="0"
            step="1"
            value="0"
            data-denomination="${value}"
            class="cash-quantity"
          >

          <strong data-cash-total="${value}">
            ฿0
          </strong>

        </div>
      `;

    }).join("");

  calculateCash();

}


function calculateCash() {

  let total = 0;

  document.querySelectorAll(
    ".cash-quantity"
  ).forEach(input => {

    const denomination =
      number(input.dataset.denomination);

    const qty = Math.max(
      0,
      Math.floor(number(input.value))
    );

    const amount = denomination * qty;

    total += amount;

    const output = document.querySelector(
      `[data-cash-total="${denomination}"]`
    );

    if (output) {
      output.textContent = money(amount);
    }

  });

  $("cashTotal").textContent = money(total);

}


// ==================================================
// CALCULATOR
// ==================================================

function calculatorPress(key) {

  const display = $("calculatorDisplay");

  if (key === "clear") {

    state.calculator = "0";

  } else if (key === "=") {

    try {

      const result = safeCalculate(
        state.calculator
      );

      state.calculator = String(result);

    } catch (error) {

      state.calculator = "Error";

    }

  } else {

    if (state.calculator === "Error") {
      state.calculator = "0";
    }

    if (state.calculator === "0") {
      state.calculator = key;
    } else {
      state.calculator += key;
    }

  }

  display.value = state.calculator;

}


// เครื่องคิดเลขแบบ parser ไม่ใช้ eval หรือ Function
function safeCalculate(expression) {

  const tokens = expression.match(
    /(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/]/g
  );

  if (!tokens || tokens.join("") !== expression) {
    throw new Error("Invalid expression");
  }

  let position = 0;

  function primary() {

    const token = tokens[position++];

    if (token === "(") {

      const value = addSub();

      if (tokens[position++] !== ")") {
        throw new Error("Missing )");
      }

      return value;

    }

    if (token === "-") {
      return -primary();
    }

    if (token === "+") {
      return primary();
    }

    const value = Number(token);

    if (!Number.isFinite(value)) {
      throw new Error("Invalid number");
    }

    return value;

  }

  function mulDiv() {

    let value = primary();

    while (
      tokens[position] === "*" ||
      tokens[position] === "/"
    ) {

      const op = tokens[position++];

      const right = primary();

      if (op === "/" && right === 0) {
        throw new Error("Divide by zero");
      }

      value = op === "*"
        ? value * right
        : value / right;

    }

    return value;

  }

  function addSub() {

    let value = mulDiv();

    while (
      tokens[position] === "+" ||
      tokens[position] === "-"
    ) {

      const op = tokens[position++];

      const right = mulDiv();

      value = op === "+"
        ? value + right
        : value - right;

    }

    return value;

  }

  const result = addSub();

  if (position !== tokens.length) {
    throw new Error("Invalid expression");
  }

  if (!Number.isFinite(result)) {
    throw new Error("Invalid result");
  }

  return Math.round(result * 1000000) / 1000000;

}


// ==================================================
// EXPENSE
// ==================================================

async function saveExpense(event) {

  event.preventDefault();

  const data = {

    title: $("expenseTitle").value.trim(),

    category: $("expenseCategory").value,

    amount: number($("expenseAmount").value),

    method: $("expenseMethod").value,

    note: $("expenseNote").value.trim()

  };

  try {

    await api("saveExpense", data);

    $("expenseForm").reset();

    notify("บันทึกรายจ่ายสำเร็จ");

    await refreshDashboard();

  } catch (error) {

    notify(error.message);

  }

}


// ==================================================
// NAVIGATION
// ==================================================

function openPage(page) {

  document.querySelectorAll(".page").forEach(el => {
    el.classList.remove("active");
  });

  document.querySelectorAll(".nav-btn").forEach(el => {
    el.classList.remove("active");
  });

  $("page-" + page).classList.add("active");

  document.querySelector(
    `[data-page="${page}"]`
  ).classList.add("active");

  if (page === "dashboard") {
    refreshDashboard();
  }

  if (page === "products") {
    renderProductTable();
  }

}


// ==================================================
// EVENT LISTENERS
// ==================================================

function bindEvents() {

  $("loginButton").addEventListener(
    "click",
    login
  );

  $("pinInput").addEventListener(
    "keydown",
    e => {
      if (e.key === "Enter") login();
    }
  );

  $("logoutButton").addEventListener(
    "click",
    logout
  );

  document.querySelectorAll(".nav-btn").forEach(btn => {

    btn.addEventListener("click", () => {
      openPage(btn.dataset.page);
    });

  });

  $("productSearch").addEventListener(
    "input",
    renderProducts
  );

  $("manageProductSearch").addEventListener(
    "input",
    renderProductTable
  );

  $("productGrid").addEventListener(
    "click",
    event => {

      const btn = event.target.closest(
        "[data-product-id]"
      );

      if (btn) {
        addToCart(btn.dataset.productId);
      }

    }
  );

  $("cartItems").addEventListener(
    "click",
    event => {

      const btn = event.target.closest(
        "[data-cart-action]"
      );

      if (!btn) return;

      changeCart(
        btn.dataset.productId,
        btn.dataset.cartAction
      );

    }
  );

  $("clearCartButton").addEventListener(
    "click",
    () => {
      state.cart = [];
      renderCart();
    }
  );

  $("billDiscount").addEventListener(
    "input",
    updateTotal
  );

  $("paymentType").addEventListener(
    "change",
    updatePaymentUI
  );

  $("checkoutButton").addEventListener(
    "click",
    checkout
  );

  $("addProductButton").addEventListener(
    "click",
    () => {
      $("productModal").classList.remove("hidden");
    }
  );

  $("closeProductModal").addEventListener(
    "click",
    () => {
      $("productModal").classList.add("hidden");
    }
  );

  $("productForm").addEventListener(
    "submit",
    saveProduct
  );

  $("refreshDashboard").addEventListener(
    "click",
    refreshDashboard
  );

  $("cashCounter").addEventListener(
    "input",
    calculateCash
  );

  $("resetCashButton").addEventListener(
    "click",
    () => {

      document.querySelectorAll(
        ".cash-quantity"
      ).forEach(input => {
        input.value = 0;
      });

      calculateCash();

    }
  );

  $("calculatorKeys").addEventListener(
    "click",
    event => {

      const button = event.target.closest("[data-key]");

      if (button) {
        calculatorPress(button.dataset.key);
      }

    }
  );

  $("expenseForm").addEventListener(
    "submit",
    saveExpense
  );

  // USB Barcode Scanner:
  // เครื่องสแกนส่วนใหญ่ส่งตัวเลขและ Enter
  $("productSearch").addEventListener(
    "keydown",
    event => {

      if (event.key !== "Enter") return;

      const barcode = event.target.value.trim();

      const product = state.products.find(
        p => String(p.barcode) === barcode
      );

      if (product) {

        addToCart(product.id);

        event.target.value = "";

        renderProducts();

      } else {

        notify("ไม่พบบาร์โค้ดนี้");

      }

    }
  );

}


// ==================================================
// START
// ==================================================

document.addEventListener("DOMContentLoaded", () => {

  bindEvents();

  renderCashCounter();

  renderCart();

  updatePaymentUI();

});
