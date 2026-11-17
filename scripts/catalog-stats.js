// Генерирует public/catalog-stats.json (размеры фотофайлов каталога)
// для дашборда админки /admin. Вызывается автоматически перед сборкой (prebuild).
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "public", "products");
const out = path.resolve(__dirname, "..", "public", "catalog-stats.json");

const bySlug = {};
let total = 0;
let totalBytes = 0;

if (fs.existsSync(root)) {
  for (const slug of fs.readdirSync(root)) {
    const dir = path.join(root, slug);
    if (!fs.statSync(dir).isDirectory()) continue;
    let count = 0;
    let bytes = 0;
    for (const f of fs.readdirSync(dir)) {
      bytes += fs.statSync(path.join(dir, f)).size;
      count++;
    }
    bySlug[slug] = { count, bytes };
    total += count;
    totalBytes += bytes;
  }
}

fs.writeFileSync(out, JSON.stringify({ total, totalBytes, bySlug }, null, 2) + "\n", "utf8");
console.log(`catalog-stats: ${total} photos, ${(totalBytes / 1024 / 1024).toFixed(1)} MB`);
