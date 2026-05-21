function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function render() {
  const items = Cart.items();
  const root = document.getElementById("cartItems");
  const totalEl = document.getElementById("cartTotal");
  if (!root) return;

  if (!items.length) {
    root.innerHTML = `<div class="empty">Корзина пуста. <a href="/gallery.html" style="color:var(--accent)">Перейти в каталог →</a></div>`;
    totalEl.textContent = formatPriceCents(0);
    return;
  }

  root.innerHTML = items.map(i => {
    const key = i.source + ":" + i.id;
    const img = i.imageUrl ? `<img src="${esc(i.imageUrl)}" alt="${esc(i.name)}">` : `<div style="width:100px;height:80px;background:var(--bg-3);border-radius:10px;"></div>`;
    return `
      <div class="card cart-item" data-key="${esc(key)}">
        ${img}
        <div class="info">
          <h4>${esc(i.name)}</h4>
          <div class="ip">${formatPriceCents(i.priceCents)} × ${i.qty} = <b>${formatPriceCents(i.priceCents * i.qty)}</b></div>
          <div class="ip" style="font-size:11px; text-transform:uppercase; letter-spacing:.4px; margin-top:4px;">${i.source === "my" ? "Своя деталь" : "Каталог"}</div>
        </div>
        <div class="ctrls">
          <div class="qty">
            <button data-act="minus" type="button">−</button>
            <span>${i.qty}</span>
            <button data-act="plus" type="button">+</button>
          </div>
          <button class="cart-remove" data-act="rm" type="button">Удалить</button>
        </div>
      </div>
    `;
  }).join("");

  root.querySelectorAll(".cart-item").forEach(el => {
    const key = el.getAttribute("data-key");
    el.querySelector('[data-act="plus"]').addEventListener("click", () => {
      const item = Cart.items().find(i => (i.source + ":" + i.id) === key);
      if (item) Cart.setQty(key, item.qty + 1);
      render();
    });
    el.querySelector('[data-act="minus"]').addEventListener("click", () => {
      const item = Cart.items().find(i => (i.source + ":" + i.id) === key);
      if (item) Cart.setQty(key, item.qty - 1);
      render();
    });
    el.querySelector('[data-act="rm"]').addEventListener("click", () => {
      Cart.remove(key);
      render();
    });
  });

  totalEl.textContent = formatPriceCents(Cart.totalCents());
}

async function checkAuth() {
  try { await API.me(); document.getElementById("authReq").style.display = "none"; return true; }
  catch { document.getElementById("authReq").style.display = ""; return false; }
}

document.addEventListener("DOMContentLoaded", () => {
  render();
  checkAuth();

  document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const okBox = document.getElementById("okBox");
    const errBox = document.getElementById("errBox");
    okBox.style.display = "none"; errBox.style.display = "none";

    const items = Cart.items();
    if (!items.length) { errBox.textContent = "Корзина пуста"; errBox.style.display = ""; return; }
    if (!(await checkAuth())) return;

    const body = {
      items: items.map(i => ({ id: i.id, source: i.source, qty: i.qty })),
      customer: {
        name: document.getElementById("cName").value.trim(),
        phone: document.getElementById("cPhone").value.trim(),
        address: document.getElementById("cAddress").value.trim(),
        comment: document.getElementById("cComment").value.trim()
      }
    };
    try {
      const res = await API.request("/api/orders", { method: "POST", body });
      Cart.clear();
      okBox.textContent = `Заказ #${String(res.id).slice(0, 8)} оформлен на ${formatPriceCents(res.totalCents)}. Спасибо!`;
      okBox.style.display = "";
      setTimeout(() => { window.location.href = "/orders.html"; }, 1200);
    } catch (err) {
      errBox.textContent = err.message || "Ошибка оформления";
      errBox.style.display = "";
    }
  });
});
