import { CustomerFooter } from "@/components/customer/customer-footer";
import { CustomerFooterShell } from "@/components/customer/customer-footer-shell";
import { CustomerHeader } from "@/components/customer/customer-header";
import { CustomerMobileDock } from "@/components/customer/customer-mobile-dock";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <CustomerHeader />
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 has-[#home-story-root]:max-w-none has-[#home-story-root]:p-0"
      >
        {children}
      </main>
      <CustomerFooterShell>
        <CustomerFooter />
      </CustomerFooterShell>
      <CustomerMobileDock />
    </div>
  );
}
