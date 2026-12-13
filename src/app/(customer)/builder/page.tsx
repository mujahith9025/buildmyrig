import { BuilderShopContext } from "@/components/customer/builder-shop-context";
import { EnquiryAutofillPanel } from "@/components/customer/enquiry-autofill-panel";
import { PcBuilderWorkspace } from "@/components/customer/pc-builder-workspace";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { evaluateBuilderConfiguration } from "@/lib/builder/compatibility";
import { uuidSchema } from "@/lib/validation/common";
import { hydrateBuilderWorkspace } from "@/services/builder.service";
import {
  getCustomerEnquiryAutofill,
  type CustomerEnquiryAutofillDto,
} from "@/services/profile.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface BuilderPageProps {
  searchParams: Promise<{ shop?: string; buildId?: string }>;
}

export default async function BuilderPage({ searchParams }: BuilderPageProps) {
  const params = await searchParams;
  const requestedShopSlug = params.shop?.trim() || null;
  const parsedBuildId = params.buildId ? uuidSchema.safeParse(params.buildId) : null;
  const buildId = parsedBuildId?.success ? parsedBuildId.data : null;

  let authContext = null;
  let initialAutofill: CustomerEnquiryAutofillDto | null = null;
  try {
    authContext = await getAuthenticatedContext();
    if (authContext.role === "CUSTOMER") {
      initialAutofill = await getCustomerEnquiryAutofill(authContext.userId);
    }
  } catch {
    authContext = null;
  }

  const [selection, workspace] = await Promise.all([
    getPersistedShopSelection({ requestedShopSlug }).catch(() => ({
      configured: false,
      selectedShop: null,
      clearedReason: null,
      switchedFromSlug: null,
      revalidation: null,
      cookiePayload: null,
    })),
    hydrateBuilderWorkspace(authContext, { requestedShopSlug, buildId }).catch(() => ({
      configured: false,
      buildId: null,
      buildName: "Untitled Custom Build",
      buildStatus: "DRAFT" as const,
      purpose: null,
      purposeNotes: null,
      updatedAt: null,
      selectedShop: null,
      categories: [],
      items: [],
      unavailableRemoved: [],
      evaluation: evaluateBuilderConfiguration([], null),
    })),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Custom PC Builder Workspace
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Select hardware category by category against your chosen shop&apos;s live availability,
          verify compatibility &amp; PSU headroom, and save configurations to your account.
        </p>
      </div>

      <BuilderShopContext
        selectedShop={selection.selectedShop}
        requestedShopSlug={requestedShopSlug}
        clearedReason={selection.clearedReason}
        switchedFromSlug={selection.switchedFromSlug}
        revalidation={selection.revalidation}
      />

      <PcBuilderWorkspace
        initialWorkspace={workspace}
        isCustomerAuthenticated={authContext?.role === "CUSTOMER"}
      />

      <EnquiryAutofillPanel initialAutofill={initialAutofill} />
    </div>
  );
}
