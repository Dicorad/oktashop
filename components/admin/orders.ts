// Работа с заказами из Cloudflare Worker (KV) + форматирование.
import type { AdminOrder } from "@/lib/admin";

/** Забрать заказы у Worker'а. Бросает Error с человеческим сообщением. */
export async function fetchOrders(workerUrl: string, adminKey: string): Promise<AdminOrder[]> {
  const base = workerUrl.replace(/\/+$/, "");
  let res: Response;
  try {
    res = await fetch(`${base}/orders`, { headers: { "X-Admin-Key": adminKey } });
  } catch {
    throw new Error("Worker недоступен (сеть/CORS)");
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) {
    const e = j.error || `HTTP ${res.status}`;
    if (e === "kv-not-configured") throw new Error("kv-not-configured: хранилище не привязано");
    if (e === "admin-key-not-set") throw new Error("на Worker не задан ADMIN_KEY");
    if (e === "forbidden") throw new Error("неверный ADMIN_KEY");
    if (e === "kv-error") throw new Error("kv-error: ошибка хранилища");
    throw new Error(String(e));
  }
  return (j.orders || []) as AdminOrder[];
}

export const money = (v: number) => `${Math.round(v).toLocaleString("ru-RU")} TJS`;

/** Заказы за последние N дней (0 = все). */
export function periodOrders(orders: AdminOrder[], days: number): { n: number; sum: number } {
  const from = days ? Date.now() - days * 86400000 : 0;
  const list = orders.filter((o) => o.type === "order" && new Date(o.ts).getTime() >= from);
  return { n: list.length, sum: list.reduce((s, o) => s + (o.subtotal || 0), 0) };
}

export const dt = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Экспорт заказов в CSV (разделитель — точка с запятой, BOM для Excel). */
export function ordersToCSV(orders: AdminOrder[]): string {
  const head = ["Дата", "Тип", "Имя", "Телефон", "Город", "Состав", "Сумма", "Комментарий", "ID"];
  const rows = orders.map((o) => [
    dt(o.ts),
    o.type === "order" ? "заказ" : "регистрация",
    o.name,
    o.phone,
    o.city || "",
    (o.items || []).map((i) => `${i.name} (${i.size}) ×${i.qty}`).join("; "),
    o.subtotal != null ? String(o.subtotal) : "",
    o.details || o.email || "",
    o.id,
  ]);
  const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  return "\uFEFF" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}

export function downloadCSV(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
