document.addEventListener("DOMContentLoaded", async () => {
  const frame = document.getElementById("viewerFrame");
  const modelPills = document.getElementById("modelPills");
  const colorDots = document.getElementById("colorDots");
  const stickerPills = document.getElementById("stickerPills");
  const btnSave = document.getElementById("btnSave");
  const saveHint = document.getElementById("saveHint");
  const btnReset = document.getElementById("btnReset");
  const btnSpin = document.getElementById("btnSpin");

  const state = {
    productId: null,
    modelKey: "skate1",
    color: "#af4c4c",
    sticker: "none",
    spin: false,
  };

  function send(msg) {
    frame?.contentWindow?.postMessage(msg, "*");
  }

  const summary = document.getElementById("summary");
  function updateSummary() {
    if (!summary) return;
    summary.textContent = `Дека: ${state.modelKey} · Цвет: ${state.color} · Стикер: ${state.sticker}`;
  }

  function setActive(container, selector, el) {
    container.querySelectorAll(selector).forEach(x => x.classList.remove("active"));
    el.classList.add("active");
  }

  
  const url = new URL(window.location.href);
  const pid = url.searchParams.get("product");
  if (pid) state.productId = pid;

  //модель
  modelPills?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-model]");
    if (!btn) return;
    setActive(modelPills, ".pill", btn);
    state.modelKey = btn.dataset.model;
    send({ type: "setModel", modelKey: state.modelKey });
    updateSummary();
  });

  // цвет
  colorDots?.addEventListener("click", (e) => {
    const dot = e.target.closest("[data-color]");
    if (!dot) return;
    setActive(colorDots, ".color", dot);
    state.color = dot.dataset.color;
    send({ type: "setColor", color: state.color });
    updateSummary();
  });

  // стикеры
  stickerPills?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sticker]");
    if (!btn) return;
    setActive(stickerPills, ".pill", btn);
    state.sticker = btn.dataset.sticker;
    send({ type: "setSticker", sticker: state.sticker });
    updateSummary();
  });

  btnReset?.addEventListener("click", () => {
    state.modelKey = "skate1";
    state.color = "#af4c4c";
    state.sticker = "none";
    state.spin = false;

    modelPills?.querySelector('[data-model="skate1"]')?.click();
    colorDots?.querySelector('[data-color="#af4c4c"]')?.click();
    stickerPills?.querySelector('[data-sticker="none"]')?.click();
    btnSpin?.classList.remove("active");
    send({ type: "resetView" });
  });

  btnSpin?.addEventListener("click", () => {
    state.spin = !state.spin;
    btnSpin.classList.toggle("active", state.spin);
    send({ type: "setSpin", spin: state.spin });
  });

 
  async function refreshSaveAvailability() {
    try {
      await API.me();
      btnSave.disabled = false;
      if (saveHint) saveHint.textContent = "Сохраняется в SQLite (таблица designs).";
    } catch {
      btnSave.disabled = true;
      if (saveHint) saveHint.textContent = "Нужно войти, чтобы сохранять.";
    }
  }
  await refreshSaveAvailability();

  btnSave?.addEventListener("click", async () => {
    try {
      const me = await API.me();
      const products = await API.request("/api/products", { auth: false });
      const product = state.productId ? products.find(p => String(p.id) === String(state.productId)) : products.find(p => p.modelKey === state.modelKey) || products[0];

      const title = `${product.name} — ${state.color} + ${state.sticker}`;
      await API.request("/api/designs", {
        method: "POST",
        body: {
          productId: product.id,
          title,
          modelKey: state.modelKey,
          color: state.color,
          sticker: state.sticker,
        }
      });

      if (window.Toast) Toast.show("Дизайн сохранён ✓", "success");
      else alert("Дизайн сохранён");
    } catch (err) {
      if (window.Toast) Toast.show(err.message || "Ошибка сохранения", "error");
      else alert(err.message || "Ошибка сохранения");
      console.error(err);
    }
  });

  frame?.addEventListener("load", () => {
    send({ type: "setModel", modelKey: state.modelKey });
    send({ type: "setColor", color: state.color });
    send({ type: "setSticker", sticker: state.sticker });
  });
});
