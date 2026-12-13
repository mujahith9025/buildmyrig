"use client";

import { Edit, Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import type { CategoryDto } from "@/services/category.service";

export function AdminCategoriesClient({ initialCategories }: { initialCategories: CategoryDto[] }) {
  const [categories, setCategories] = useState(initialCategories);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);

  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isRequired, setIsRequired] = useState(false);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [maxQuantity, setMaxQuantity] = useState("1");
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditing(null);
    setSlug("");
    setName("");
    setDescription("");
    setDisplayOrder(String(categories.length + 1));
    setIsRequired(false);
    setAllowMultiple(false);
    setMaxQuantity("1");
    setModalOpen(true);
  }

  function openEdit(cat: CategoryDto) {
    setEditing(cat);
    setSlug(cat.slug);
    setName(cat.name);
    setDescription(cat.description ?? "");
    setDisplayOrder(String(cat.display_order));
    setIsRequired(cat.is_required_in_build);
    setAllowMultiple(cat.allow_multiple);
    setMaxQuantity(String(cat.max_quantity));
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const endpoint = editing
        ? `/api/v1/admin/categories/${editing.id}`
        : "/api/v1/admin/categories";
      const method = editing ? "PATCH" : "POST";

      const payload = {
        ...(editing ? {} : { slug }),
        name,
        description: description || null,
        displayOrder: Number(displayOrder),
        isRequiredInBuild: isRequired,
        allowMultiple,
        maxQuantity: Number(maxQuantity),
      };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: CategoryDto;
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Unable to save category.");
        return;
      }

      if (editing) {
        setCategories((prev) =>
          prev
            .map((c) => (c.id === editing.id ? json.data! : c))
            .sort((a, b) => a.display_order - b.display_order),
        );
      } else {
        setCategories((prev) =>
          [...prev, json.data!].sort((a, b) => a.display_order - b.display_order),
        );
      }
      setModalOpen(false);
      toast.success(editing ? "Category updated." : "Category created.");
    } catch {
      toast.error("Network error saving category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(cat: CategoryDto, nextActive: boolean) {
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = (await res.json()) as { ok: boolean; data?: CategoryDto };
      if (res.ok && json.ok && json.data) {
        setCategories((prev) => prev.map((c) => (c.id === cat.id ? json.data! : c)));
        toast.success(`Category ${nextActive ? "activated" : "deactivated"}.`);
      }
    } catch {
      toast.error("Failed to update category status.");
    }
  }

  async function handleDelete(cat: CategoryDto) {
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}`, { method: "DELETE" });
      const json = (await res.json()) as { ok: boolean; error?: { message: string } };
      if (!res.ok || !json.ok) {
        toast.error(
          json.error?.message ?? "Category cannot be deleted while components depend on it.",
        );
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast.success("Category removed.");
    } catch {
      toast.error("Network error deleting category.");
    }
  }

  async function handleUploadImage(cat: CategoryDto, file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}/image`, {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: CategoryDto;
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Image upload failed.");
        return;
      }
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? json.data! : c)));
      toast.success("Category image updated.");
    } catch {
      toast.error("Network error uploading category image.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Component Category Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage all 19 hardware and peripheral categories, display order, images, and builder
            rules.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Category</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    #{cat.display_order} &middot; {cat.name}
                  </CardTitle>
                  <CardDescription className="font-mono text-xs">{cat.slug}</CardDescription>
                </div>
                <Switch
                  aria-label={`Toggle active status for ${cat.name}`}
                  checked={cat.is_active}
                  onCheckedChange={(checked) => void handleToggleActive(cat, checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {cat.description ? <p className="text-muted-foreground">{cat.description}</p> : null}
              <div className="flex flex-wrap gap-1.5">
                <Badge variant={cat.is_required_in_build ? "primary" : "neutral"}>
                  {cat.is_required_in_build ? "Required Slot" : "Optional Slot"}
                </Badge>
                <Badge variant="neutral">Max Qty: {cat.max_quantity}</Badge>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                  <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-surface-elevated">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Image</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleUploadImage(cat, e.target.files?.[0])}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Delete ${cat.name}`}
                  onClick={() => void handleDelete(cat)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-error-fg" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : "Add Component Category"}</DialogTitle>
            <DialogDescription>
              Categories with dependent components cannot be deleted; deactivate them safely
              instead.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="mt-3 space-y-3">
            {!editing ? (
              <div className="space-y-1.5">
                <label htmlFor="cat-slug" className="block text-sm font-medium">
                  Slug
                </label>
                <Input
                  id="cat-slug"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="capture-card"
                />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label htmlFor="cat-name" className="block text-sm font-medium">
                Category Name
              </label>
              <Input
                id="cat-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Capture Card"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cat-desc" className="block text-sm font-medium">
                Description
              </label>
              <Input
                id="cat-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="cat-order" className="block text-sm font-medium">
                  Display Order
                </label>
                <Input
                  id="cat-order"
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cat-maxq" className="block text-sm font-medium">
                  Max Quantity
                </label>
                <Input
                  id="cat-maxq"
                  type="number"
                  min={1}
                  max={24}
                  value={maxQuantity}
                  onChange={(e) => setMaxQuantity(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isRequired}
                  onChange={(e) => setIsRequired(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Required Build Slot</span>
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={allowMultiple}
                  onChange={(e) => setAllowMultiple(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Allow Multiple</span>
              </label>
            </div>
            <Button type="submit" className="w-full" loading={saving}>
              {editing ? "Save Category Changes" : "Create Category"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
