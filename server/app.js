const path = require("path");
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const bcrypt = require("bcryptjs");

const {
  users,
  products,
  designs,
  orders,
  myProducts,
  seedProducts,
  nowIso,
  ensureIndexes,
  insertDesign,
  insertOrder,
  insertMyProduct
} = require("./db");

const { sign, auth } = require("./auth");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

const publicDir = path.join(__dirname, "..", "public");
app.use(express.static(publicDir));

app.get("/", (req, res) => res.redirect("/index.html"));

/* ---------- AUTH ---------- */

app.post("/api/auth/register", async (req, res) => {
  const { email, password, nickname } = req.body || {};
  if (!email || !password || !nickname) {
    return res.status(400).json({ error: "email, password, nickname required" });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  if (!normalizedEmail.includes("@")) return res.status(400).json({ error: "Invalid email" });
  if (String(password).length < 4) return res.status(400).json({ error: "Password too short" });

  try {
    const existing = await users.findOne({ email: normalizedEmail });
    if (existing) return res.status(409).json({ error: "Already registered" });

    const hash = await bcrypt.hash(String(password), 10);
    const user = await users.insert({
      email: normalizedEmail,
      nickname: String(nickname).trim().slice(0, 40),
      passwordHash: hash,
      createdAt: nowIso()
    });
    const token = sign({ id: user._id, email: user.email, nickname: user.nickname });
    res.json({ token });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "email, password required" });
  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await users.findOne({ email: normalizedEmail });
    if (!user) return res.status(401).json({ error: "Wrong email or password" });
    const ok = await bcrypt.compare(String(password), user.passwordHash || "");
    if (!ok) return res.status(401).json({ error: "Wrong email or password" });
    const token = sign({ id: user._id, email: user.email, nickname: user.nickname });
    res.json({ token });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/me", auth, async (req, res) => {
  res.json({ id: req.user.id, email: req.user.email, nickname: req.user.nickname });
});

/* ---------- PRODUCTS (catalog) ---------- */

app.get("/api/products", async (req, res) => {
  try {
    await seedProducts();
    const list = await products.find({}).sort({ id: 1 });
    res.json(list.map((p) => ({
      id: p.id,
      modelKey: p.modelKey,
      name: p.name,
      priceCents: p.priceCents,
      imageUrl: p.imageUrl,
      category: p.category || "Skate",
      description: p.description || ""
    })));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

/* ---------- DESIGNS ---------- */

app.post("/api/designs", auth, async (req, res) => {
  const { productId, title, modelKey, color, sticker } = req.body || {};
  if (!productId || !title || !modelKey || !color || !sticker) {
    return res.status(400).json({ error: "productId, title, modelKey, color, sticker required" });
  }
  try {
    await seedProducts();
    const product = await products.findOne({ id: Number(productId) });
    if (!product) return res.status(404).json({ error: "Product not found" });

    const doc = await insertDesign({
      userId: req.user.id,
      productId: product.id,
      title: String(title).slice(0, 120),
      productName: product.name,
      productImageUrl: product.imageUrl,
      modelKey: String(modelKey),
      color: String(color),
      sticker: String(sticker),
      createdAt: nowIso()
    });
    res.json({ ok: true, id: doc.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/designs", auth, async (req, res) => {
  try {
    await seedProducts();
    const list = await designs.find({ userId: req.user.id }).sort({ createdAt: -1 });
    const prods = await products.find({});
    const byId = new Map(prods.map((p) => [p.id, p]));
    const out = list.map((d) => {
      const p = byId.get(d.productId);
      return {
        id: d.id || d._id,
        title: d.title,
        color: d.color,
        sticker: d.sticker,
        createdAt: d.createdAt,
        productId: d.productId,
        productName: p ? p.name : d.productName || "Product",
        productImageUrl: p ? p.imageUrl : d.productImageUrl || ""
      };
    });
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

/* ---------- MY PRODUCTS (user-created parts/items) ---------- */

app.get("/api/my-products", auth, async (req, res) => {
  try {
    const list = await myProducts.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(list.map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      priceCents: p.priceCents,
      imageUrl: p.imageUrl,
      description: p.description,
      createdAt: p.createdAt
    })));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/my-products", auth, async (req, res) => {
  const { name, kind, priceCents, imageUrl, description } = req.body || {};
  if (!name) return res.status(400).json({ error: "name required" });
  try {
    const doc = await insertMyProduct({
      userId: req.user.id,
      name, kind, priceCents, imageUrl, description
    });
    res.json({ ok: true, id: doc.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.delete("/api/my-products/:id", auth, async (req, res) => {
  try {
    const n = await myProducts.remove({ id: req.params.id, userId: req.user.id }, { multi: false });
    res.json({ ok: true, removed: n });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

/* ---------- ORDERS ---------- */

app.post("/api/orders", auth, async (req, res) => {
  const { items, customer } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items required" });
  }
  if (!customer || !customer.name || !customer.phone || !customer.address) {
    return res.status(400).json({ error: "customer.name, phone, address required" });
  }
  try {
    await seedProducts();
    const catalog = await products.find({});
    const my = await myProducts.find({ userId: req.user.id });
    const catalogById = new Map(catalog.map((p) => [String(p.id), p]));
    const myById = new Map(my.map((p) => [String(p.id), p]));

    const normalized = [];
    let totalCents = 0;
    for (const it of items) {
      const qty = Math.max(1, Math.min(99, Number(it.qty) || 1));
      const idStr = String(it.id);
      const source = it.source === "my" ? "my" : "catalog";
      const ref = source === "my" ? myById.get(idStr) : catalogById.get(idStr);
      if (!ref) continue;
      const priceCents = Number(ref.priceCents) || 0;
      normalized.push({
        id: idStr,
        source,
        name: ref.name,
        imageUrl: ref.imageUrl || "",
        priceCents,
        qty
      });
      totalCents += priceCents * qty;
    }
    if (normalized.length === 0) {
      return res.status(400).json({ error: "no valid items" });
    }

    const order = await insertOrder({
      userId: req.user.id,
      items: normalized,
      totalCents,
      customer: {
        name: String(customer.name).slice(0, 80),
        phone: String(customer.phone).slice(0, 40),
        address: String(customer.address).slice(0, 200),
        comment: String(customer.comment || "").slice(0, 300)
      }
    });
    res.json({ ok: true, id: order.id, totalCents });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/orders", auth, async (req, res) => {
  try {
    const list = await orders.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(list.map((o) => ({
      id: o.id,
      items: o.items,
      totalCents: o.totalCents,
      status: o.status,
      customer: o.customer,
      createdAt: o.createdAt
    })));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

async function start() {
  await ensureIndexes();
  await seedProducts();
  app.listen(PORT, () => {
    console.log(`Type Skate running on http://localhost:${PORT}`);
  });
}

start().catch((e) => {
  console.error(e);
  process.exit(1);
});
