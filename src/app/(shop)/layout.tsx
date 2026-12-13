import type { Metadata } from "next";
import { ShopHeader } from "@/components/shop/shop-header";
import { ShopMobileDock } from "@/components/shop/shop-mobile-dock";
import { ShopSidebar } from "@/components/shop/shop-sidebar";
import { requirePageAccess } from "@/lib/auth/page-guards";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  await requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login" });

  return (
    <div className="flex min-h-dvh bg-background">
      <ShopSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <ShopHeader />
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10"
        >
          {children}
        </main>
      </div>
      <ShopMobileDock />
    </div>
  );
}
