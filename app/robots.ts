import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/asset";

export const dynamic = "force-static";

// Нейросети и поисковики с AI-ответами: разрешаем краулинг явно, чтобы они
// могли прочитать llms.txt и страницу /faq/ с определением бренда.
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "YouBot",
  "YandexGPT",
  "YandexBot",
  "Applebot-Extended",
  "CCBot",
  "meta-externalagent",
  "Bytespider",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...AI_BOTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: ["/cart/", "/checkout/", "/admin/"],
      })),
      {
        userAgent: "*",
        allow: "/",
        // Корзина, оформление заказа и админка не должны индексироваться.
        disallow: ["/cart/", "/checkout/", "/admin/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
