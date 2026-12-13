import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/api/errors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { CustomerAddressInput, ProfileUpdateInput } from "@/lib/validation/auth";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { AccountStatus, AppRole, Database } from "@/types/database.types";

export interface ProfileServiceDeps {
  supabase?: SupabaseClient<Database> | null;
  adminClient?: SupabaseClient<Database> | null;
}

export interface UserProfileDto {
  id: string;
  role: AppRole;
  accountStatus: AccountStatus;
  fullName: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  defaultCity: string | null;
  defaultState: string | null;
  defaultPincode: string | null;
  avatarPath: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAddressDto {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CustomerEnquiryAutofillDto {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  emailVerified: boolean;
  defaultAddress: CustomerAddressDto | null;
  savedAddresses: CustomerAddressDto[];
}

async function resolveClient(deps?: ProfileServiceDeps): Promise<SupabaseClient<Database>> {
  const client = deps?.supabase !== undefined ? deps.supabase : await getSupabaseServerClient();
  if (!client) {
    throw new AppError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase environment variables must be configured to load profile data.",
      503,
    );
  }
  return client;
}

export async function getUserProfile(
  userId: string,
  deps?: ProfileServiceDeps,
): Promise<UserProfileDto> {
  const supabase = await resolveClient(deps);
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, role, account_status, full_name, email, phone, phone_verified_at, email_verified_at, default_city, default_state, default_pincode, avatar_path, created_at, updated_at",
    )
    .eq("id", userId)
    .single();

  if (error || !data) {
    throw new AppError("NOT_FOUND", "User profile was not found.", 404);
  }

  return assertCustomerPricePrivacy<UserProfileDto>({
    id: data.id,
    role: data.role,
    accountStatus: data.account_status,
    fullName: data.full_name,
    email: data.email,
    phone: data.phone,
    emailVerified: Boolean(data.email_verified_at),
    phoneVerified: Boolean(data.phone_verified_at),
    defaultCity: data.default_city,
    defaultState: data.default_state,
    defaultPincode: data.default_pincode,
    avatarPath: data.avatar_path,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  });
}

export async function updateUserProfile(
  userId: string,
  input: ProfileUpdateInput,
  deps?: ProfileServiceDeps,
): Promise<UserProfileDto> {
  const supabase = await resolveClient(deps);

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      phone: input.phone,
      default_city: input.defaultCity ?? null,
      default_state: input.defaultState ?? null,
      default_pincode: input.defaultPincode ?? null,
    })
    .eq("id", userId);

  if (error) {
    throw new AppError("BAD_REQUEST", "Could not update profile fields.", 400);
  }

  return getUserProfile(userId, deps);
}

export async function listCustomerAddresses(
  userId: string,
  deps?: ProfileServiceDeps,
): Promise<CustomerAddressDto[]> {
  const supabase = await resolveClient(deps);
  const { data, error } = await supabase
    .from("customer_addresses")
    .select("id, label, recipient_name, phone, line1, line2, city, state, pincode, is_default")
    .eq("customer_id", userId)
    .is("deleted_at", null)
    .order("is_default", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to retrieve saved addresses.", 500);
  }

  const rows: CustomerAddressDto[] = (data ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    recipientName: row.recipient_name,
    phone: row.phone,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    isDefault: row.is_default,
  }));

  return assertCustomerPricePrivacy(rows);
}

export async function saveCustomerAddress(
  userId: string,
  input: CustomerAddressInput,
  deps?: ProfileServiceDeps,
): Promise<CustomerAddressDto[]> {
  const supabase = await resolveClient(deps);

  if (input.isDefault) {
    await supabase
      .from("customer_addresses")
      .update({ is_default: false })
      .eq("customer_id", userId)
      .is("deleted_at", null);
  }

  if (input.id) {
    const { error } = await supabase
      .from("customer_addresses")
      .update({
        label: input.label,
        recipient_name: input.recipientName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 ?? null,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        is_default: input.isDefault,
      })
      .eq("id", input.id)
      .eq("customer_id", userId);

    if (error) {
      throw new AppError("NOT_FOUND", "Address record not found.", 404);
    }
  } else {
    const { error } = await supabase.from("customer_addresses").insert({
      customer_id: userId,
      label: input.label,
      recipient_name: input.recipientName,
      phone: input.phone,
      line1: input.line1,
      line2: input.line2 ?? null,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      is_default: input.isDefault,
    });

    if (error) {
      throw new AppError("BAD_REQUEST", "Could not save address.", 400);
    }
  }

  return listCustomerAddresses(userId, deps);
}

export async function removeCustomerAddress(
  userId: string,
  addressId: string,
  deps?: ProfileServiceDeps,
): Promise<void> {
  const supabase = await resolveClient(deps);
  const { error } = await supabase
    .from("customer_addresses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", addressId)
    .eq("customer_id", userId);

  if (error) {
    throw new AppError("NOT_FOUND", "Address could not be removed.", 404);
  }
}

/**
 * Task 6: Authorized customer enquiry autofill — strictly scoped to auth.uid() profile + addresses.
 */
export async function getCustomerEnquiryAutofill(
  userId: string,
  deps?: ProfileServiceDeps,
): Promise<CustomerEnquiryAutofillDto> {
  const [profile, addresses] = await Promise.all([
    getUserProfile(userId, deps),
    listCustomerAddresses(userId, deps),
  ]);

  const defaultAddress = addresses.find((item) => item.isDefault) ?? addresses[0] ?? null;

  return assertCustomerPricePrivacy<CustomerEnquiryAutofillDto>({
    userId: profile.id,
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone ?? defaultAddress?.phone ?? null,
    city: profile.defaultCity ?? defaultAddress?.city ?? null,
    state: profile.defaultState ?? defaultAddress?.state ?? null,
    pincode: profile.defaultPincode ?? defaultAddress?.pincode ?? null,
    emailVerified: profile.emailVerified,
    defaultAddress,
    savedAddresses: addresses,
  });
}

export async function deactivateUserAccount(
  userId: string,
  userEmail: string,
  confirmEmail: string,
  deps?: ProfileServiceDeps,
): Promise<void> {
  if (confirmEmail.toLowerCase() !== userEmail.toLowerCase()) {
    throw new AppError("VALIDATION_ERROR", "Confirmation email does not match your account.", 400);
  }

  const supabase = await resolveClient(deps);
  const admin = deps?.adminClient ?? getSupabaseAdminClient();

  const { error } = await admin
    .from("profiles")
    .update({ account_status: "DEACTIVATED" })
    .eq("id", userId);

  if (error) {
    throw new AppError("INTERNAL_ERROR", "Unable to deactivate account.", 500);
  }

  await admin.from("audit_logs").insert({
    actor_user_id: userId,
    actor_role: "CUSTOMER",
    action: "ACCOUNT_DEACTIVATED_BY_USER",
    entity_type: "profiles",
    entity_id: userId,
  });

  await supabase.auth.signOut({ scope: "global" });
}
