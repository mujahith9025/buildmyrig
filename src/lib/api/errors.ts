export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "EMAIL_NOT_VERIFIED"
  | "MFA_REQUIRED"
  | "FORBIDDEN"
  | "SHOP_NOT_APPROVED"
  | "ACCOUNT_SUSPENDED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "EMAIL_ALREADY_REGISTERED"
  | "INVALID_INVITE_TOKEN"
  | "RATE_LIMITED"
  | "COMMERCIAL_PRIVACY_VIOLATION"
  | "SUPABASE_NOT_CONFIGURED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status = 500, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
