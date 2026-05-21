const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const Datastore = require("nedb-promises");

const dataDir = path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const users = Datastore.create({
  filename: path.join(dataDir, "users.db"),
  autoload: true
});

const products = Datastore.create({
  filename: path.join(dataDir, "products.db"),
  autoload: true
});

const designs = Datastore.create({
  filename: path.join(dataDir, "designs.db"),
  autoload: true
});

const orders = Datastore.create({
  filename: path.join(dataDir, "orders.db"),
  autoload: true
});

const myProducts = Datastore.create({
  filename: path.join(dataDir, "my_products.db"),
  autoload: true
});

function nowIso() {
  return new Date().toISOString();
}

function newId() {
  return crypto.randomUUID();
}

async function ensureIndexes() {
  try { await users.ensureIndex({ fieldName: "email", unique: true }); } catch (_) {}
  try { await products.ensureIndex({ fieldName: "id", unique: true }); } catch (_) {}
  try { await designs.ensureIndex({ fieldName: "id", unique: true }); } catch (_) {}
  try { await orders.ensureIndex({ fieldName: "id", unique: true }); } catch (_) {}
  try { await myProducts.ensureIndex({ fieldName: "id", unique: true }); } catch (_) {}
}

async function seedProducts() {
  const count = await products.count({});
  if (count > 0) return;

  const seed = [
    { id: 1, modelKey: "skate1", name: "Type Street Classic",  priceCents: 6999, imageUrl: "/img/1.jpg",  category: "Street",   description: "Универсальная дека для города и парка.", createdAt: nowIso() },
    { id: 2, modelKey: "skate2", name: "Red Flame Pro",        priceCents: 7999, imageUrl: "/img/2.jpg",  category: "Pro",      description: "Огненный дизайн и прочный клён.",       createdAt: nowIso() },
    { id: 3, modelKey: "skate3", name: "Minimal White",        priceCents: 6499, imageUrl: "/img/3.jpg",  category: "Cruiser",  description: "Минимализм и плавный круз.",            createdAt: nowIso() },
    { id: 4, modelKey: "skate1", name: "Urban Blue",           priceCents: 7299, imageUrl: "/img/4.jpg",  category: "Street",   description: "Городская классика в синем.",           createdAt: nowIso() },
    { id: 5, modelKey: "skate2", name: "Green Park Edition",   priceCents: 7599, imageUrl: "/img/5.jpg",  category: "Park",     description: "Для парка и рамп.",                     createdAt: nowIso() },
    { id: 6, modelKey: "skate3", name: "Yellow Pop",           priceCents: 6899, imageUrl: "/img/6.jpg",  category: "Cruiser",  description: "Яркий поп и лёгкий вес.",               createdAt: nowIso() }
  ];

  await products.insert(seed);
}

function normalizeDesign(doc = {}) {
  const productId =
    typeof doc.productId === "number"
      ? doc.productId
      : Number(doc.productId) || 1;

  return {
    id: doc.id || newId(),
    userId: doc.userId || null,
    productId,
    title: doc.title || "Мой дизайн",
    productName: doc.productName || "Скейт",
    productImageUrl: doc.productImageUrl || `/img/${productId}.jpg`,
    modelKey: doc.modelKey || "skate1",
    color: doc.color || "black",
    sticker: doc.sticker || "none",
    createdAt: doc.createdAt || nowIso()
  };
}

async function insertDesign(doc) {
  const normalized = normalizeDesign(doc);
  return await designs.insert(normalized);
}

async function insertOrder(doc) {
  const order = {
    id: newId(),
    userId: doc.userId,
    items: doc.items,
    totalCents: doc.totalCents,
    customer: doc.customer,
    status: "new",
    createdAt: nowIso()
  };
  return await orders.insert(order);
}

async function insertMyProduct(doc) {
  const item = {
    id: newId(),
    userId: doc.userId,
    name: String(doc.name || "Моя деталь").slice(0, 80),
    kind: String(doc.kind || "part").slice(0, 40),
    priceCents: Math.max(0, Math.round(Number(doc.priceCents) || 0)),
    imageUrl: String(doc.imageUrl || "").slice(0, 600),
    description: String(doc.description || "").slice(0, 600),
    createdAt: nowIso()
  };
  return await myProducts.insert(item);
}

module.exports = {
  users,
  products,
  designs,
  orders,
  myProducts,
  nowIso,
  newId,
  ensureIndexes,
  seedProducts,
  normalizeDesign,
  insertDesign,
  insertOrder,
  insertMyProduct
};
