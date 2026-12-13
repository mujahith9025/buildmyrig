import { ShopInventoryClient } from "@/components/shop/shop-inventory-client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listCategories } from "@/services/category.service";
import {
  getShopInventoryDashboard,
  listMasterCatalogueForShop,
  listShopInventory,
} from "@/services/shop-inventory.service";
import { listShopReservations, listShopStockMovements } from "@/services/shop-stock.service";

export const dynamic = "force-dynamic";

export default async function ShopInventoryPage() {
  const context = await requirePageAccess(["SHOP_OWNER"], {
    loginPath: "/shop/login",
    requireApprovedShop: true,
  });

  let data: {
    categories: Awaited<ReturnType<typeof listCategories>>["categories"];
    summary: Awaited<ReturnType<typeof getShopInventoryDashboard>>;
    inventory: Awaited<ReturnType<typeof listShopInventory>>;
    master: Awaited<ReturnType<typeof listMasterCatalogueForShop>>;
    movements: Awaited<ReturnType<typeof listShopStockMovements>>;
    reservations: Awaited<ReturnType<typeof listShopReservations>>;
  } | null = null;

  try {
    const [catRes, summary, inventory, master, movements, reservations] = await Promise.all([
      listCategories({ includeInactive: false }),
      getShopInventoryDashboard(context),
      listShopInventory(context, { page: 1, pageSize: 20 }),
      listMasterCatalogueForShop(context, { page: 1, pageSize: 20 }),
      listShopStockMovements(context, { page: 1, pageSize: 20 }),
      listShopReservations(context, { status: "ALL", page: 1, pageSize: 20 }),
    ]);
    data = {
      categories: catRes.categories,
      summary,
      inventory,
      master,
      movements,
      reservations,
    };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <Alert variant="error">
        <AlertTitle>Unable to Load Shop Inventory</AlertTitle>
        <AlertDescription>
          Verify your shop approval status and Phase 15–30 migrations before retrying.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <ShopInventoryClient
      memberRole={context.shopMemberRole ?? "STAFF"}
      categories={data.categories}
      initialSummary={data.summary}
      initialInventory={data.inventory}
      initialMaster={data.master}
      initialMovements={data.movements}
      initialReservations={data.reservations}
    />
  );
}
