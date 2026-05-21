function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function productCard(p) {
  return `
    <article class="card product-card hover" data-id="${escapeHtml(p.id)}">
      <div class="img-wrap">
        <span class="cat">${escapeHtml(p.category || "Skate")}</span>
        <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}">
      </div>
      <div class="body">
        <h3>${escapeHtml(p.name)}</h3>
        <div class="desc">${escapeHtml(p.description || "")}</div>
        <div class="meta">
          <span class="price">${formatPriceCents(p.priceCents)}</span>
          <div class="actions">
            <a class="btn btn-ghost btn-sm" href="/constructor.html?product=${encodeURIComponent(p.id)}">3D</a>
            <button class="btn btn-primary btn-sm" data-add="${escapeHtml(p.id)}" type="button">В корзину</button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function bindAddButtons(root, products) {
  const map = new Map(products.map(p => [String(p.id), p]));
  root.querySelectorAll("[data-add]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-add");
      const p = map.get(String(id));
      if (!p) return;
      Cart.add({
        id: p.id, source: "catalog", name: p.name,
        imageUrl: p.imageUrl, priceCents: p.priceCents
      });
    });
  });
}

async function loadHomeProducts() {
  const grid = document.getElementById("productsGrid");
  if (!grid) return;
  try {
    const products = await API.request("/api/products", { auth: false });
    const top = products.slice(0, 6);
    grid.innerHTML = top.map(productCard).join("");
    bindAddButtons(grid, top);
  } catch (e) {
    grid.innerHTML = `<div class="card">Не удалось загрузить товары.</div>`;
  }
}

document.addEventListener("DOMContentLoaded", loadHomeProducts);

