let allProducts = [];
let activeCategory = "all";
let searchQuery = "";

function renderCatalog() {
  const grid = document.getElementById("catalogGrid");
  if (!grid) return;
  const q = searchQuery.trim().toLowerCase();
  const filtered = allProducts.filter(p =>
    (activeCategory === "all" || p.category === activeCategory) &&
    (q === "" || p.name.toLowerCase().includes(q))
  );
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty">Ничего не найдено</div>`;
    return;
  }
  grid.innerHTML = filtered.map(productCard).join("");
  bindAddButtons(grid, filtered);
}

function renderFilters() {
  const cats = Array.from(new Set(allProducts.map(p => p.category || "Skate")));
  const pillsRoot = document.getElementById("filterPills");
  pillsRoot.innerHTML =
    `<button class="filter-pill ${activeCategory === "all" ? "active" : ""}" data-cat="all" type="button">Все</button>` +
    cats.map(c => `<button class="filter-pill ${activeCategory === c ? "active" : ""}" data-cat="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>`).join("");
  pillsRoot.querySelectorAll(".filter-pill").forEach(b => {
    b.addEventListener("click", () => {
      activeCategory = b.getAttribute("data-cat");
      renderFilters();
      renderCatalog();
    });
  });
}

async function loadCatalog() {
  try {
    allProducts = await API.request("/api/products", { auth: false });
    renderFilters();
    renderCatalog();
  } catch (e) {
    document.getElementById("catalogGrid").innerHTML = `<div class="empty">Не удалось загрузить каталог</div>`;
  }
}

async function loadDesignsIfLoggedIn() {
  try { await API.me(); } catch { return; }
  const section = document.getElementById("designsSection");
  const grid = document.getElementById("designsGrid");
  if (!section || !grid) return;
  const designs = await API.request("/api/designs");
  section.style.display = "";
  if (!designs.length) {
    grid.innerHTML = `<div class="empty">Пока нет дизайнов. Создай в <a href="/constructor.html" style="color:var(--accent)">конструкторе</a>.</div>`;
    return;
  }
  grid.innerHTML = designs.map(d => `
    <article class="card design-card hover">
      <img src="${escapeHtml(d.productImageUrl)}" alt="${escapeHtml(d.title)}">
      <h3>${escapeHtml(d.title)}</h3>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <span class="badge">${escapeHtml(d.productName)}</span>
        <span class="badge" style="background:${escapeHtml(d.color)}; color:#000; border:0;">color</span>
        <span class="badge">${escapeHtml(d.sticker)}</span>
      </div>
      <div class="muted" style="font-size:12px; margin-top:8px;">${new Date(d.createdAt).toLocaleString("ru-RU")}</div>
    </article>
  `).join("");
}

function myProductCard(p) {
  const img = p.imageUrl
    ? `<img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}">`
    : `🛹`;
  return `
    <article class="card myprod-card hover">
      <div class="img-wrap">${img}</div>
      <div class="body">
        <h3>${escapeHtml(p.name)}</h3>
        <div class="desc">${escapeHtml(p.description || p.kind || "")}</div>
        <div class="meta">
          <span class="price">${formatPriceCents(p.priceCents)}</span>
          <button class="btn btn-primary btn-sm" data-add-my="${escapeHtml(p.id)}" type="button">В корзину</button>
        </div>
      </div>
    </article>
  `;
}

async function loadMyProductsIfLoggedIn() {
  try { await API.me(); } catch { return; }
  const section = document.getElementById("myProductsSection");
  const grid = document.getElementById("myProductsGrid");
  if (!section || !grid) return;
  const items = await API.request("/api/my-products");
  if (!items.length) return;
  section.style.display = "";
  grid.innerHTML = items.map(p => myProductCard(p)).join("");
  grid.querySelectorAll("[data-add-my]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-add-my");
      const p = items.find(x => String(x.id) === String(id));
      if (!p) return;
      Cart.add({ id: p.id, source: "my", name: p.name, imageUrl: p.imageUrl, priceCents: p.priceCents });
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadCatalog();
  loadDesignsIfLoggedIn().catch(console.error);
  loadMyProductsIfLoggedIn().catch(console.error);
  const input = document.getElementById("searchInput");
  if (input) input.addEventListener("input", (e) => { searchQuery = e.target.value; renderCatalog(); });
});
