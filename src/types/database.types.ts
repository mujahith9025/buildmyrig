export type AppRole = "CUSTOMER" | "SHOP_OWNER" | "SUPER_ADMIN";
export type AccountStatus = "ACTIVE" | "PENDING_VERIFICATION" | "SUSPENDED" | "DEACTIVATED";
export type ShopApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SUSPENDED";
export type ShopMemberRole = "OWNER" | "MANAGER" | "STAFF";
export type InvitationStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
export type StockAvailabilityStatus = "IN_STOCK" | "ON_ORDER" | "OUT_OF_STOCK";
export type ShopItemAvailability =
  "AVAILABLE" | "LIMITED" | "OUT_OF_STOCK" | "TEMPORARILY_UNAVAILABLE" | "DISCONTINUED";
export type ShopStockStatus = "IN_STOCK" | "LOW_STOCK" | "ON_ORDER" | "OUT_OF_STOCK";
export type StockMovementType =
  | "INITIAL_STOCK"
  | "STOCK_RECEIVED"
  | "STOCK_ISSUED"
  | "STOCK_ADJUSTMENT"
  | "STOCK_CORRECTION"
  | "STOCK_RESERVATION"
  | "RESERVATION_RELEASE";
export type StockReservationStatus = "ACTIVE" | "RELEASED" | "EXPIRED" | "CANCELLED" | "CONSUMED";
export type ComponentApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "ARCHIVED";
export type CompatibilityStatus = "COMPATIBLE" | "COMPATIBLE_WITH_WARNINGS" | "INCOMPATIBLE";
export type PcBuildStatus = "DRAFT" | "SAVED" | "SUBMITTED" | "ARCHIVED";
export type BuildWorkflowStatus =
  "DRAFT" | "INCOMPLETE" | "NEEDS_COMPATIBILITY_REVIEW" | "INCOMPATIBLE" | "READY_FOR_ENQUIRY";
export type EnquiryStatus =
  | "NEW"
  | "WHATSAPP_INITIATED"
  | "CONTACTED"
  | "UNDER_DISCUSSION"
  | "QUOTATION_SHARED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED";

export type ReviewModerationStatus =
  "PENDING_MODERATION" | "PUBLISHED" | "REJECTED" | "HIDDEN" | "FLAGGED";

