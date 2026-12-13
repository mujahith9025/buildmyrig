import { Pc3DVisualizer } from "@/components/three/pc-3d-visualizer";
import { getAuthenticatedContext } from "@/lib/auth/guards";
import { evaluateBuilderConfiguration } from "@/lib/builder/compatibility";
import { uuidSchema } from "@/lib/validation/common";
import {
  hydrateBuilderWorkspace,
  listCustomerSavedBuilds,
  type SavedBuildListItemDto,
} from "@/services/builder.service";

export const dynamic = "force-dynamic";

interface VisualizerPageProps {
  searchParams: Promise<{ buildId?: string; shop?: string }>;
}

export default async function VisualizerPage({ searchParams }: VisualizerPageProps) {
  const params = await searchParams;
  const requestedShopSlug = params.shop?.trim() || null;
  const parsedBuildId = params.buildId ? uuidSchema.safeParse(params.buildId) : null;
  const buildId = parsedBuildId?.success ? parsedBuildId.data : null;

  let authContext = null;
  try {
    authContext = await getAuthenticatedContext();
  } catch {
    authContext = null;
  }

  const [workspace, savedBuilds] = await Promise.all([
    hydrateBuilderWorkspace(authContext, { requestedShopSlug, buildId }).catch(() => ({
      configured: false,
      buildId: null,
      buildName: "Reference PC Configuration",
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
    authContext?.role === "CUSTOMER"
      ? listCustomerSavedBuilds(authContext).catch(() => [] as SavedBuildListItemDto[])
      : Promise.resolve([] as SavedBuildListItemDto[]),
  ]);

  return (
    <Pc3DVisualizer
      buildId={workspace.buildId}
      buildName={workspace.buildName}
      purpose={workspace.purpose}
      items={workspace.items}
      shopName={workspace.selectedShop?.name ?? null}
      savedBuildOptions={savedBuilds.map((b) => ({ id: b.id, name: b.name }))}
    />
  );
}
