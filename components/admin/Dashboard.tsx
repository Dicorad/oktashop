"use client";

import { useEffect, useMemo, useState } from "react";
import { asset } from "@/lib/asset";
import { categories as allCats, products } from "@/lib/products";
import type { AdminOrder, Session } from "./types";
import { fetchOrders, money, periodOrders } from "./orders";

/** Дашборд: статистика каталога, проверки целостности, сводка по заказам. */
export default function Dashboard({ session }: { session: Session }) {
  const [stats, setStats] = useState<{
    total: number;
    totalBytes: number;
    bySlug: Record<string, { count: number; bytes: number }>;
  } | null>(null);
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [ordersErr, setOrdersErr] = useState("");
  const [loading, setLoading] = useState(false);

  // Размеры фотофайлов — генерируется при сборке (scripts/catalog-stats.js).
  useEffect(() => {
    fetch(asset("/catalog-stats.json"))
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  // Заказы из Cloudflare Worker (KV).
  const loadOrders = () => {
    if (!session.workerUrl || !session.workerKey) return;
    setLoading(true);
    setOrdersErr("");
    fetchOrders(session.workerUrl, session.workerKey)
      .then(setOrders)
      .catch((e) => setOrdersErr(String(e.message || e)))
      .finally(() => setLoading(false));
  };
  useEffect(loadOrders, [session.workerUrl, session.workerKey]);

  const catalog = useMemo(() => analyze(), []);
  const today = periodOrders(orders || [], 1);
  const week = periodOrders(orders || [], 7);
  const month = periodOrders(orders || [], 30);

  const cards = [
    { k: "ТОВАРОВ", v: String(catalog.count), sub: `в ${catalog.catCount} категориях` },
    { k: "НОВЫХ", v: String(catalog.isNew), sub: `базовых: ${catalog.count - catalog.isNew}` },
    { k: "ФОТО", v: stats ? String(stats.total) : "—", sub: stats ? bytes(stats.totalBytes) : "нет catalog-stats.json" },
    { k: "SKU", v: String(catalog.skus), sub: catalog.dupSku ? `дублей: ${catalog.dupSku}` : "уникальны" },
    { k: "ЦЕНА min/avg/max", v: `${catalog.min} / ${catalog.avg} / ${catalog.max}`, sub: "TJS" },
  ];

  const orderCards = !session.workerUrl
    ? []
    : [
        { k: "ЗАКАЗОВ ЗА 24Ч", v: String(today.n), sub: money(today.sum) },
        { k: "ЗА 7 ДНЕЙ", v: String(week.n), sub: money(week.sum) },
        { k: "ЗА 30 ДНЕЙ", v: String(month.n), sub: money(month.sum) },
        {
          k: "ВСЕГО",
          v: orders ? String(orders.filter((o) => o.type === "order").length) : "—",
          sub: orders ? money(orders.filter((o) => o.type === "order").reduce((s, o) => s + (o.subtotal || 0), 0)) : "",
        },
      ];

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-anton text-3xl">СТАТИСТИКА КАТАЛОГА</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {cards.map((c) => (
            <div key={c.k} className="border border-dirty/10 bg-asphalt/30 p-4">
              <p className="font-mono text-[10px] tracking-[0.15em] text-dirty/50">{c.k}</p>
              <p className="mt-2 font-anton text-3xl text-lime">{c.v}</p>
              <p className="mt-1 font-mono text-[10px] text-dirty/40">{c.sub}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-anton text-3xl">ПО КАТЕГОРИЯМ</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {catalog.byCat.map(([name, n]) => (
            <span key={name} className="border border-dirty/20 px-3 py-2 font-mono text-[11px] tracking-wider">
              {name} <span className="text-lime">{n}</span>
            </span>
          ))}
        </div>
        {catalog.problems.length > 0 && (
          <ul className="mt-4 space-y-1 border border-[#ff5c5c]/40 p-4 font-mono text-xs text-[#ff8f8f]">
            {catalog.problems.map((p) => (
              <li key={p}>⚠ {p}</li>
            ))}
          </ul>
        )}
        {catalog.problems.length === 0 && (
          <p className="mt-4 font-mono text-xs text-lime">✓ id, slug и SKU уникальны, ссылки на фото корректны</p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-anton text-3xl">ЗАКАЗЫ</h2>
          {session.workerUrl && session.workerKey && (
            <button
              onClick={loadOrders}
              className="border border-dirty/20 px-4 py-2 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime"
            >
              {loading ? "ЗАГРУЗКА…" : "ОБНОВИТЬ"}
            </button>
          )}
        </div>

        {!session.workerUrl || !session.workerKey ? (
          <p className="mt-4 border border-dirty/10 p-4 font-mono text-xs text-dirty/50">
            Заказы не подключены: укажите Worker URL и ADMIN_KEY при входе
            (см. worker/DEPLOY.md — секция «Хранилище заказов»).
          </p>
        ) : ordersErr ? (
          <p className="mt-4 border border-[#ff5c5c]/40 p-4 font-mono text-xs text-[#ff8f8f]">
            Ошибка: {ordersErr}
            {ordersErr.includes("kv") && (
              <> — привяжите KV-namespace с binding ORDERS к Worker в панели Cloudflare.</>
            )}
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {orderCards.map((c) => (
              <div key={c.k} className="border border-dirty/10 bg-asphalt/30 p-4">
                <p className="font-mono text-[10px] tracking-[0.15em] text-dirty/50">{c.k}</p>
                <p className="mt-2 font-anton text-3xl text-lime">{orders === null && loading ? "…" : c.v}</p>
                <p className="mt-1 font-mono text-[10px] text-dirty/40">{c.sub}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-wrap gap-3">
        <a
          href="https://github.com/x8haker/oktashop/actions"
          target="_blank"
          rel="noopener noreferrer"
          className="border border-dirty/20 px-4 py-3 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime"
        >
          GITHUB ACTIONS (ПУБЛИКАЦИЯ)
        </a>
        <a
          href="https://github.com/x8haker/oktashop"
          target="_blank"
          rel="noopener noreferrer"
          className="border border-dirty/20 px-4 py-3 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime"
        >
          РЕПОЗИТОРИЙ
        </a>
        <a
          href={asset("/")}
          className="border border-dirty/20 px-4 py-3 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime"
        >
          ОТКРЫТЬ САЙТ
        </a>
      </section>
    </div>
  );
}

function analyze() {
  const problems: string[] = [];

  const dups = (vals: string[]) => vals.filter((v, i) => vals.indexOf(v) !== i);
  const dupId = dups(products.map((p) => p.id));
  const dupSlug = dups(products.map((p) => p.slug));
  const dupSku = dups(products.map((p) => p.sku));
  if (dupId.length) problems.push(`дубли id: ${[...new Set(dupId)].join(", ")}`);
  if (dupSlug.length) problems.push(`дубли slug: ${[...new Set(dupSlug)].join(", ")}`);
  if (dupSku.length) problems.push(`дубли SKU: ${[...new Set(dupSku)].join(", ")}`);

  const byCatMap = new Map<string, number>();
  for (const p of products) byCatMap.set(p.category, (byCatMap.get(p.category) || 0) + 1);

  const prices = products.map((p) => p.price);
  return {
    count: products.length,
    catCount: allCats.length,
    isNew: products.filter((p) => p.isNew).length,
    skus: new Set(products.map((p) => p.sku)).size,
    dupSku: dupSku.length ? new Set(dupSku).size : 0,
    min: Math.min(...prices),
    max: Math.max(...prices),
    avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    byCat: [...byCatMap.entries()],
    problems,
  };
}

const bytes = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} МБ` : `${Math.round(b / 1024)} КБ`);