export type ProfileRow = {
  id: string;
  role: AppRole;
  account_status: AccountStatus;
  full_name: string;
  email: string;
  phone: string | null;
  phone_verified_at: string | null;
  email_verified_at: string | null;
  default_city: string | null;
  default_state: string | null;
  default_pincode: string | null;
  avatar_path: string | null;
  accepted_terms_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CustomerAddressRow = {
  id: string;
  customer_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ShopDayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type DayBusinessHours = {
  open: string;
  close: string;
  closed: boolean;
};

export type BusinessHoursMap = Partial<Record<ShopDayKey, DayBusinessHours>>;

export type ShopRow = {
  id: string;
  owner_user_id: string;
  slug: string;
  name: string;
  legal_business_name: string | null;
  gst_or_reg_no: string | null;
  description: string | null;
  logo_path: string | null;
  banner_path: string | null;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  address_line1: string;
  city: string;
  state: string;
  pincode: string;
  service_areas: string[];
  fulfillment_modes: string[];
  business_hours: BusinessHoursMap;
  latitude: number | null;
  longitude: number | null;
  whatsapp_greeting: string | null;
  verification_doc_paths: string[];
  approval_status: ShopApprovalStatus;
  rejection_reason: string | null;
  info_request_note: string | null;
  info_requested_at: string | null;
  suspension_reason: string | null;
  suspended_at: string | null;
  suspended_by_admin_id: string | null;
  reactivated_at: string | null;
  reactivated_by_admin_id: string | null;
  reviewed_by_admin_id: string | null;
  reviewed_at: string | null;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ShopMemberRow = {
  id: string;
  shop_id: string;
  user_id: string;
  member_role: ShopMemberRole;
  is_active: boolean;
  invited_by_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ShopInvitationRow = {
  id: string;
  invitation_type: "NEW_SHOP" | "SHOP_STAFF";
  shop_id: string | null;
  target_email: string;
  intended_shop_name: string | null;
  member_role: ShopMemberRole;
  token_hash: string;
  status: InvitationStatus;
  invited_by_user_id: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
};

export type AuditLogRow = {
  id: string;
  actor_user_id: string | null;
  actor_role: AppRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  ip_hash: string | null;
  created_at: string;
};

export type NotificationRow = {
  id: string;
  user_id: string | null;
  target_role: AppRole | null;
  event_type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  dedupe_key?: string | null;
  destination_url?: string | null;
  metadata?: Record<string, unknown> | null;
  delivery_channel: string;
  email_sent: boolean;
  delivery_note: string | null;
  read_at: string | null;
  created_at: string;
};

export type ComponentCategoryRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_path: string | null;
  icon_key: string | null;
  display_order: number;
  is_required_in_build: boolean;
  allow_multiple: boolean;
  max_quantity: number;
  spec_schema: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ComponentRow = {
  id: string;
  category_id: string;
  slug: string;
  sku_code: string;
  brand: string;
  model_name: string;
  short_spec_summary: string | null;
  description: string | null;
  warranty_text: string | null;
  socket: string | null;
  ddr_generation: string | null;
  form_factor: string | null;
  tdp_watts: number | null;
  peak_watts: number | null;
  wattage_rating: number | null;
  has_igpu: boolean | null;
  length_mm: number | null;
  height_mm: number | null;
  specs: Record<string, unknown>;
  approval_status: ComponentApprovalStatus;
  rejection_reason: string | null;
  submitted_by_shop_id: string | null;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ComponentImageRow = {
  id: string;
  component_id: string;
  storage_path: string;
  alt_text: string | null;
  display_order: number;
  is_primary: boolean;
  width: number | null;
  height: number | null;
  created_at: string;
};

export type ShopComponentRow = {
  id: string;
  shop_id: string;
  component_id: string;
  availability_status: ShopItemAvailability;
  stock_status: ShopStockStatus;
  is_enabled: boolean;
  approval_status: ComponentApprovalStatus;
  shop_sku: string | null;
  lead_time_note: string | null;
  internal_notes: string | null;
  stock_quantity?: number;
  reserved_quantity?: number;
  available_quantity?: number;
  min_stock_threshold?: number;
  max_stock_threshold?: number | null;
  version?: number;
  last_stock_update_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type StockMovementRow = {
  id: string;
  shop_id: string;
  inventory_id: string;
  component_id: string;
  movement_type: StockMovementType;
  quantity: number;
  previous_stock: number;
  new_stock: number;
  previous_reserved: number;
  new_reserved: number;
  reason: string;
  reference_type: string | null;
  reference_id: string | null;
  performed_by: string;
  created_at: string;
};

export type StockReservationRow = {
  id: string;
  shop_id: string;
  inventory_id: string;
  component_id: string;
  enquiry_id: string | null;
  build_reference: string | null;
  reserved_quantity: number;
  status: StockReservationStatus;
  reason: string;
  expires_at: string | null;
  created_by: string;
  released_by: string | null;
  released_at: string | null;
  release_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type ShopComponentCommercialRow = {
  shop_component_id: string;
  shop_id: string;
  currency: string;
  purchase_price_paise: number | null;
  internal_selling_price_paise: number | null;
  target_margin_bps: number | null;
  supplier_note: string | null;
  updated_at: string;
};

export type PcBuildRow = {
  id: string;
  customer_id: string;
  shop_id: string | null;
  name: string;
  purpose: string | null;
  purpose_notes: string | null;
  compatibility_status: CompatibilityStatus;
  compatibility_report: {
    errors: string[];
    warnings: string[];
    missingCategories?: string[];
    engineVersion?: string;
    validatedAt?: string;
    overallOutcome?: "COMPATIBLE" | "INCOMPATIBLE" | "NEEDS_REVIEW";
    psuReport?: import("@/lib/compatibility/types").PsuPowerRecommendation;
    findings?: import("@/lib/compatibility/types").CompatibilityRuleFinding[];
    missingSpecGaps?: string[];
  };
  estimated_load_watts: number;
  recommended_psu_watts: number;
  build_status: PcBuildStatus;
  workflow_status?: BuildWorkflowStatus;
  version?: number;
  duplicated_from_build_id?: string | null;
  customer_requirements?: import("@/lib/validation/build-summary").BuildCustomerRequirements | null;
  prepared_snapshot?: import("@/lib/validation/build-summary").PreparedEnquirySnapshot | null;
  prepared_at?: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PcBuildItemRow = {
  id: string;
  build_id: string;
  category_id: string;
  component_id: string | null;
  quantity: number;
  component_snapshot: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type EnquiryRow = {
  id: string;
  enquiry_no: string;
  idempotency_key: string | null;
  customer_id: string;
  shop_id: string;
  build_id: string | null;
  build_name: string;
  build_hash: string;
  status: EnquiryStatus;
  customer_contact_snapshot: {
    fullName: string;
    phone: string;
    email: string;
    city: string | null;
    pincode: string | null;
  };
  customer_requirements: import("@/lib/validation/build-summary").BuildCustomerRequirements;
  configuration_snapshot: import("@/lib/validation/build-summary").PreparedEnquirySnapshot;
  compatibility_status: CompatibilityStatus;
  estimated_load_watts: number;
  recommended_psu_watts: number;
  submitted_at: string;
  whatsapp_url_generated_at: string | null;
  whatsapp_opened_at: string | null;
  whatsapp_open_count: number;
  customer_confirmed_sent_at?: string | null;
  next_follow_up_at?: string | null;
  last_shop_activity_at?: string | null;
  version?: number;
  quotation_shared_at?: string | null;
  quotation_shared_by?: string | null;
  quotation_ref?: string | null;
  confirmed_at?: string | null;
  confirmed_by?: string | null;
  completed_at?: string | null;
  completed_by?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  reopened_at?: string | null;
  reopened_by?: string | null;
  reopen_reason?: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EnquiryItemRow = {
  id: string;
  enquiry_id: string;
  category_id: string | null;
  category_slug: string;
  category_name: string;
  component_id: string | null;
  sku_code: string;
  brand: string;
  model_name: string;
  quantity: number;
  availability_at_submit: string;
  specs_snapshot: Record<string, unknown>;
  primary_image_url: string | null;
  created_at: string;
};

export type EnquiryStatusHistoryRow = {
  id: string;
  enquiry_id: string;
  from_status: EnquiryStatus | null;
  to_status: EnquiryStatus;
  changed_by_user_id: string;
  change_reason: string | null;
  created_at: string;
};

export type EnquiryActivityRow = {
  id: string;
  enquiry_id: string;
  activity_type: string;
  actor_user_id: string | null;
  actor_role: AppRole | null;
  description: string;
  metadata: Record<string, unknown>;
  visibility_level?: "CUSTOMER_VISIBLE" | "INTERNAL";
  created_at: string;
};

export type EnquiryFollowUpRow = {
  id: string;
  enquiry_id: string;
  shop_id: string;
  assigned_to_user_id: string | null;
  created_by_user_id: string;
  follow_up_type: import("@/lib/validation/follow-up").FollowUpType;
  scheduled_for: string;
  priority: import("@/lib/validation/follow-up").FollowUpPriority;
  status: import("@/lib/validation/follow-up").FollowUpStoredStatus;
  note: string | null;
  outcome_note: string | null;
  completed_at: string | null;
  completed_by_user_id: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type EnquiryInternalNoteRow = {
  id: string;
  enquiry_id: string;
  shop_id: string;
  author_user_id: string;
  author_role: ShopMemberRole;
  note_text: string;
  internal_quote_ref: string | null;
  next_follow_up_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type SavedComparisonRow = {
  id: string;
  customer_id: string;
  comparison_type: "COMPONENTS" | "BUILDS";
  title: string;
  category_slug: string | null;
  item_ids: string[];
  shop_slug: string | null;
  created_at: string;
  updated_at: string;
};

export type RecommendationDecisionRow = {
  id: string;
  customer_id: string;
  build_id: string | null;
  recommendation_key: string;
  rule_code: string;
  suggested_component_id: string | null;
  decision: "ACCEPTED" | "REJECTED";
  created_at: string;
  updated_at: string;
};

export type ShopReviewRow = {
  id: string;
  shop_id: string;
  customer_id: string;
  enquiry_id: string;
  overall_rating: number;
  communication_rating: number | null;
  availability_rating: number | null;
  service_rating: number | null;
  enquiry_handling_rating: number | null;
  title: string | null;
  review_text: string;
  status: ReviewModerationStatus;
  verified_interaction: boolean;
  edit_count: number;
  last_edited_at: string | null;
  moderation_reason: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ShopReviewResponseRow = {
  id: string;
  review_id: string;
  shop_id: string;
  responder_user_id: string;
  response_text: string;
  created_at: string;
  updated_at: string;
};

export type ShopReviewReportRow = {
  id: string;
  review_id: string;
  shop_id: string;
  reporter_user_id: string;
  reporter_role: AppRole;
  reason_category: string;
  details: string;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & { id: string; email: string };
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      customer_addresses: {
        Row: CustomerAddressRow;
        Insert: Partial<CustomerAddressRow> & {
          customer_id: string;
          recipient_name: string;
          phone: string;
          line1: string;
          city: string;
          state: string;
          pincode: string;
        };
        Update: Partial<CustomerAddressRow>;
        Relationships: [];
      };
      shops: {
        Row: ShopRow;
        Insert: Partial<ShopRow> & {
          owner_user_id: string;
          slug: string;
          name: string;
          contact_email: string;
          contact_phone: string;
          whatsapp_number: string;
          address_line1: string;
          city: string;
          state: string;
          pincode: string;
        };
        Update: Partial<ShopRow>;
        Relationships: [];
      };
      shop_members: {
        Row: ShopMemberRow;
        Insert: Partial<ShopMemberRow> & {
          shop_id: string;
          user_id: string;
        };
        Update: Partial<ShopMemberRow>;
        Relationships: [];
      };
      shop_invitations: {
        Row: ShopInvitationRow;
        Insert: Partial<ShopInvitationRow> & {
          invitation_type: "NEW_SHOP" | "SHOP_STAFF";
          target_email: string;
          token_hash: string;
          invited_by_user_id: string;
          expires_at: string;
        };
        Update: Partial<ShopInvitationRow>;
        Relationships: [];
      };
      audit_logs: {
        Row: AuditLogRow;
        Insert: Partial<AuditLogRow> & {
          action: string;
          entity_type: string;
        };
        Update: Partial<AuditLogRow>;
        Relationships: [];
      };
      notifications: {
        Row: NotificationRow;
        Insert: Partial<NotificationRow> & {
          event_type: string;
          title: string;
          body: string;
        };
        Update: Partial<NotificationRow>;
        Relationships: [];
      };
      component_categories: {
        Row: ComponentCategoryRow;
        Insert: Partial<ComponentCategoryRow> & {
          slug: string;
          name: string;
        };
        Update: Partial<ComponentCategoryRow>;
        Relationships: [];
      };
      components: {
        Row: ComponentRow;
        Insert: Partial<ComponentRow> & {
          category_id: string;
          slug: string;
          sku_code: string;
          brand: string;
          model_name: string;
        };
        Update: Partial<ComponentRow>;
        Relationships: [];
      };
      component_images: {
        Row: ComponentImageRow;
        Insert: Partial<ComponentImageRow> & {
          component_id: string;
          storage_path: string;
        };
        Update: Partial<ComponentImageRow>;
        Relationships: [];
      };
      shop_components: {
        Row: ShopComponentRow;
        Insert: Partial<ShopComponentRow> & {
          shop_id: string;
          component_id: string;
        };
        Update: Partial<ShopComponentRow>;
        Relationships: [];
      };
      shop_component_commercials: {
        Row: ShopComponentCommercialRow;
        Insert: Partial<ShopComponentCommercialRow> & {
          shop_component_id: string;
          shop_id: string;
        };
        Update: Partial<ShopComponentCommercialRow>;
        Relationships: [];
      };
      pc_builds: {
        Row: PcBuildRow;
        Insert: Partial<PcBuildRow> & {
          customer_id: string;
          name: string;
        };
        Update: Partial<PcBuildRow>;
        Relationships: [];
      };
      pc_build_items: {
        Row: PcBuildItemRow;
        Insert: Partial<PcBuildItemRow> & {
          build_id: string;
          category_id: string;
          component_snapshot: Record<string, unknown>;
        };
        Update: Partial<PcBuildItemRow>;
        Relationships: [];
      };
      enquiries: {
        Row: EnquiryRow;
        Insert: Partial<EnquiryRow> & {
          enquiry_no: string;
          customer_id: string;
          shop_id: string;
          build_name: string;
          build_hash: string;
          customer_contact_snapshot: EnquiryRow["customer_contact_snapshot"];
          configuration_snapshot: EnquiryRow["configuration_snapshot"];
        };
        Update: Partial<EnquiryRow>;
        Relationships: [];
      };
      enquiry_items: {
        Row: EnquiryItemRow;
        Insert: Partial<EnquiryItemRow> & {
          enquiry_id: string;
          category_slug: string;
          category_name: string;
          sku_code: string;
          brand: string;
          model_name: string;
          availability_at_submit: string;
        };
        Update: Partial<EnquiryItemRow>;
        Relationships: [];
      };
      enquiry_status_history: {
        Row: EnquiryStatusHistoryRow;
        Insert: Partial<EnquiryStatusHistoryRow> & {
          enquiry_id: string;
          to_status: EnquiryStatus;
          changed_by_user_id: string;
        };
        Update: Partial<EnquiryStatusHistoryRow>;
        Relationships: [];
      };
      enquiry_activities: {
        Row: EnquiryActivityRow;
        Insert: Partial<EnquiryActivityRow> & {
          enquiry_id: string;
          activity_type: string;
          description: string;
        };
        Update: Partial<EnquiryActivityRow>;
        Relationships: [];
      };
      enquiry_internal_notes: {
        Row: EnquiryInternalNoteRow;
        Insert: Partial<EnquiryInternalNoteRow> & {
          enquiry_id: string;
          shop_id: string;
          author_user_id: string;
          note_text: string;
        };
        Update: Partial<EnquiryInternalNoteRow>;
        Relationships: [];
      };
      enquiry_follow_ups: {
        Row: EnquiryFollowUpRow;
        Insert: Partial<EnquiryFollowUpRow> & {
          enquiry_id: string;
          shop_id: string;
          created_by_user_id: string;
          follow_up_type: import("@/lib/validation/follow-up").FollowUpType;
          scheduled_for: string;
        };
        Update: Partial<EnquiryFollowUpRow>;
        Relationships: [];
      };
      stock_movements: {
        Row: StockMovementRow;
        Insert: Partial<StockMovementRow> & {
          shop_id: string;
          inventory_id: string;
          component_id: string;
          movement_type: StockMovementType;
          quantity: number;
          previous_stock: number;
          new_stock: number;
          reason: string;
          performed_by: string;
        };
        Update: Partial<StockMovementRow>;
        Relationships: [];
      };
      stock_reservations: {
        Row: StockReservationRow;
        Insert: Partial<StockReservationRow> & {
          shop_id: string;
          inventory_id: string;
          component_id: string;
          reserved_quantity: number;
          reason: string;
          created_by: string;
        };
        Update: Partial<StockReservationRow>;
        Relationships: [];
      };
      saved_comparisons: {
        Row: SavedComparisonRow;
        Insert: Partial<SavedComparisonRow> & {
          customer_id: string;
          comparison_type: "COMPONENTS" | "BUILDS";
          title: string;
          item_ids: string[];
        };
        Update: Partial<SavedComparisonRow>;
        Relationships: [];
      };
      recommendation_decisions: {
        Row: RecommendationDecisionRow;
        Insert: Partial<RecommendationDecisionRow> & {
          customer_id: string;
          recommendation_key: string;
          rule_code: string;
          decision: "ACCEPTED" | "REJECTED";
        };
        Update: Partial<RecommendationDecisionRow>;
        Relationships: [];
      };
      shop_reviews: {
        Row: ShopReviewRow;
        Insert: Partial<ShopReviewRow> & {
          shop_id: string;
          customer_id: string;
          enquiry_id: string;
          overall_rating: number;
          review_text: string;
        };
        Update: Partial<ShopReviewRow>;
        Relationships: [];
      };
      shop_review_responses: {
        Row: ShopReviewResponseRow;
        Insert: Partial<ShopReviewResponseRow> & {
          review_id: string;
          shop_id: string;
          responder_user_id: string;
          response_text: string;
        };
        Update: Partial<ShopReviewResponseRow>;
        Relationships: [];
      };
      shop_review_reports: {
        Row: ShopReviewReportRow;
        Insert: Partial<ShopReviewReportRow> & {
          review_id: string;
          shop_id: string;
          reporter_user_id: string;
          reporter_role: AppRole;
          reason_category: string;
          details: string;
        };
        Update: Partial<ShopReviewReportRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_enquiry_atomic: {
        Args: {
          p_customer_id: string;
          p_shop_id: string;
          p_build_id: string;
          p_enquiry_no: string;
          p_idempotency_key: string | null;
          p_build_name: string;
          p_build_hash: string;
          p_customer_contact_snapshot: Record<string, unknown>;
          p_customer_requirements: Record<string, unknown>;
          p_configuration_snapshot: Record<string, unknown>;
          p_compatibility_status: CompatibilityStatus;
          p_estimated_load_watts: number;
          p_recommended_psu_watts: number;
          p_items: Array<{
            category_id: string | null;
            category_slug: string;
            category_name: string;
            component_id: string | null;
            sku_code: string;
            brand: string;
            model_name: string;
            quantity: number;
            availability_at_submit: string;
            specs_snapshot: Record<string, unknown>;
            primary_image_url: string | null;
          }>;
        };
        Returns: Array<{
          enquiry_id: string;
          enquiry_no: string;
          idempotent_replay: boolean;
        }>;
      };
      transition_shop_enquiry_atomic: {
        Args: {
          p_enquiry_id: string;
          p_shop_id: string;
          p_actor_user_id: string;
          p_actor_role: ShopMemberRole;
          p_from_status: EnquiryStatus;
          p_to_status: EnquiryStatus;
          p_expected_version: number | null;
          p_reason: string | null;
          p_quotation_ref: string | null;
        };
        Returns: Array<{
          new_version: number;
          updated_status: EnquiryStatus;
        }>;
      };
      adjust_shop_stock_atomic: {
        Args: {
          p_inventory_id: string;
          p_shop_id: string;
          p_actor_user_id: string;
          p_operation: string;
          p_quantity: number;
          p_expected_version: number | null;
          p_reason: string;
          p_reference_type: string | null;
          p_reference_id: string | null;
          p_next_availability: ShopItemAvailability | null;
        };
        Returns: Array<{
          inventory_id: string;
          new_stock: number;
          reserved_quantity: number;
          available_quantity: number;
          new_version: number;
          availability_status: ShopItemAvailability;
          stock_status: ShopStockStatus;
          movement_id: string | null;
        }>;
      };
      save_pc_build_atomic: {
        Args: {
          p_customer_id: string;
          p_build_id: string | null;
          p_shop_id: string | null;
          p_name: string;
          p_purpose: string | null;
          p_purpose_notes: string | null;
          p_compatibility_status: CompatibilityStatus;
          p_compatibility_report: Record<string, unknown>;
          p_estimated_load_watts: number;
          p_recommended_psu_watts: number;
          p_build_status: PcBuildStatus;
          p_workflow_status: BuildWorkflowStatus;
          p_duplicated_from_build_id: string | null;
          p_items: Array<{
            category_id: string;
            component_id: string;
            quantity: number;
            component_snapshot: Record<string, unknown>;
          }>;
        };
        Returns: string;
      };
    };
    Enums: {
      app_role: AppRole;
      account_status: AccountStatus;
      shop_approval_status: ShopApprovalStatus;
      shop_member_role: ShopMemberRole;
      invitation_status: InvitationStatus;
      enquiry_status: EnquiryStatus;
      stock_movement_type: StockMovementType;
      stock_reservation_status: StockReservationStatus;
      review_moderation_status: ReviewModerationStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
