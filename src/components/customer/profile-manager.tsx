"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LogoutButton } from "@/components/shared/logout-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { customerAddressSchema, profileUpdateSchema } from "@/lib/validation/auth";
import type { CustomerAddressDto, UserProfileDto } from "@/services/profile.service";

interface ProfileManagerProps {
  initialProfile: UserProfileDto;
  initialAddresses: CustomerAddressDto[];
}

export function ProfileManager({ initialProfile, initialAddresses }: ProfileManagerProps) {
  const [profile, setProfile] = useState<UserProfileDto>(initialProfile);
  const [addresses, setAddresses] = useState<CustomerAddressDto[]>(initialAddresses);

  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [phone, setPhone] = useState(initialProfile.phone ?? "");
  const [defaultCity, setDefaultCity] = useState(initialProfile.defaultCity ?? "");
  const [defaultState, setDefaultState] = useState(initialProfile.defaultState ?? "");
  const [defaultPincode, setDefaultPincode] = useState(initialProfile.defaultPincode ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrRecipient, setAddrRecipient] = useState(initialProfile.fullName);
  const [addrPhone, setAddrPhone] = useState(initialProfile.phone ?? "");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState(initialProfile.defaultCity ?? "");
  const [addrState, setAddrState] = useState(initialProfile.defaultState ?? "");
  const [addrPincode, setAddrPincode] = useState(initialProfile.defaultPincode ?? "");
  const [savingAddr, setSavingAddr] = useState(false);

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);

    const parsed = profileUpdateSchema.safeParse({
      fullName,
      phone,
      defaultCity,
      defaultState,
      defaultPincode,
    });
    if (!parsed.success) {
      setProfileError(parsed.error.issues[0]?.message ?? "Check your profile details.");
      return;
    }

    setSavingProfile(true);
    try {
      const response = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        data?: UserProfileDto;
        error?: { message: string };
      };
      if (!response.ok || !payload.ok || !payload.data) {
        setProfileError(payload.error?.message ?? "Could not save profile.");
        return;
      }
      setProfile(payload.data);
      toast.success("Profile updated.");
    } catch {
      setProfileError("Network error while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = customerAddressSchema.safeParse({
      label: addrLabel,
      recipientName: addrRecipient,
      phone: addrPhone,
      line1: addrLine1,
      city: addrCity,
      state: addrState,
      pincode: addrPincode,
      isDefault: addresses.length === 0,
    });

    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check address fields.");
      return;
    }

    setSavingAddr(true);
    try {
      const response = await fetch("/api/v1/profile/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        data?: CustomerAddressDto[];
        error?: { message: string };
      };
      if (!response.ok || !payload.ok || !payload.data) {
        toast.error(payload.error?.message ?? "Failed to save address.");
        return;
      }
      setAddresses(payload.data);
      setAddrLine1("");
      toast.success("Address saved for enquiry autofill.");
    } catch {
      toast.error("Network error while saving address.");
    } finally {
      setSavingAddr(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    try {
      const response = await fetch(`/api/v1/profile/addresses/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        toast.error("Could not remove address.");
        return;
      }
      setAddresses((prev) => prev.filter((item) => item.id !== id));
      toast.success("Address removed.");
    } catch {
      toast.error("Network error while removing address.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Customer Profile
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage verified contact details used to autofill custom PC enquiries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/account/settings">Account Settings</Link>
          </Button>
          <LogoutButton redirectTo="/login" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Identity &amp; Account Metadata</CardTitle>
          <CardDescription>
            Role and account status are strictly governed server-side.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-xs text-muted-foreground">User ID</p>
            <p className="mt-1 truncate font-mono text-xs">{profile.id}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-xs text-muted-foreground">Primary Email</p>
            <p className="mt-1 truncate font-medium">{profile.email}</p>
            <Badge variant={profile.emailVerified ? "success" : "warning"} className="mt-1.5">
              {profile.emailVerified ? "Email Verified" : "Verification Pending"}
            </Badge>
          </div>
          <div className="rounded-lg border border-border bg-surface-elevated p-3">
            <p className="text-xs text-muted-foreground">Account Status &amp; Dates</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant={profile.accountStatus === "ACTIVE" ? "success" : "error"}>
                {profile.accountStatus}
              </Badge>
              <span className="text-xs text-muted-foreground">{profile.role}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Updated {new Date(profile.updatedAt).toLocaleDateString()}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Personal &amp; Autofill Defaults</CardTitle>
          <CardDescription>
            Changes sync immediately to new PC build enquiries you prepare.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {profileError ? (
            <Alert variant="error">
              <AlertTitle>Profile Update Error</AlertTitle>
              <AlertDescription>{profileError}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="prof-fullname" className="block text-sm font-medium">
                  Full Name
                </label>
                <Input
                  id="prof-fullname"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-phone" className="block text-sm font-medium">
                  Phone / WhatsApp Number
                </label>
                <Input
                  id="prof-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="prof-city" className="block text-sm font-medium">
                  Default City
                </label>
                <Input
                  id="prof-city"
                  value={defaultCity}
                  onChange={(e) => setDefaultCity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-state" className="block text-sm font-medium">
                  Default State
                </label>
                <Input
                  id="prof-state"
                  value={defaultState}
                  onChange={(e) => setDefaultState(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prof-pincode" className="block text-sm font-medium">
                  PIN Code
                </label>
                <Input
                  id="prof-pincode"
                  value={defaultPincode}
                  onChange={(e) => setDefaultPincode(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" loading={savingProfile}>
              Save Profile Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved Addresses</CardTitle>
          <CardDescription>
            Store local delivery/pickup addresses for quick selection during enquiry submission.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {addresses.length > 0 ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {addresses.map((addr) => (
                <li
                  key={addr.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-elevated p-3.5 text-sm"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{addr.label}</span>
                      {addr.isDefault ? <Badge variant="primary">Default</Badge> : null}
                    </div>
                    <p className="text-secondary-foreground">{addr.recipientName}</p>
                    <p className="text-xs text-muted-foreground">
                      {addr.line1}, {addr.city}, {addr.state} {addr.pincode}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{addr.phone}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${addr.label} address`}
                    onClick={() => handleDeleteAddress(addr.id)}
                  >
                    <Trash2 className="h-4 w-4 text-error-fg" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No saved addresses yet.</p>
          )}

          <form
            onSubmit={handleAddAddress}
            noValidate
            className="space-y-3 border-t border-border pt-4"
          >
            <p className="text-sm font-semibold">Add Saved Address</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                aria-label="Address label"
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home, Studio)"
              />
              <Input
                aria-label="Recipient name"
                value={addrRecipient}
                onChange={(e) => setAddrRecipient(e.target.value)}
                placeholder="Recipient name"
              />
              <Input
                aria-label="Recipient phone"
                type="tel"
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Phone (+91...)"
              />
            </div>
            <Input
              aria-label="Street address"
              value={addrLine1}
              onChange={(e) => setAddrLine1(e.target.value)}
              placeholder="House / Street / Locality"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                aria-label="Address city"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City"
              />
              <Input
                aria-label="Address state"
                value={addrState}
                onChange={(e) => setAddrState(e.target.value)}
                placeholder="State"
              />
              <Input
                aria-label="Address PIN code"
                value={addrPincode}
                onChange={(e) => setAddrPincode(e.target.value)}
                placeholder="PIN Code"
              />
            </div>
            <Button type="submit" variant="secondary" loading={savingAddr}>
              Add Address
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
