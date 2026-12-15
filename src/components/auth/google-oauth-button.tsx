"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { buildGoogleOAuthCallbackUrl } from "@/lib/auth/oauth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AppRole } from "@/types/database.types";

interface GoogleOAuthButtonProps {
  portalRole: AppRole;
  supabaseConfigured: boolean;
  nextPath?: string;
  disabled?: boolean;
  onError?: (message: string | null) => void;
}

export function GoogleOAuthButton({
  portalRole,
  supabaseConfigured,
  nextPath,
  disabled = false,
  onError,
}: GoogleOAuthButtonProps) {
  const [starting, setStarting] = useState(false);

  async function handleGoogleSignIn() {
    onError?.(null);

    if (!supabaseConfigured) {
      onError?.("Supabase authentication is not configured yet.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      onError?.("Supabase authentication is not configured yet.");
      return;
    }

    setStarting(true);
    try {
      const redirectTo = buildGoogleOAuthCallbackUrl(window.location.origin, portalRole, nextPath);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("provider") && msg.includes("not enabled")) {
          onError?.(
            "Google sign-in is not enabled yet in Supabase Authentication. Enable the Google provider in Supabase Auth settings to activate it.",
          );
        } else {
          onError?.(error.message || "Unable to start Google sign-in. Please try again.");
        }
        setStarting(false);
      }
    } catch {
      onError?.("Network error while connecting to Google sign-in. Please try again.");
      setStarting(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full justify-center gap-2.5"
      loading={starting}
      disabled={!supabaseConfigured || disabled || starting}
      onClick={handleGoogleSignIn}
    >
      {!starting ? (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.995-5.14H1.01v3.14C3.05 21.2 7.23 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.005 14.01a7.17 7.17 0 0 1 0-4.58V6.29H1.01a12.01 12.01 0 0 0 0 10.86l3.995-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.07 1.19 15.3 0 12 0 7.23 0 3.05 2.8 1.01 6.85l3.995 3.14c.985-2.95 3.745-5.24 6.995-5.24Z"
          />
        </svg>
      ) : null}
      <span>Continue with Google</span>
    </Button>
  );
}
