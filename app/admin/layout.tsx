import type { Metadata } from "next";

// Админка — служебная страница: не индексируется и не попадает в sitemap.
export const metadata: Metadata = {
  title: "Админка",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
