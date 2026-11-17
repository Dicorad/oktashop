// Общие типы админки.
export type { AdminOrder } from "@/lib/admin";

/** Сессия админки (хранится в localStorage браузера владельца). */
export interface Session {
  token: string;
  login: string;
  workerUrl: string;
  workerKey: string;
}
