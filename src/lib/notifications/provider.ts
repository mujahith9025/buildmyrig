/**
 * External notification channel interface for future Email & Web Push integrations.
 * No third-party credentials or unverified sender addresses are hardcoded here;
 * external delivery remains disabled until explicitly configured via environment variables.
 */

export interface EmailNotificationPayload {
  toUserId: string;
  toEmail?: string | null;
  subject: string;
  textBody: string;
  entityId?: string | null;
}

export interface PushNotificationPayload {
  toUserId: string;
  title: string;
  body: string;
  url: string;
}

export interface ExternalDeliveryOutcome {
  sent: boolean;
  provider: string | null;
  note: string;
}

export interface NotificationChannelStatus {
  inApp: {
    enabled: boolean;
    persistence: "postgresql";
    realtimeSupported: boolean;
  };
  email: {
    configured: boolean;
    provider: string | null;
    missingEnvVars: string[];
  };
  webPush: {
    configured: boolean;
    missingEnvVars: string[];
  };
}

export interface ExternalNotificationProvider {
  sendEmail(payload: EmailNotificationPayload): Promise<ExternalDeliveryOutcome>;
  sendPush(payload: PushNotificationPayload): Promise<ExternalDeliveryOutcome>;
}

export function getNotificationChannelStatus(): NotificationChannelStatus {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(process.env.SMTP_HOST?.trim());
  const hasSender = Boolean(process.env.EMAIL_FROM?.trim());

  const missingEmail: string[] = [];
  if (!hasResend && !hasSmtp) {
    missingEmail.push("RESEND_API_KEY or SMTP_HOST");
  }
  if (!hasSender) {
    missingEmail.push("EMAIL_FROM");
  }

  const missingPush: string[] = [];
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()) {
    missingPush.push("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
  }
  if (!process.env.VAPID_PRIVATE_KEY?.trim()) {
    missingPush.push("VAPID_PRIVATE_KEY");
  }

  return {
    inApp: {
      enabled: true,
      persistence: "postgresql",
      realtimeSupported: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
      ),
    },
    email: {
      configured: (hasResend || hasSmtp) && hasSender,
      provider: hasResend ? "Resend" : hasSmtp ? "SMTP" : null,
      missingEnvVars: missingEmail,
    },
    webPush: {
      configured: missingPush.length === 0,
      missingEnvVars: missingPush,
    },
  };
}

export class UnconfiguredExternalNotificationProvider implements ExternalNotificationProvider {
  async sendEmail(payload: EmailNotificationPayload): Promise<ExternalDeliveryOutcome> {
    const status = getNotificationChannelStatus();
    if (!status.email.configured) {
      return {
        sent: false,
        provider: null,
        note: `Email not sent to user ${payload.toUserId}: missing ${status.email.missingEnvVars.join(", ")}. Stored as IN_APP notification only.`,
      };
    }

    return {
      sent: false,
      provider: status.email.provider,
      note: `Email provider (${status.email.provider}) env detected, awaiting approved transactional dispatch hook.`,
    };
  }

  async sendPush(payload: PushNotificationPayload): Promise<ExternalDeliveryOutcome> {
    const status = getNotificationChannelStatus();
    if (!status.webPush.configured) {
      return {
        sent: false,
        provider: null,
        note: `Web push not sent for ${payload.url}: missing ${status.webPush.missingEnvVars.join(", ")}.`,
      };
    }

    return {
      sent: false,
      provider: "web-push",
      note: "Web Push VAPID keys detected; push subscription table not enabled yet.",
    };
  }
}

export const defaultExternalNotificationProvider = new UnconfiguredExternalNotificationProvider();
