"use client";

import Link from "next/link";
import {
  ArrowRight,
  Box,
  Calendar,
  Copy,
  Cpu,
  Eye,
  GitCompare,
  Pencil,
  Store,
  Trash2,
  Zap,
} from "lucide-react";
import { useState } from "react";
import {
  BUILD_WORKFLOW_STATUS_LABELS,
  PC_BUILD_PURPOSE_LABELS,
  type PcBuildPurpose,
} from "@/lib/builder/selection-rules";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { SavedBuildListItemDto } from "@/services/builder.service";
import type { BuildWorkflowStatus } from "@/types/database.types";

function getWorkflowBadgeVariant(
  status: BuildWorkflowStatus,
): "success" | "warning" | "error" | "neutral" {
  switch (status) {
    case "READY_FOR_ENQUIRY":
      return "success";
    case "INCOMPATIBLE":
      return "error";
    case "NEEDS_COMPATIBILITY_REVIEW":
    case "INCOMPLETE":
      return "warning";
    default:
      return "neutral";
  }
}

export function SavedBuildsClient({ initialBuilds }: { initialBuilds: SavedBuildListItemDto[] }) {
  const [builds, setBuilds] = useState(initialBuilds);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  // Rename Dialog State
  const [renameTarget, setRenameTarget] = useState<SavedBuildListItemDto | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

  // Build Comparison Selection State
  const [compareIds, setCompareIds] = useState<string[]>([]);

  function toggleCompareBuild(id: string) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  }

  // Delete Confirmation Dialog State
  const [deleteTarget, setDeleteTarget] = useState<SavedBuildListItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDuplicate(build: SavedBuildListItemDto) {
    setDuplicatingId(build.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/builder/builds/${build.id}/duplicate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: SavedBuildListItemDto;
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to duplicate saved build right now.");
        return;
      }
      setBuilds((prev) => [json.data!, ...prev]);
      setStatusMsg(`Created independent copy "${json.data.name}".`);
    } catch {
      setErrorMsg("Network error while duplicating build.");
    } finally {
      setDuplicatingId(null);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (trimmed.length < 2) {
      setErrorMsg("Build name must be at least 2 characters.");
      return;
    }

    setRenaming(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/builder/builds/${renameTarget.id}/rename`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
        data?: { id: string; name: string; version: number; updatedAt: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Unable to rename build.");
        return;
      }
      setBuilds((prev) =>
        prev.map((b) =>
          b.id === renameTarget.id
            ? {
                ...b,
                name: json.data!.name,
                version: json.data!.version,
                updatedAt: json.data!.updatedAt,
              }
            : b,
        ),
      );
      setStatusMsg(`Renamed build to "${json.data.name}".`);
      setRenameTarget(null);
    } catch {
      setErrorMsg("Network error while renaming build.");
    } finally {
      setRenaming(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/v1/builder/builds/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setErrorMsg("Unable to delete saved build right now.");
        return;
      }
      setBuilds((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setStatusMsg(`Archived "${deleteTarget.name}". Existing enquiry snapshots remain intact.`);
      setDeleteTarget(null);
    } catch {
      setErrorMsg("Network error while archiving build.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            My Saved PC Builds
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Save, inspect, edit, rename, duplicate, or archive your custom configurations. Zero
            component prices or totals exposed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {compareIds.length >= 2 ? (
            <Button variant="secondary" asChild className="min-h-11">
              <Link href={`/compare?tab=builds&buildIds=${compareIds.join(",")}`}>
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                <span>Compare ({compareIds.length}) Builds</span>
              </Link>
            </Button>
          ) : (
            <Button variant="outline" asChild className="min-h-11">
              <Link href="/compare?tab=builds">
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                <span>Compare Builds</span>
              </Link>
            </Button>
          )}
          <Button asChild className="min-h-11">
            <Link href="/builder">
              <span>Start New PC Build</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {statusMsg ? (
        <Alert variant="success">
          <AlertTitle>Build Updated</AlertTitle>
          <AlertDescription>{statusMsg}</AlertDescription>
        </Alert>
      ) : null}

      {errorMsg ? (
        <Alert variant="error">
          <AlertTitle>Build Action Error</AlertTitle>
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {builds.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 p-6 text-center">
            <Cpu className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              You have no saved PC configurations yet. Open the builder to configure and save your
              first custom rig.
            </p>
            <Button asChild className="min-h-11">
              <Link href="/builder">Open Custom PC Builder</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {builds.map((build) => {
            const purposeLabel =
              build.purpose && build.purpose in PC_BUILD_PURPOSE_LABELS
                ? PC_BUILD_PURPOSE_LABELS[build.purpose as PcBuildPurpose]
                : build.purpose;

            return (
              <Card key={build.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(build.id)}
                        onChange={() => toggleCompareBuild(build.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>Compare</span>
                    </label>
                    <Badge variant={getWorkflowBadgeVariant(build.workflowStatus)}>
                      {BUILD_WORKFLOW_STATUS_LABELS[build.workflowStatus]}
                    </Badge>
                    <div className="flex flex-wrap gap-1.5">
                      {purposeLabel ? <Badge variant="primary">{purposeLabel}</Badge> : null}
                      <Badge variant="neutral" className="font-mono">
                        v{build.version}
                      </Badge>
                    </div>
                  </div>
                  <CardTitle className="text-lg">{build.name}</CardTitle>
                  {build.shop ? (
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{build.shop.name}</span>
                    </CardDescription>
                  ) : null}
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-elevated p-3">
                    <div>
                      <p className="text-muted-foreground">Components</p>
                      <p className="font-semibold text-foreground">
                        {build.totalQuantity} units ({build.completedCoreSteps}/
                        {build.totalCoreSteps} Core)
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Recommended PSU</p>
                      <p className="flex items-center gap-1 font-mono font-semibold text-foreground">
                        <Zap className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>{build.recommendedPsuWatts}W+</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      Created {new Date(build.createdAt).toLocaleDateString()}
                    </span>
                    <span>Updated {new Date(build.updatedAt).toLocaleDateString()}</span>
                    <span>Status: {build.buildStatus}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" asChild className="min-h-11">
                      <Link href={`/builder?buildId=${build.id}`}>
                        <span>Open / Edit</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild className="min-h-11">
                      <Link href={`/my-builds/${build.id}`}>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View Details</span>
                      </Link>
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" asChild className="min-h-11 w-full">
                      <Link href={`/my-builds/${build.id}/summary`}>
                        <span>Summary &amp; Enquiry</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild className="min-h-11 w-full">
                      <Link href={`/visualizer?buildId=${build.id}`}>
                        <Box className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>3D Cabinet View</span>
                      </Link>
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={duplicatingId === build.id}
                      onClick={() => void handleDuplicate(build)}
                      className="min-h-11"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Duplicate</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRenameTarget(build);
                        setRenameValue(build.name);
                        setErrorMsg(null);
                      }}
                      className="min-h-11"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rename</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDeleteTarget(build);
                        setErrorMsg(null);
                      }}
                      className="min-h-11 text-error-fg hover:bg-error-bg"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Rename Build Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Saved Build</DialogTitle>
            <DialogDescription>
              Duplicate build names are automatically numbered to keep configurations distinct.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleRenameSubmit(e)} className="space-y-4">
            <Input
              aria-label="New build name"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={140}
              minLength={2}
              required
              placeholder="Enter new configuration name..."
            />
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
                className="min-h-11"
              >
                Cancel
              </Button>
              <Button type="submit" loading={renaming} className="min-h-11">
                Save Name
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Saved Build?</DialogTitle>
            <DialogDescription>
              Archiving &ldquo;{deleteTarget?.name}&rdquo; removes it from your active build list
              while preserving audit logs and snapshots inside any previously submitted enquiries.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="min-h-11"
            >
              Keep Build
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
              className="min-h-11"
            >
              Delete Build
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
