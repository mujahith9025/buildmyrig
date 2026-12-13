import { SavedBuildsClient } from "@/components/customer/saved-builds-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listCustomerSavedBuilds } from "@/services/builder.service";

export const dynamic = "force-dynamic";

export default async function MyBuildsPage() {
  const context = await requirePageAccess(["CUSTOMER"], { loginPath: "/login" });

  let builds: Awaited<ReturnType<typeof listCustomerSavedBuilds>> = [];
  try {
    builds = await listCustomerSavedBuilds(context);
  } catch {
    builds = [];
  }

  return <SavedBuildsClient initialBuilds={builds} />;
}
