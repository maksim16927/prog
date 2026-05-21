/* Cart stored in localStorage. Items: { id, source: 'catalog'|'my', name, imageUrl, priceCents, qty } */
const Cart = (() => {
  const KEY = "type_skate_cart";

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; }
    catch { return []; }
  }
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    updateBadge();
    window.dispatchEvent(new CustomEvent("cart:change", { detail: items }));
  }
  function items() { return read(); }
  function count() { return read().reduce((s, i) => s + (i.qty || 1), 0); }
  function totalCents() { return read().reduce((s, i) => s + (i.priceCents * i.qty), 0); }

  function add(item, qty = 1) {
    const list = read();
    const key = item.source + ":" + item.id;
    const found = list.find(i => (i.source + ":" + i.id) === key);
    if (found) found.qty = Math.min(99, found.qty + qty);
    else list.push({
      id: String(item.id),
      source: item.source || "catalog",
      name: item.name,
      imageUrl: item.imageUrl || "",
      priceCents: Number(item.priceCents) || 0,
      qty
    });
    write(list);
    Toast.show(`Добавлено: ${item.name}`, "success");
  }
  function setQty(key, qty) {
    const list = read();
    const it = list.find(i => (i.source + ":" + i.id) === key);
    if (!it) return;
    it.qty = Math.max(1, Math.min(99, qty));
    write(list);
  }
  function remove(key) {
    const list = read().filter(i => (i.source + ":" + i.id) !== key);
    write(list);
  }
  function clear() { write([]); }

  function updateBadge() {
    const el = document.getElementById("cartCount");
    if (!el) return;
    const c = count();
    el.textContent = c;
    el.style.display = c > 0 ? "" : "none";
  }

  document.addEventListener("DOMContentLoaded", updateBadge);

  return { items, count, totalCents, add, setQty, remove, clear, updateBadge };
})();

const Toast = (() => {
  let el;
  function ensure() {
    if (el) return el;
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
    return el;
  }
  function show(msg, type = "") {
    const n = ensure();
    n.textContent = msg;
    n.className = "toast " + type;
    requestAnimationFrame(() => n.classList.add("show"));
    clearTimeout(n._t);
    n._t = setTimeout(() => n.classList.remove("show"), 2400);
  }
  return { show };
})();

function formatPriceCents(cents) {
  return Number(cents || 0).toLocaleString("ru-RU") + " ₽";
}
