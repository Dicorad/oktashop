"use client";

import { useMemo, useState } from "react";
import type { AdminOrder } from "@/lib/admin";
import type { Session } from "./types";
import { downloadCSV, dt, fetchOrders, money, ordersToCSV, periodOrders } from "./orders";

const PERIODS = [
  { id: 1, label: "24 ЧАСА" },
  { id: 7, label: "7 ДНЕЙ" },
  { id: 30, label: "30 ДНЕЙ" },
  { id: 0, label: "ВСЁ" },
];

/** Список заказов: фильтр по периоду, поиск, суммы, экспорт в CSV. */
export default function OrdersAdmin({ session }: { session: Session }) {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState(7);
  const [q, setQ] = useState("");

  const load = async () => {
    setBusy(true);
    setError("");
    try {
      setOrders(await fetchOrders(session.workerUrl, session.workerKey));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setOrders(null);
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    if (!orders) return [];
    const from = period ? Date.now() - period * 86400000 : 0;
    const needle = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (new Date(o.ts).getTime() < from) return false;
      if (!needle) return true;
      return [o.name, o.phone, o.city, o.details, o.email, o.id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle));
    });
  }, [orders, period, q]);

  if (!session.workerUrl || !session.workerKey) {
    return (
      <div className="border border-dirty/10 p-6 font-mono text-sm text-dirty/60">
        Заказы не подключены. Укажите Worker URL и ADMIN_KEY при входе в админку.
        Как настроить хранилище заказов — см. worker/DEPLOY.md.
      </div>
    );
  }

  const onlyOrders = filtered.filter((o) => o.type === "order");
  const sum = onlyOrders.reduce((s, o) => s + (o.subtotal || 0), 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-anton text-3xl">ЗАКАЗЫ</h2>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-2 font-mono text-[11px] tracking-[0.15em] ${
                period === p.id ? "bg-lime text-void" : "border border-dirty/20 text-dirty/60 hover:text-dirty"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={load}
            disabled={busy}
            className="border border-dirty/20 px-4 py-2 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime disabled:opacity-50"
          >
            {busy ? "ЗАГРУЗКА…" : "ОБНОВИТЬ"}
          </button>
          <button
            onClick={() => downloadCSV(`oktashop-orders-${new Date().toISOString().slice(0, 10)}.csv`, ordersToCSV(filtered))}
            disabled={!filtered.length}
            className="border border-dirty/20 px-4 py-2 font-mono text-[11px] tracking-[0.15em] hover:border-lime hover:text-lime disabled:opacity-50"
          >
            CSV ↓
          </button>
        </div>
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Поиск: имя, телефон, город…"
        className="mt-4 w-full max-w-md border border-dirty/20 bg-void px-4 py-3 font-mono text-sm text-dirty outline-none focus:border-lime"
      />

      {error && (
        <p className="mt-4 border border-[#ff5c5c]/40 p-4 font-mono text-xs text-[#ff8f8f]">
          {error}
          {error.includes("kv") && (
            <> — привяжите KV-namespace (binding ORDERS) к Worker, см. worker/DEPLOY.md.</>
          )}
        </p>
      )}

      {!error && orders === null && !busy && (
        <button onClick={load} className="mt-6 bg-lime px-6 py-3 font-mono text-[11px] tracking-[0.2em] text-void">
          ЗАГРУЗИТЬ ЗАКАЗЫ
        </button>
      )}

      {orders && (
        <>
          <div className="mt-4 flex flex-wrap gap-6 font-mono text-sm">
            <span>
              позиций: <b className="text-lime">{filtered.length}</b>
            </span>
            <span>
              заказов: <b className="text-lime">{onlyOrders.length}</b>
            </span>
            <span>
              сумма: <b className="text-lime">{money(sum)}</b>
            </span>
            <span className="text-dirty/40">
              за 7 дней: {money(periodOrders(orders, 7).sum)} ({periodOrders(orders, 7).n})
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-dirty/20 text-left text-dirty/50">
                  <th className="py-3 pr-4 font-normal tracking-wider">ДАТА</th>
                  <th className="py-3 pr-4 font-normal tracking-wider">ТИП</th>
                  <th className="py-3 pr-4 font-normal tracking-wider">КЛИЕНТ</th>
                  <th className="py-3 pr-4 font-normal tracking-wider">СОСТАВ</th>
                  <th className="py-3 pr-4 text-right font-normal tracking-wider">СУММА</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id} className="border-b border-dirty/5 align-top hover:bg-asphalt/40">
                    <td className="py-3 pr-4 whitespace-nowrap text-dirty/70">{dt(o.ts)}</td>
                    <td className="py-3 pr-4">
                      <span className={o.type === "order" ? "text-lime" : "text-dirty/40"}>
                        {o.type === "order" ? "ЗАКАЗ" : "РЕГИСТРАЦИЯ"}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="text-dirty">{o.name}</div>
                      <div className="text-dirty/50">{o.phone}</div>
                      {o.city && <div className="text-dirty/40">{o.city}</div>}
                      {o.email && <div className="text-dirty/40">{o.email}</div>}
                    </td>
                    <td className="py-3 pr-4 text-dirty/70">
                      {o.type === "order" ? (
                        <>
                          {(o.items || []).map((i, n) => (
                            <div key={n}>
                              {i.name} · {i.size} ×{i.qty}
                            </div>
                          ))}
                          {o.details && <div className="mt-1 text-dirty/40">{o.details}</div>}
                          {(!o.items || o.items.length === 0) && !o.details && <span className="text-dirty/30">—</span>}
                        </>
                      ) : (
                        <span className="text-dirty/40">регистрация покупателя</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right whitespace-nowrap">
                      {o.type === "order" ? <b className="text-lime">{money(o.subtotal || 0)}</b> : <span className="text-dirty/30">—</span>}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-dirty/40">
                      Нет заказов за выбранный период
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
