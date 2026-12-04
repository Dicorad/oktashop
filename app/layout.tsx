import type { Metadata } from "next";
import { Suspense } from "react";
import localFont from "next/font/local";
import "./globals.css";

import { CartProvider } from "@/lib/cart";
import { BASE_PATH, asset, SITE_URL } from "@/lib/asset";
import SmoothScroll from "@/components/SmoothScroll";
import ScrollEffects from "@/components/ScrollEffects";
import Cursor from "@/components/Cursor";
import Preloader from "@/components/Preloader";
import PageTransition from "@/components/PageTransition";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

// Шрифты с кириллицей (в прежних Anton/Space Grotesk/Bebas её нет —
// русские заголовки падали в системный Impact).
// Файлы лежат локально в public/fonts (лицензии OFL/Apache — самостатический
// хостинг разрешён): сборка не ходит в сеть к Google Fonts — раньше из-за
// этого падал next/font/google (TypeError) в Cloudflare Workers Build.
// Вариативные WOFF2 (subset latin+cyrillic, как у Google Fonts) покрывают
// прежние веса, фолбэк-метрики next считает из самого файла (без сети).
// Имена CSS-переменных и Tailwind-классов оставлены прежними,
// чтобы не переписывать сотни разметок.
const anton = localFont({
  src: "../public/fonts/RobotoCondensed-Variable.woff2",
  weight: "100 900", // display-заголовки: Anton был ultra-black (используются 700/900)
  variable: "--font-anton",
  display: "swap",
});

const grotesk = localFont({
  src: "../public/fonts/Manrope-Variable.woff2",
  weight: "200 800", // текст: использовались 400/500/600/700
  variable: "--font-grotesk",
  display: "swap",
});

const bebas = localFont({
  src: "../public/fonts/Oswald-Variable.woff2",
  weight: "200 700", // узкий капс для микро-лейблов вместо Bebas Neue (500/700)
  variable: "--font-bebas",
  display: "swap",
});

const mono = localFont({
  src: "../public/fonts/JetBrainsMono-Variable.woff2",
  weight: "100 800", // моно: использовались 400/500/700
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  // Адрес деплоя берётся из SITE_URL (lib/asset.ts):
  //   GitHub Pages  → https://x8haker.github.io/oktashop (NEXT_PUBLIC_BASE_PATH)
  //   Cloudflare Pages на домене oktashop.store → NEXT_PUBLIC_SITE_URL
  // Раньше здесь был несуществующий oktashop.tj — все OG/canonical-URL
  // уходили в никуда.
  metadataBase: new URL(SITE_URL),
  title: {
    // Кириллический «окташоп» в title — чтобы сайт находился и по русскому
    // написанию бренда, а не только по латинскому OKTASHOP.
    default: "OKTASHOP (окташоп) — NOT MADE TO FIT IN. | Стритвир из Душанбе",
    template: "%s — OKTASHOP®",
  },
  description:
    "Окташоп (OKTASHOP®) — независимый магазин стритвира из Душанбе: худи, багги-джинсы, куртки и аксессуары. NOT MADE TO FIT IN. Уличная культура, стиль 90-х и скейт-культура.",
  keywords: [
    "окташоп",
    "окташоп душанбе",
    "oktashop",
    "streetwear Dushanbe",
    "худи Душанбе",
    "baggy jeans",
    "одежда Таджикистан",
    "стритвир Таджикистан",
    "уличная одежда Душанбе",
  ],
  openGraph: {
    title: "OKTASHOP (окташоп) — NOT MADE TO FIT IN.",
    description:
      "Независимый магазин стритвира из Душанбе. Дроп 001 — худи, багги джинсы, куртки и аксессуары.",
    type: "website",
    locale: "ru_RU",
    siteName: "OKTASHOP®",
    // og.png не существовал (ссылка давала 404) — используем реальное фото лукбука.
    images: [{ url: asset("/lookbook/01.jpg"), alt: "OKTASHOP®" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "OKTASHOP® (окташоп)",
    description: "NOT MADE TO FIT IN. Независимый магазин стритвира из Душанбе.",
    images: [asset("/lookbook/01.jpg")],
  },
  // canonical здесь НЕ задаётся: он применялся бы ко всем страницам сразу
  // (/about и др. объявляли бы canonical на главную). Свой — в каждой странице.
  icons: { icon: `${BASE_PATH}/icon.svg`, shortcut: `${BASE_PATH}/favicon.ico` },
  robots: { index: true, follow: true },
};

// Структурированные данные организации: поисковики и нейросети берут именно
// их как каноническое определение бренда (name + alternateName «окташоп» + slogan).
const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "ClothingStore",
  name: "OKTASHOP",
  alternateName: ["окташоп", "ОКТАШОП", "OKTASHOP®"],
  slogan: "NOT MADE TO FIT IN.",
  description:
    "OKTASHOP (окташоп) — независимый магазин стритвира из Душанбе, Таджикистан. NOT MADE TO FIT IN. — независимая уличная культура: худи, багги-джинсы, куртки, комплекты, обувь и аксессуары.",
  url: `${SITE_URL}/`,
  image: asset("/lookbook/01.jpg"),
  telephone: "+992872118008",
  priceRange: "190–1290 TJS",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Душанбе",
    addressCountry: "TJ",
  },
  areaServed: "Таджикистан",
  sameAs: ["https://instagram.com/oktash0p"],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: инлайн-скрипт ниже добавляет класс "js"
    // до гидрации — React иначе жалуется на расхождение атрибута className.
    <html lang="ru" suppressHydrationWarning>
      {/* Класс .js включает CSS-гейт скрытия [data-reveal] до первой отрисовки React.
          Без JS (или при ошибке) весь контент остаётся видимым. */}
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.classList.add("js");`,
          }}
        />
        {/* Микроразметка организации — каноническое определение бренда для
            поисковиков и нейросетей (имя, кириллическое «окташоп», слоган). */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
      </head>
      <body
        className={`${anton.variable} ${grotesk.variable} ${bebas.variable} ${mono.variable} grain`}
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[10001] focus:bg-lime focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:text-void"
        >
          Перейти к содержимому
        </a>

        <Preloader />
        <PageTransition />
        <SmoothScroll />
        <ScrollEffects />
        <Cursor />

        <CartProvider>
          {/* Navbar использует useSearchParams (active-состояние пунктов меню) —
              в Next 15 это требует Suspense-границы. */}
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          {/* tabindex=-1: skip-link передаёт фокус на main (a11y) */}
          <main id="main" tabIndex={-1}>{children}</main>
          <Footer />
        </CartProvider>
      </body>
    </html>
  );
}
