"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Star, Trash2, Upload, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminComponentView } from "@/services/catalogue.service";
import type { CategoryDto } from "@/services/category.service";

export function AdminComponentDetailClient({
  initialComponent,
  categories,
}: {
  initialComponent: AdminComponentView;
  categories: CategoryDto[];
}) {
  const [comp, setComp] = useState(initialComponent);
  const [categoryId, setCategoryId] = useState(comp.category_id);
  const [brand, setBrand] = useState(comp.brand);
  const [modelName, setModelName] = useState(comp.model_name);
  const [skuCode, setSkuCode] = useState(comp.sku_code);
  const [slug, setSlug] = useState(comp.slug);
  const [shortSpec, setShortSpec] = useState(comp.short_spec_summary ?? "");
  const [description, setDescription] = useState(comp.description ?? "");
  const [socket, setSocket] = useState(comp.socket ?? "");
  const [ddrGeneration, setDdrGeneration] = useState(comp.ddr_generation ?? "");
  const [formFactor, setFormFactor] = useState(comp.form_factor ?? "");
  const [tdpWatts, setTdpWatts] = useState(comp.tdp_watts !== null ? String(comp.tdp_watts) : "");
  const [wattageRating, setWattageRating] = useState(
    comp.wattage_rating !== null ? String(comp.wattage_rating) : "",
  );
  const [lengthMm, setLengthMm] = useState(comp.length_mm !== null ? String(comp.length_mm) : "");
  const [heightMm, setHeightMm] = useState(comp.height_mm !== null ? String(comp.height_mm) : "");
  const [specsJson, setSpecsJson] = useState(JSON.stringify(comp.specs ?? {}, null, 2));
  const [rejectReason, setRejectReason] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    let parsedSpecs: Record<string, unknown>;
    try {
      parsedSpecs = JSON.parse(specsJson) as Record<string, unknown>;
    } catch {
      toast.error("Specs JSON is invalid.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/components/${comp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId,
          brand,
          modelName,
          skuCode,
          slug,
          shortSpecSummary: shortSpec || null,
          description: description || null,
          socket: socket || null,
          ddrGeneration: ddrGeneration || null,
          formFactor: formFactor || null,
          tdpWatts: tdpWatts ? Number(tdpWatts) : null,
          wattageRating: wattageRating ? Number(wattageRating) : null,
          lengthMm: lengthMm ? Number(lengthMm) : null,
          heightMm: heightMm ? Number(heightMm) : null,
          specs: parsedSpecs,
          isActive: comp.is_active,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminComponentView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Update failed validation.");
        return;
      }
      setComp(json.data);
      toast.success("Component specs updated.");
    } catch {
      toast.error("Network error saving component.");
    } finally {
      setSaving(false);
    }
  }

  async function handleGovernance(
    action: "APPROVE" | "REJECT" | "ARCHIVE" | "ACTIVATE" | "DEACTIVATE",
  ) {
    try {
      const res = await fetch(`/api/v1/admin/components/${comp.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: rejectReason || undefined }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminComponentView;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Governance action failed.");
        return;
      }
      setComp(json.data);
      toast.success(`Component action ${action} completed.`);
    } catch {
      toast.error("Network error applying action.");
    }
  }

  async function handleUploadImage(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    form.set("altText", `${brand} ${modelName}`);
    try {
      const res = await fetch(`/api/v1/admin/components/${comp.id}/images`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AdminComponentView["images"];
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Image upload failed.");
        return;
      }
      setComp((prev) => ({ ...prev, images: json.data! }));
      toast.success("Image uploaded.");
    } catch {
      toast.error("Network error uploading image.");
    }
  }

  async function handleSetPrimary(imageId: string) {
    const res = await fetch(`/api/v1/admin/components/${comp.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId }),
    });
    const json = (await res.json()) as { ok: boolean; data?: AdminComponentView["images"] };
    if (res.ok && json.ok && json.data) {
      setComp((prev) => ({ ...prev, images: json.data! }));
      toast.success("Primary image updated.");
    }
  }

  async function handleRemoveImage(imageId: string) {
    const res = await fetch(`/api/v1/admin/components/${comp.id}/images`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId }),
    });
    const json = (await res.json()) as { ok: boolean; data?: AdminComponentView["images"] };
    if (res.ok && json.ok && json.data) {
      setComp((prev) => ({ ...prev, images: json.data! }));
      toast.success("Image removed.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/admin/components">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Master Catalogue</span>
          </Link>
        </Button>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {comp.brand} {comp.model_name}
          </h1>
          <Badge variant={comp.approval_status === "APPROVED" ? "success" : "warning"}>
            {comp.approval_status}
          </Badge>
        </div>
        <p className="font-mono text-xs text-muted-foreground">SKU: {comp.sku_code}</p>
      </div>

      {!comp.compatibilityReadiness.ready ? (
        <Alert variant="warning">
          <AlertTitle>Incomplete Compatibility Attributes</AlertTitle>
          <AlertDescription>
            Required attributes missing for the compatibility/PSU engine:{" "}
            <span className="font-mono">
              {comp.compatibilityReadiness.missingAttributes.join(", ")}
            </span>
            . Publishing/approval requires completing these fields.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Component Image Gallery</CardTitle>
          <CardDescription>
            Supports JPEG, PNG, and WebP up to 2 MB (`component-images` bucket).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium hover:bg-surface-elevated">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload Component Image</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void handleUploadImage(e.target.files?.[0])}
            />
          </label>
          {comp.images.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {comp.images.map((img) => (
                <div
                  key={img.id}
                  className="rounded-lg border border-border bg-surface-elevated p-3 text-xs"
                >
                  <p className="truncate font-mono">{img.storage_path}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={img.is_primary ? "primary" : "outline"}
                      onClick={() => void handleSetPrimary(img.id)}
                    >
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{img.is_primary ? "Primary" : "Make Primary"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label="Remove component image"
                      onClick={() => void handleRemoveImage(img.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-error-fg" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Metadata &amp; Structured Technical Specifications</CardTitle>
          <CardDescription>
            Zero pricing fields permitted in master catalogue records.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                aria-label="Category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base md:text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                aria-label="SKU Code"
                value={skuCode}
                onChange={(e) => setSkuCode(e.target.value)}
              />
              <Input aria-label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} />
              <Input
                aria-label="Model Name"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
              <Input aria-label="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
              <Input
                aria-label="Short Spec Summary"
                value={shortSpec}
                onChange={(e) => setShortSpec(e.target.value)}
                placeholder="Short spec summary"
              />
            </div>

            <textarea
              aria-label="Description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface p-3 text-base md:text-sm"
              placeholder="Component description"
            />

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Input
                aria-label="Socket"
                value={socket}
                onChange={(e) => setSocket(e.target.value)}
                placeholder="Socket"
              />
              <Input
                aria-label="DDR Generation"
                value={ddrGeneration}
                onChange={(e) => setDdrGeneration(e.target.value)}
                placeholder="DDR"
              />
              <Input
                aria-label="Form Factor"
                value={formFactor}
                onChange={(e) => setFormFactor(e.target.value)}
                placeholder="Form Factor"
              />
              <Input
                aria-label="TDP Watts"
                type="number"
                value={tdpWatts}
                onChange={(e) => setTdpWatts(e.target.value)}
                placeholder="TDP W"
              />
              <Input
                aria-label="Wattage Rating"
                type="number"
                value={wattageRating}
                onChange={(e) => setWattageRating(e.target.value)}
                placeholder="Wattage W"
              />
              <Input
                aria-label="Length mm"
                type="number"
                value={lengthMm}
                onChange={(e) => setLengthMm(e.target.value)}
                placeholder="Length mm"
              />
              <Input
                aria-label="Height mm"
                type="number"
                value={heightMm}
                onChange={(e) => setHeightMm(e.target.value)}
                placeholder="Height mm"
              />
            </div>

            <textarea
              aria-label="Structured technical specifications JSON"
              rows={6}
              value={specsJson}
              onChange={(e) => setSpecsJson(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-xs"
            />

            <Button type="submit" loading={saving}>
              Save Technical Specifications
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Catalogue Approval &amp; Lifecycle Governance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            aria-label="Rejection or governance note"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason required when rejecting a proposed SKU..."
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="accent" onClick={() => void handleGovernance("APPROVE")}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Approve &amp; Publish</span>
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleGovernance("REJECT")}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Reject</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleGovernance(comp.is_active ? "DEACTIVATE" : "ACTIVATE")}
            >
              {comp.is_active ? "Deactivate" : "Activate"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleGovernance("ARCHIVE")}
            >
              Archive SKU
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
