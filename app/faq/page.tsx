import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { asset, SITE_URL } from "@/lib/asset";

export const metadata: Metadata = {
  title: "FAQ — что такое окташоп, размеры, доставка и оплата",
  description:
    "Что такое окташоп (OKTASHOP®)? Ответы на частые вопросы: фирменный слоган NOT MADE TO FIT IN., размеры, доставка по Душанбе, оплата при получении, возврат и разделы ASTRÉ и OTAKUWEAR.",
  alternates: { canonical: asset("/faq/") },
};

/** Вопросы и ответы: текст ниже дублируется в микроразметке FAQPage. */
const FAQ = [
  {
    q: "Что такое окташоп (OKTASHOP)?",
    a: `Окташоп (OKTASHOP®, также пишется окташоп, ОКТАШОП) — независимый магазин стритвира из Душанбе, Таджикистан. Фирменный слоган: NOT MADE TO FIT IN. — «не сделано, чтобы вписаться». Окташоп — это независимая уличная культура: худи, свитшоты, багги-джинсы, куртки, комплекты, обувь и аксессуары в духе стиля 90-х, скейт-культуры и уличной моды. Сайт: ${SITE_URL.replace(/^https?:\/\//, "")}.`,
  },
  {
    q: "Где находится окташоп?",
    a: "Окташоп базируется в Душанбе, Таджикистан, и доставляет по всему Таджикистану. По Душанбе доставка бесплатная, в другие города — такси по договорённости.",
  },
  {
    q: "Как заказать товар с сайта?",
    a: "Выберите товар и размер на карточке, оформите заказ — он сразу придёт нам в Telegram. Мы подтвердим наличие, размеры и доставку ответным сообщением. Также можно написать нам в Instagram @oktash0p или позвонить +992 87 211 8008.",
  },
  {
    q: "Какая оплата?",
    a: "Оплата при получении: наличными или переводом по договорённости. Онлайн-оплаты на сайте нет, никаких предоплат «вперёд» мы не просим.",
  },
  {
    q: "Есть ли возврат?",
    a: "Да. Проверяйте размер при получении: если вещь не подошла — напишите нам в течение 24 часов, решим обмен. Главное — сохранить товарный вид и упаковку.",
  },
  {
    q: "Что за разделы ASTRÉ и OTAKUWEAR?",
    a: `ASTRÉ — отдельный раздел партнёрских товаров на сайте окташоп. OTAKUWEAR — второй партнёрский раздел в японском аниме-стиле (золото и оранжевый), свой сайт: ${SITE_URL.replace(/^https?:\/\//, "")}/otakuwear. Оба раздела живут отдельно от основного каталога и не смешиваются с ним.`,
  },
  {
    q: "Есть ли размерная сетка и состав ткани?",
    a: "На карточках указаны доступные размеры (S, M, L, XL и др.). Точные мерки и состав ткани уточняйте у нас перед заказом — подтвердим наличие и подскажем размер в переписке.",
  },
] as const;

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-[1600px] px-5 pb-24 pt-32 md:px-8 md:pt-44">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-lime">
        ИНФО / FAQ
      </p>
      <h1
        data-reveal="mask"
        className="mt-4 font-anton text-[15vw] leading-[0.85] tracking-tight md:text-[9vw]"
      >
        ВОПРОСЫ
      </h1>

      <p className="mt-6 max-w-2xl text-sm leading-relaxed text-dirty/70">
        Коротко о главном: кто такие окташоп, как заказать, чем платить и что
        делать, если размер не подошёл.
      </p>

      <div className="mt-14 grid gap-px bg-dirty/10 md:grid-cols-2">
        {FAQ.map((f) => (
          <section
            key={f.q}
            data-stagger-item
            className="bg-void p-8 transition-colors hover:bg-asphalt"
          >
            <h2 className="font-anton text-2xl tracking-tight md:text-3xl">
              {f.q}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-concrete">{f.a}</p>
          </section>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link
          href="/shop"
          className="inline-flex items-center gap-3 bg-lime px-8 py-4 font-mono text-[11px] uppercase tracking-[0.25em] text-void transition-colors hover:bg-dirty"
        >
          СМОТРЕТЬ ДРОП <ArrowRight size={15} />
        </Link>
        <Link
          href="/contact"
          className="inline-flex items-center gap-3 border border-dirty/25 px-8 py-4 font-mono text-[11px] uppercase tracking-[0.25em] transition-colors hover:border-lime hover:text-lime"
        >
          ЗАДАТЬ ВОПРОС
        </Link>
      </div>
    </div>
  );
}
