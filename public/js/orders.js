function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const STATUS_RU = { new: "Новый", processing: "В обработке", shipped: "Отправлен", done: "Выполнен" };

async function load() {
  const root = document.getElementById("ordersRoot");
  try { await API.me(); } catch {
    root.innerHTML = `<div class="empty">Войди, чтобы увидеть заказы. <a href="/auth.html" style="color:var(--accent)">Войти</a></div>`;
    return;
  }

  try {
    const orders = await API.request("/api/orders");
    if (!orders.length) {
      root.innerHTML = `<div class="empty">У тебя пока нет заказов. <a href="/gallery.html" style="color:var(--accent)">Перейти в каталог →</a></div>`;
      return;
    }
    root.innerHTML = `<div class="orders-list">${orders.map(orderCard).join("")}</div>`;
  } catch (e) {
    root.innerHTML = `<div class="empty">Не удалось загрузить заказы</div>`;
  }
}

function orderCard(o) {
  const date = new Date(o.createdAt).toLocaleString("ru-RU");
  const items = o.items.map(i => `
    <div class="order-item">
      ${i.imageUrl ? `<img src="${esc(i.imageUrl)}" alt="">` : `<div style="width:50px;height:50px;background:var(--bg-3);border-radius:8px;"></div>`}
      <div>
        <div class="name">${esc(i.name)}</div>
        <div class="qp">${i.qty} × ${formatPriceCents(i.priceCents)}</div>
      </div>
    </div>
  `).join("");
  return `
    <article class="card order-card">
      <div class="head">
        <div>
          <div style="font-weight:800; font-size:16px;">Заказ #${esc(String(o.id).slice(0, 8))}</div>
          <div class="meta">${date} · ${esc(o.customer.address)}</div>
        </div>
        <div style="display:flex; gap:10px; align-items:center;">
          <span class="order-status">${esc(STATUS_RU[o.status] || o.status)}</span>
          <b style="font-size:18px;">${formatPriceCents(o.totalCents)}</b>
        </div>
      </div>
      <div class="order-items">${items}</div>
    </article>
  `;
}

document.addEventListener("DOMContentLoaded", load);
