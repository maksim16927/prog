function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function loadMine() {
  const grid = document.getElementById("myGrid");
  try {
    const list = await API.request("/api/my-products");
    if (!list.length) {
      grid.innerHTML = `<div class="empty">Пока ничего не добавлено</div>`;
      return;
    }
    grid.innerHTML = list.map(card).join("");
    bind(grid, list);
  } catch {
    grid.innerHTML = `<div class="empty">Не удалось загрузить</div>`;
  }
}

function card(p) {
  const img = p.imageUrl
    ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}">`
    : `🛹`;
  return `
    <article class="card myprod-card hover" data-id="${esc(p.id)}">
      <div class="img-wrap">${img}</div>
      <div class="body">
        <h3>${esc(p.name)}</h3>
        <div class="desc">${esc(p.description || p.kind || "")}</div>
        <div class="meta">
          <span class="price">${formatPriceCents(p.priceCents)}</span>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-primary btn-sm" data-act="add" type="button">В корзину</button>
            <button class="btn btn-danger btn-sm" data-act="del" type="button">×</button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function bind(root, list) {
  const map = new Map(list.map(p => [String(p.id), p]));
  root.querySelectorAll(".myprod-card").forEach(el => {
    const id = el.getAttribute("data-id");
    const p = map.get(String(id));
    el.querySelector('[data-act="add"]').addEventListener("click", () => {
      Cart.add({ id: p.id, source: "my", name: p.name, imageUrl: p.imageUrl, priceCents: p.priceCents });
    });
    el.querySelector('[data-act="del"]').addEventListener("click", async () => {
      if (!confirm("Удалить деталь «" + p.name + "»?")) return;
      try {
        await API.request("/api/my-products/" + encodeURIComponent(id), { method: "DELETE" });
        loadMine();
      } catch (e) { Toast.show(e.message || "Ошибка", "error"); }
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  try { await API.me(); }
  catch {
    document.getElementById("authReq").style.display = "";
    return;
  }
  document.getElementById("builder").style.display = "";
  loadMine();

  document.getElementById("addForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const okBox = document.getElementById("okBox");
    const errBox = document.getElementById("errBox");
    okBox.style.display = "none"; errBox.style.display = "none";
    const body = {
      name: document.getElementById("pName").value.trim(),
      kind: document.getElementById("pKind").value,
      priceCents: Math.round(Number(document.getElementById("pPrice").value) || 0),
      imageUrl: document.getElementById("pImg").value.trim(),
      description: document.getElementById("pDesc").value.trim()
    };
    try {
      await API.request("/api/my-products", { method: "POST", body });
      okBox.textContent = "Сохранено ✓"; okBox.style.display = "";
      document.getElementById("addForm").reset();
      loadMine();
    } catch (err) {
      errBox.textContent = err.message || "Ошибка"; errBox.style.display = "";
    }
  });
});
