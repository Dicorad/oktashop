import type { Metadata } from "next";
import { asset } from "@/lib/asset";

// Страница OtakuWear — клиентский компонент, метаданные живут в layout
// (паттерн /shop). Отдельный подраздел-магазин бренда в палитре с промо-фото.
export const metadata: Metadata = {
  title: "OtakuWear — магазин",
  description:
    "OtakuWear в OKTASHOP®: аниме-стритвир с реальными фото — куртки, худи, лонгсливы, футболки, штаны и обувь. Душанбе.",
  alternates: { canonical: asset("/otakuwear/") },
};

export default function OtakuwearLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
