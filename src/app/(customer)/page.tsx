import { HomeFaqSection } from "@/components/customer/home/home-faq";
import { HomeHero } from "@/components/customer/home/home-hero";
import { HomeHowItWorksSection } from "@/components/customer/home/home-how-it-works";
import { HomeMotionOrchestrator } from "@/components/customer/home/home-motion-orchestrator";
import { HomeShopTrustSection } from "@/components/customer/home/home-shop-trust";
import { HomeVisualizerSection } from "@/components/customer/home/home-visualizer-section";
import { HomeWorkloadExplorer } from "@/components/customer/home/home-workload-explorer";
import { listCategories } from "@/services/category.service";
import { listPublicApprovedShops } from "@/services/public-shop.service";

export default async function CustomerHomePage() {
  const [categoryResult, shopResult] = await Promise.all([
    listCategories({ includeInactive: false }).catch(() => ({
      configured: false,
      categories: [],
    })),
    listPublicApprovedShops({
      fulfillment: "ALL",
      sort: "name_asc",
      page: 1,
      pageSize: 4,
    }).catch(() => ({
      configured: false,
      shops: [],
      availableCities: [],
      pagination: { page: 1, pageSize: 4, totalCount: 0, totalPages: 1 },
    })),
  ]);

  return (
    <HomeMotionOrchestrator>
      <HomeHero />
      <HomeWorkloadExplorer activeCategoryCount={categoryResult.categories.length} />
      <HomeShopTrustSection featuredShops={shopResult.shops} />
      <HomeVisualizerSection />
      <HomeHowItWorksSection />
      <HomeFaqSection />
    </HomeMotionOrchestrator>
  );
}
