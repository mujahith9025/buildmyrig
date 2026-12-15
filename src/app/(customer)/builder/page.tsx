import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EnquiryAutofillPanel } from "@/components/customer/enquiry-autofill-panel";
import { PcBuilderWorkspace } from "@/components/customer/pc-builder-workspace";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { evaluateBuilderConfiguration } from "@/lib/builder/compatibility";
import { PC_BUILD_PURPOSES, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { uuidSchema } from "@/lib/validation/common";
import { hydrateBuilderWorkspace } from "@/services/builder.service";
import {
  countApprovedMasterComponents,
  listWizardApprovedShops,
} from "@/services/builder-wizard.service";
import {
  getCustomerEnquiryAutofill,
  type CustomerEnquiryAutofillDto,
} from "@/services/profile.service";
import { getPersistedShopSelection } from "@/services/shop-selection.service";

export const dynamic = "force-dynamic";

interface BuilderPageProps {
  searchParams: Promise<{ shop?: string; buildId?: string; purpose?: string; mode?: string }>;
}

export default async function BuilderPage({ searchParams }: BuilderPageProps) {
  const params = await searchParams;
  const requestedShopSlug = params.shop?.trim() || null;
  const parsedBuildId = params.buildId ? uuidSchema.safeParse(params.buildId) : null;
  const buildId = parsedBuildId?.success ? parsedBuildId.data : null;
  const rawPurpose = params.purpose?.trim().toUpperCase() || null;
  const initialPurpose: PcBuildPurpose | null =
    rawPurpose && (PC_BUILD_PURPOSES as readonly string[]).includes(rawPurpose)
      ? (rawPurpose as PcBuildPurpose)
      : null;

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

  const [selection, workspace, approvedShops, totalCatalogueCount] = await Promise.all([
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
    listWizardApprovedShops().catch(() => []),
    countApprovedMasterComponents().catch(() => null),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Custom PC Builder Workspace
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Answer quick build questions step by step, pick hardware by brand visuals and Top 3
          compatibility matches, choose an approved local shop at the final step, and export a
          branded PDF ready for WhatsApp.
        </p>
      </div>

      {selection.clearedReason === "SHOP_UNAVAILABLE" ? (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Requested Shop Unavailable</AlertTitle>
          <AlertDescription>
            The previously requested shop is pending approval or unavailable. You can configure your
            PC below and pick an approved shop at the final step.
          </AlertDescription>
        </Alert>
      ) : null}

      <PcBuilderWorkspace
        initialWorkspace={workspace}
        isCustomerAuthenticated={authContext?.role === "CUSTOMER"}
        approvedShops={approvedShops}
        totalCatalogueCount={totalCatalogueCount}
        initialAutofill={initialAutofill}
        initialPurpose={initialPurpose}
      />

      <EnquiryAutofillPanel initialAutofill={initialAutofill} compact />
    </div>
  );
}
