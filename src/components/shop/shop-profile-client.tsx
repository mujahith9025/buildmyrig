"use client";

import { Eye, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { hasShopPermission } from "@/lib/auth/permissions";
import {
  SHOP_DAY_KEYS,
  SHOP_FULFILLMENT_MODES,
  shopProfileUpdateSchema,
} from "@/lib/validation/shop";
import type { ShopProfileView } from "@/services/shop.service";
import type { BusinessHoursMap, ShopDayKey } from "@/types/database.types";

const DAY_LABELS: Record<ShopDayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

const FULFILLMENT_LABELS: Record<string, string> = {
  LOCAL_PICKUP: "Local Showroom Pickup",
  CITY_DELIVERY: "Same-City Delivery",
  PAN_INDIA: "Pan-India Shipping",
};

export function ShopProfileClient({ initialView }: { initialView: ShopProfileView }) {
  const [view, setView] = useState(initialView);
  const canEdit = hasShopPermission(view.memberRole, "SHOP_PROFILE_EDIT");

  const [name, setName] = useState(view.shop.name);
  const [legalBusinessName, setLegalBusinessName] = useState(view.shop.legal_business_name ?? "");
  const [description, setDescription] = useState(view.shop.description ?? "");
  const [contactEmail, setContactEmail] = useState(view.shop.contact_email);
  const [contactPhone, setContactPhone] = useState(view.shop.contact_phone);
  const [whatsappNumber, setWhatsappNumber] = useState(view.shop.whatsapp_number);
  const [addressLine1, setAddressLine1] = useState(view.shop.address_line1);
  const [city, setCity] = useState(view.shop.city);
  const [state, setState] = useState(view.shop.state);
  const [pincode, setPincode] = useState(view.shop.pincode);
  const [latitude, setLatitude] = useState(
    view.shop.latitude !== null ? String(view.shop.latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    view.shop.longitude !== null ? String(view.shop.longitude) : "",
  );
  const [serviceAreasText, setServiceAreasText] = useState(view.shop.service_areas.join(", "));
  const [fulfillmentModes, setFulfillmentModes] = useState<string[]>(
    view.shop.fulfillment_modes.length > 0 ? view.shop.fulfillment_modes : ["LOCAL_PICKUP"],
  );
  const [businessHours, setBusinessHours] = useState<BusinessHoursMap>(
    view.shop.business_hours ?? {},
  );
  const [whatsappGreeting, setWhatsappGreeting] = useState(view.shop.whatsapp_greeting ?? "");

  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"logo" | "banner" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleFulfillment(mode: string) {
    setFulfillmentModes((prev) =>
      prev.includes(mode) ? prev.filter((item) => item !== mode) : [...prev, mode],
    );
  }

  function updateDayHours(
    day: ShopDayKey,
    patch: Partial<{ open: string; close: string; closed: boolean }>,
  ) {
    setBusinessHours((prev) => {
      const current = prev[day] ?? { open: "10:00", close: "20:00", closed: false };
      return {
        ...prev,
        [day]: { ...current, ...patch },
      };
    });
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) return;
    setErrorMsg(null);

    const serviceAreas = serviceAreasText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    const parsed = shopProfileUpdateSchema.safeParse({
      name,
      legalBusinessName,
      description,
      contactEmail,
      contactPhone,
      whatsappNumber,
      addressLine1,
      city,
      state,
      pincode,
      latitude: latitude.trim() ? Number(latitude) : null,
      longitude: longitude.trim() ? Number(longitude) : null,
      serviceAreas,
      fulfillmentModes,
      businessHours,
      whatsappGreeting,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Check shop profile fields.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/v1/shop/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: ShopProfileView;
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Could not save shop profile.");
        return;
      }

      setView(json.data);
      toast.success("Shop profile updated.");
    } catch {
      setErrorMsg("Network error while saving shop profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMediaUpload(assetType: "logo" | "banner", file: File | undefined) {
    if (!file || !canEdit) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are permitted.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image file size must not exceed 2 MB.");
      return;
    }

    const body = new FormData();
    body.set("assetType", assetType);
    body.set("file", file);

    setUploadingKind(assetType);
    try {
      const res = await fetch("/api/v1/shop/profile/assets", {
        method: "POST",
        body,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { objectPath: string; publicUrl: string | null };
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error?.message ?? "Failed to upload shop image.");
        return;
      }

      setView((prev) => ({
        ...prev,
        ...(assetType === "logo"
          ? { logoUrl: json.data!.publicUrl }
          : { bannerUrl: json.data!.publicUrl }),
        shop: {
          ...prev.shop,
          ...(assetType === "logo"
            ? { logo_path: json.data!.objectPath }
            : { banner_path: json.data!.objectPath }),
        },
      }));
      toast.success(`Shop ${assetType} updated.`);
    } catch {
      toast.error("Network error uploading shop asset.");
    } finally {
      setUploadingKind(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={view.shop.approval_status} />
            <Badge variant={view.shop.is_active ? "success" : "warning"}>
              {view.shop.is_active ? "Active" : "Inactive"}
            </Badge>
            <Badge variant="neutral">Role: {view.memberRole}</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shop Profile &amp; Media
          </h1>
          <p className="text-sm text-muted-foreground">
            Public Slug: <code className="font-mono">/shops/{view.shop.slug}</code> &middot;
            Ownership and approval fields are governed server-side and read-only.
          </p>
        </div>

        <Dialog>
          <DialogTrigger asChild>
            <Button type="button" variant="outline">
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Preview Customer View</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{name || view.shop.name}</DialogTitle>
              <DialogDescription>
                Customer-visible public summary (private notes, pricing, and staff records are never
                exposed).
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 space-y-3 text-sm">
              <p className="text-muted-foreground">
                {description || "No business description added yet."}
              </p>
              <div className="rounded-lg border border-border bg-surface-elevated p-3 text-xs">
                <p>
                  <strong>Location:</strong> {addressLine1}, {city}, {state} {pincode}
                </p>
                <p className="mt-1">
                  <strong>WhatsApp:</strong> <span className="font-mono">{whatsappNumber}</span>
                </p>
                <p className="mt-1">
                  <strong>Fulfillment:</strong>{" "}
                  {fulfillmentModes.map((m) => FULFILLMENT_LABELS[m] ?? m).join(", ")}
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {!canEdit ? (
        <Alert variant="warning">
          <AlertTitle>Read-Only View for {view.memberRole} Role</AlertTitle>
          <AlertDescription>
            Only the shop Owner or Manager can modify shop details or upload media assets.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Shop Logo &amp; Banner Storage</CardTitle>
          <CardDescription>
            Accepts JPEG, PNG, or WebP up to 2 MB (`shop-assets` tenant-scoped storage).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-border bg-surface-elevated p-4">
            <p className="text-sm font-medium">Shop Logo (1:1)</p>
            <p className="truncate font-mono text-xs text-muted-foreground">
              {view.shop.logo_path ?? "No logo uploaded"}
            </p>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium hover:bg-surface-elevated">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploadingKind === "logo" ? "Uploading..." : "Upload Logo"}</span>
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                disabled={!canEdit || uploadingKind !== null}
                onChange={(e) => void handleMediaUpload("logo", e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-surface-elevated p-4">
            <p className="text-sm font-medium">Shop Banner (16:6)</p>
            <p className="truncate font-mono text-xs text-muted-foreground">
              {view.shop.banner_path ?? "No banner uploaded"}
            </p>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium hover:bg-surface-elevated">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploadingKind === "banner" ? "Uploading..." : "Upload Banner"}</span>
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                disabled={!canEdit || uploadingKind !== null}
                onChange={(e) => void handleMediaUpload("banner", e.target.files?.[0])}
              />
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Business, Contact &amp; Operating Hours</CardTitle>
          <CardDescription>
            Validated server-side via Zod and PostgreSQL tenant RLS.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMsg ? (
            <Alert variant="error">
              <AlertTitle>Profile Validation Issue</AlertTitle>
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="sp-name" className="block text-sm font-medium">
                  Shop Display Name
                </label>
                <Input
                  id="sp-name"
                  disabled={!canEdit}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-legal" className="block text-sm font-medium">
                  Legal Business Name
                </label>
                <Input
                  id="sp-legal"
                  disabled={!canEdit}
                  value={legalBusinessName}
                  onChange={(e) => setLegalBusinessName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sp-desc" className="block text-sm font-medium">
                Business Description
              </label>
              <textarea
                id="sp-desc"
                rows={3}
                disabled={!canEdit}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-base md:text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="sp-email" className="block text-sm font-medium">
                  Support Email
                </label>
                <Input
                  id="sp-email"
                  type="email"
                  disabled={!canEdit}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-phone" className="block text-sm font-medium">
                  Desk Phone
                </label>
                <Input
                  id="sp-phone"
                  type="tel"
                  disabled={!canEdit}
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-wa" className="block text-sm font-medium">
                  WhatsApp Number (E.164)
                </label>
                <Input
                  id="sp-wa"
                  type="tel"
                  disabled={!canEdit}
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sp-addr" className="block text-sm font-medium">
                Showroom Address
              </label>
              <Input
                id="sp-addr"
                disabled={!canEdit}
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="sp-city" className="block text-sm font-medium">
                  City
                </label>
                <Input
                  id="sp-city"
                  disabled={!canEdit}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-state" className="block text-sm font-medium">
                  State
                </label>
                <Input
                  id="sp-state"
                  disabled={!canEdit}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-pin" className="block text-sm font-medium">
                  Postal / PIN Code
                </label>
                <Input
                  id="sp-pin"
                  disabled={!canEdit}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="sp-lat" className="block text-sm font-medium">
                  Latitude (Optional)
                </label>
                <Input
                  id="sp-lat"
                  disabled={!canEdit}
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="12.971599"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sp-lng" className="block text-sm font-medium">
                  Longitude (Optional)
                </label>
                <Input
                  id="sp-lng"
                  disabled={!canEdit}
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="77.594566"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sp-areas" className="block text-sm font-medium">
                Service Areas (comma-separated cities/localities)
              </label>
              <Input
                id="sp-areas"
                disabled={!canEdit}
                value={serviceAreasText}
                onChange={(e) => setServiceAreasText(e.target.value)}
                placeholder="Bengaluru, Mysuru, Karnataka"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Fulfillment Modes</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SHOP_FULFILLMENT_MODES.map((mode) => (
                  <label
                    key={mode}
                    className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={fulfillmentModes.includes(mode)}
                      onChange={() => toggleFulfillment(mode)}
                      className="h-5 w-5 accent-primary"
                    />
                    <span>{FULFILLMENT_LABELS[mode]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2">
              <p className="text-sm font-medium">Weekly Operating Hours</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SHOP_DAY_KEYS.map((day) => {
                  const hours = businessHours[day] ?? {
                    open: "10:00",
                    close: "20:00",
                    closed: false,
                  };
                  return (
                    <div
                      key={day}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-elevated p-2.5 text-xs"
                    >
                      <span className="w-20 font-semibold">{DAY_LABELS[day]}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} opening time`}
                          disabled={!canEdit || hours.closed}
                          value={hours.open}
                          onChange={(e) => updateDayHours(day, { open: e.target.value })}
                          className="min-h-11 rounded border border-border bg-surface px-2 text-base md:text-xs"
                        />
                        <span>to</span>
                        <input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} closing time`}
                          disabled={!canEdit || hours.closed}
                          value={hours.close}
                          onChange={(e) => updateDayHours(day, { close: e.target.value })}
                          className="min-h-11 rounded border border-border bg-surface px-2 text-base md:text-xs"
                        />
                      </div>
                      <label className="flex min-h-11 cursor-pointer items-center gap-1.5">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={hours.closed}
                          onChange={(e) => updateDayHours(day, { closed: e.target.checked })}
                          className="h-4 w-4 accent-primary"
                        />
                        <span>Closed</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sp-greeting" className="block text-sm font-medium">
                Public WhatsApp Greeting Note (Optional)
              </label>
              <Input
                id="sp-greeting"
                disabled={!canEdit}
                value={whatsappGreeting}
                onChange={(e) => setWhatsappGreeting(e.target.value)}
                placeholder="Share your custom PC usage and timeline on WhatsApp."
              />
            </div>

            {canEdit ? (
              <Button type="submit" loading={saving}>
                Save Shop Profile
              </Button>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
