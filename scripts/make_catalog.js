// Одноразовая миграция: lib/products.ts (TS) -> lib/catalog.json (данные).
// Запуск: node scripts/make_catalog.js <каталог-компиляции>
const fs = require("fs");
const path = require("path");

const expDir = process.argv[2];
if (!expDir) throw new Error("usage: node make_catalog.js <compiled-dir>");
const mod = require(path.resolve(expDir, "products.js"));

const IMG = /\/products\/([^/]+)\/(\d+)\.jpg$/;

const products = mod.products.map((p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  category: p.category,
  price: p.price,
  sizes: p.sizes,
  images: p.images.map((u) => {
    const m = String(u).match(IMG);
    if (!m || m[1] !== p.slug) throw new Error(`${p.slug}: bad image ${u}`);
    return parseInt(m[2], 10);
  }),
  isNew: p.isNew,
  sku: p.sku,
  description: p.description,
}));

const categories = mod.categories.map((c) => {
  const m = String(c.image).match(IMG);
  if (!m) throw new Error(`category ${c.name}: bad image ${c.image}`);
  return { name: c.name, label: c.label, image: { slug: m[1], n: parseInt(m[2], 10) } };
});

const out = path.resolve(__dirname, "..", "lib", "catalog.json");
fs.writeFileSync(out, JSON.stringify({ products, categories }, null, 2) + "\n", "utf8");
console.log("wrote", out, "| products:", products.length, "| categories:", categories.length);
