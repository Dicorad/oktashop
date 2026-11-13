"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import ProductCard from "@/components/ProductCard";
import QuickView from "@/components/QuickView";
import Marquee from "@/components/Marquee";
import { products, type Product } from "@/lib/products";
import { asset } from "@/lib/asset";

/** Отдельный подраздел-магазин OtakuWear.
 *  Палитра бренда с промо-фото (золото #C9A46B, оранжевый #D9571F) —
 *  обёртка .ow-theme гасит кислотный лайм основного бренда внутри страницы. */
export default function OtakuwearPage() {
  const [quick, setQuick] = useState<Product | null>(null);

  const list = useMemo(
    () => products.filter((p) => p.category === "OTAKUWEAR"),
    []
  );

  return (
    <div className="ow-theme">
      <header className="mx-auto max-w-[1600px] px-5 pb-10 pt-32 md:px-8 md:pt-44">
        <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-lime">
          ПОДРАЗДЕЛ OKTASHOP® — АНИМЕ-СТРИТВИР
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-6 md:gap-10">
          {/* логотип бренда: чёрный круг с белыми буквами OW */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset("/ow-logo.jpg")}
            alt="OtakuWear"
            width={96}
            height={96}
            className="h-20 w-20 shrink-0 rounded-full border border-dirty/15 object-cover md:h-28 md:w-28"
          />
          <h1
            data-reveal="mask"
            className="font-anton text-[15vw] leading-[0.85] tracking-tight text-ow-gold md:text-[9vw]"
          >
            OTAKUWEAR
          </h1>
        </div>
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-concrete">
          Аниме-стритвир: куртки, худи, лонгсливы, футболки, комплекты и обувь.
          {list.length} позиций с реальными фото товаров магазина. Наличие и
          размеры подтверждаем при заказе.
        </p>
      </header>

      <Marquee text="OTAKUWEAR — ANIME STREETWEAR — ДРАЙФ И АНИМЕ — НОСИ СВОЁ — OKTASHOP® —" />

      <div className="mx-auto max-w-[1600px] px-5 py-14 md:px-8 md:py-20">
        <div
          data-stagger
          className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4"
        >
          {list.map((p) => (
            <ProductCard key={p.id} product={p} onQuickView={setQuick} />
          ))}
        </div>

        <div className="mt-20 flex flex-wrap items-center justify-between gap-6 border-t border-dirty/10 pt-8">
          <p className="max-w-md font-mono text-[10px] uppercase leading-relaxed tracking-[0.2em] text-concrete">
            OtakuWear — партнёрский раздел. Логотип на одежде не печатаем:
            товары бренда продаются как есть, с реальных фото.
          </p>
          <Link
            href="/shop"
            className="border border-dirty/25 px-6 py-3 font-mono text-[11px] uppercase tracking-[0.3em] transition-colors hover:border-lime hover:text-lime"
          >
            ВЕСЬ МАГАЗИН →
          </Link>
        </div>
      </div>

      <QuickView product={quick} onClose={() => setQuick(null)} />
    </div>
  );
}
