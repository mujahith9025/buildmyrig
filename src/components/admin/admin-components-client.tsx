"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Plus, Search, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  BULK_IMPORT_RECOMMENDED_CHUNK_SIZE,
  chunkBulkImportItems,
  parseBulkImportInput,
} from "@/lib/validation/catalogue-bulk";
import type { AdminComponentView, PaginatedResult } from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";
import type { ComponentApprovalStatus } from "@/types/database.types";

const APPROVAL_TABS: Array<{ key: ComponentApprovalStatus | "ALL"; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "APPROVED", label: "Approved" },
  { key: "PENDING_APPROVAL", label: "Pending" },
  { key: "REJECTED", label: "Rejected" },
  { key: "ARCHIVED", label: "Archived" },
];

export function AdminComponentsClient({
  initialResult,
  categories,
}: {
  initialResult: PaginatedResult<AdminComponentView>;
  categories: CategoryDto[];
}) {
  const [result, setResult] = useState(initialResult);
  const [approvalStatus, setApprovalStatus] = useState<ComponentApprovalStatus | "ALL">("ALL");
  const [categoryId, setCategoryId] = useState("");
  const [brand, setBrand] = useState("");
  const [q, setQ] = useState("");
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newCategoryId, setNewCategoryId] = useState(categories[0]?.id ?? "");
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newSocket, setNewSocket] = useState("");
  const [newDdr, setNewDdr] = useState("");
  const [newFormFactor, setNewFormFactor] = useState("");
  const [newTdp, setNewTdp] = useState("");
  const [newWattage, setNewWattage] = useState("");
  const [newLengthMm, setNewLengthMm] = useState("");
  const [newHeightMm, setNewHeightMm] = useState("");
  const [newSpecsJson, setNewSpecsJson] = useState("{}");
  const [creating, setCreating] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState("");
  const [bulkMode, setBulkMode] = useState<"SKIP" | "UPDATE">("SKIP");
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    currentBatch: number;
    totalBatches: number;
    totalItems: number;
  } | null>(null);

  async function fetchPage(
    nextPage = 1,
    nextStatus = approvalStatus,
    nextIncomplete = incompleteOnly,
  ) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        approvalStatus: nextStatus,
        page: String(nextPage),
        incompleteOnly: String(nextIncomplete),
      });
      if (categoryId) params.set("categoryId", categoryId);
      if (brand.trim()) params.set("brand", brand.trim());
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/v1/admin/components?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: PaginatedResult<AdminComponentView>;
      };
      if (res.ok && json.ok && json.data) {
        setResult(json.data);
      }
    } catch {
      toast.error("Could not load component catalogue page.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateComponent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    let parsedSpecs: Record<string, unknown>;
    try {
      parsedSpecs = JSON.parse(newSpecsJson) as Record<string, unknown>;
    } catch {
      toast.error("Technical specifications JSON is invalid.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/v1/admin/components", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: newCategoryId,
          brand: newBrand,
          modelName: newModel,
          skuCode: newSku,
          slug:
            newSlug ||
            `${newBrand}-${newModel}`
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, ""),
          socket: newSocket || null,
          ddrGeneration: newDdr || null,
          formFactor: newFormFactor || null,
          tdpWatts: newTdp ? Number(newTdp) : null,
          wattageRating: newWattage ? Number(newWattage) : null,
          lengthMm: newLengthMm ? Number(newLengthMm) : null,
          heightMm: newHeightMm ? Number(newHeightMm) : null,
          specs: parsedSpecs,
          isActive: true,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminComponentView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Component creation failed validation.");
        return;
      }

      setCreateOpen(false);
      toast.success("Master component published.");
      void fetchPage(1);
    } catch {
      toast.error("Network error creating component.");
    } finally {
      setCreating(false);
    }
  }

  async function handleBulkFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setBulkJson(text);
    } catch {
      toast.error("Could not read selected JSON or CSV file.");
    }
  }

  async function handleBulkImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    let parsed: { format: "json" | "csv"; items: Array<Record<string, unknown>> };
    try {
      parsed = parseBulkImportInput(bulkJson);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid JSON or CSV payload.");
      return;
    }

    const batches = chunkBulkImportItems(parsed.items, BULK_IMPORT_RECOMMENDED_CHUNK_SIZE);
    setBulkImporting(true);
    setBulkProgress({
      currentBatch: 0,
      totalBatches: batches.length,
      totalItems: parsed.items.length,
    });

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    let totalFailed = 0;

    try {
      for (let i = 0; i < batches.length; i += 1) {
        setBulkProgress({
          currentBatch: i + 1,
          totalBatches: batches.length,
          totalItems: parsed.items.length,
        });

        const res = await fetch("/api/v1/admin/components/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ onDuplicate: bulkMode, items: batches[i] }),
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: {
            createdCount: number;
            updatedCount: number;
            skippedCount: number;
            failedCount: number;
          };
          error?: { message: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          toast.error(
            `Batch ${i + 1}/${batches.length} failed: ${json.error?.message ?? "Bulk import error."}`,
          );
          return;
        }

        totalCreated += json.data.createdCount;
        totalUpdated += json.data.updatedCount;
        totalSkipped += json.data.skippedCount;
        totalFailed += json.data.failedCount;
      }

      toast.success(
        `Processed ${parsed.items.length} ${parsed.format.toUpperCase()} items across ${batches.length} batch(es): ` +
          `${totalCreated} created, ${totalUpdated} updated, ${totalSkipped} skipped` +
          (totalFailed > 0 ? ` (${totalFailed} failed).` : "."),
      );
      if (totalFailed === 0) {
        setBulkOpen(false);
        setBulkJson("");
      }
      void fetchPage(1);
    } catch {
      toast.error("Network error during bulk import.");
    } finally {
      setBulkImporting(false);
      setBulkProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Master PC Component Catalogue
          </h1>
          <p className="text-sm text-muted-foreground">
            Govern hardware SKUs, structured specs, compatibility readiness, and shop proposals.
            Zero commercial pricing stored.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Bulk Import JSON / CSV</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Bulk Import Curated Components</DialogTitle>
                <DialogDescription>
                  Upload or paste a JSON or CSV feed (auto-batched in 250-item chunks, zero price
                  fields allowed). Every entry is validated against category compatibility schemas.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleBulkImport} className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="bulk-file" className="block text-sm font-medium">
                    Choose JSON or CSV File (optional)
                  </label>
                  <input
                    id="bulk-file"
                    type="file"
                    accept="application/json,.json,text/csv,.csv"
                    onChange={handleBulkFileChange}
                    className="block w-full text-sm text-muted-foreground file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border file:bg-surface-elevated file:px-3 file:text-sm file:font-medium"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="bulk-mode" className="block text-sm font-medium">
                    Existing SKU / Slug Handling
                  </label>
                  <select
                    id="bulk-mode"
                    value={bulkMode}
                    onChange={(e) => setBulkMode(e.target.value as "SKIP" | "UPDATE")}
                    className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
                  >
                    <option value="SKIP">Skip existing SKU/Slug</option>
                    <option value="UPDATE">Update existing SKU/Slug specs</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="bulk-json" className="block text-sm font-medium">
                    JSON or CSV Payload
                  </label>
                  <textarea
                    id="bulk-json"
                    rows={6}
                    required
                    value={bulkJson}
                    onChange={(e) => setBulkJson(e.target.value)}
                    placeholder='JSON {"items":[...]} OR CSV headers: categorySlug,slug,skuCode,brand,modelName,socket,specs'
                    className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-xs"
                  />
                </div>
                {bulkProgress ? (
                  <p className="text-xs font-medium text-muted-foreground tabular-nums">
                    Uploading batch {bulkProgress.currentBatch} of {bulkProgress.totalBatches} (
                    {bulkProgress.totalItems} items)...
                  </p>
                ) : null}
                <Button type="submit" className="w-full" disabled={bulkImporting}>
                  {bulkImporting && bulkProgress
                    ? `Importing batch ${bulkProgress.currentBatch}/${bulkProgress.totalBatches}...`
                    : "Validate & Import Components"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Component</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Master Component</DialogTitle>
                <DialogDescription>
                  Required compatibility and structured category specs are validated before
                  publishing.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateComponent} className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="nc-cat" className="block text-sm font-medium">
                    Category
                  </label>
                  <select
                    id="nc-cat"
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.slug})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    aria-label="Manufacturer brand"
                    required
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="Manufacturer (e.g. AMD)"
                  />
                  <Input
                    aria-label="SKU Code"
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="SKU (e.g. 100-100000910WOF)"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    aria-label="Model name"
                    required
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    placeholder="Model (e.g. Ryzen 7 7800X3D)"
                  />
                  <Input
                    aria-label="Slug"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    placeholder="Slug (auto if blank)"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Input
                    aria-label="Socket"
                    value={newSocket}
                    onChange={(e) => setNewSocket(e.target.value)}
                    placeholder="Socket (AM5)"
                  />
                  <Input
                    aria-label="DDR Generation"
                    value={newDdr}
                    onChange={(e) => setNewDdr(e.target.value)}
                    placeholder="DDR (DDR5)"
                  />
                  <Input
                    aria-label="Form Factor"
                    value={newFormFactor}
                    onChange={(e) => setNewFormFactor(e.target.value)}
                    placeholder="Form Factor (ATX)"
                  />
                  <Input
                    aria-label="TDP Watts"
                    type="number"
                    value={newTdp}
                    onChange={(e) => setNewTdp(e.target.value)}
                    placeholder="TDP W"
                  />
                  <Input
                    aria-label="Wattage Rating"
                    type="number"
                    value={newWattage}
                    onChange={(e) => setNewWattage(e.target.value)}
                    placeholder="PSU Rating W"
                  />
                  <Input
                    aria-label="Length mm"
                    type="number"
                    value={newLengthMm}
                    onChange={(e) => setNewLengthMm(e.target.value)}
                    placeholder="Length mm"
                  />
                  <Input
                    aria-label="Height mm"
                    type="number"
                    value={newHeightMm}
                    onChange={(e) => setNewHeightMm(e.target.value)}
                    placeholder="Height mm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="nc-specs" className="block text-sm font-medium">
                    Category Technical Specs (JSON)
                  </label>
                  <textarea
                    id="nc-specs"
                    rows={4}
                    value={newSpecsJson}
                    onChange={(e) => setNewSpecsJson(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface p-2.5 font-mono text-xs"
                  />
                </div>

                <Button type="submit" className="w-full" loading={creating}>
                  Validate &amp; Publish Component
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Component approval tabs">
        {APPROVAL_TABS.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            variant={approvalStatus === tab.key ? "primary" : "outline"}
            size="sm"
            onClick={() => {
              setApprovalStatus(tab.key);
              void fetchPage(1, tab.key, incompleteOnly);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchPage(1);
        }}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Input
          aria-label="Search model, brand, or SKU"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search model, SKU, brand..."
        />
        <select
          aria-label="Filter by category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Input
          aria-label="Filter by manufacturer"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="Manufacturer (AMD, ASUS...)"
        />
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant={incompleteOnly ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              const next = !incompleteOnly;
              setIncompleteOnly(next);
              void fetchPage(1, approvalStatus, next);
            }}
          >
            Incomplete
          </Button>
          <Button type="submit" loading={loading} className="flex-1">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Filter</span>
          </Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No component records match the active filters.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {result.items.map((comp) => (
            <Card key={comp.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      {comp.brand} {comp.model_name}
                    </CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {comp.category?.name ?? "Category"} &middot; {comp.sku_code}
                    </CardDescription>
                  </div>
                  <StatusBadge
                    status={
                      comp.approval_status === "PENDING_APPROVAL"
                        ? "PENDING_APPROVAL"
                        : comp.approval_status === "APPROVED"
                          ? "APPROVED"
                          : "REJECTED"
                    }
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={comp.compatibilityReadiness.ready ? "success" : "warning"}>
                    {comp.compatibilityReadiness.ready ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>
                      {comp.compatibilityReadiness.ready
                        ? "Compat Attrs Complete"
                        : `Missing: ${comp.compatibilityReadiness.missingAttributes.join(", ")}`}
                    </span>
                  </Badge>
                  <Badge variant={comp.is_active ? "neutral" : "error"}>
                    {comp.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/admin/components/${comp.id}`}>
                    Inspect, Images &amp; Governance
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Page {result.pagination.page} of {result.pagination.totalPages} ({result.pagination.total}{" "}
          records)
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={result.pagination.page <= 1 || loading}
            onClick={() => void fetchPage(result.pagination.page - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={result.pagination.page >= result.pagination.totalPages || loading}
            onClick={() => void fetchPage(result.pagination.page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
