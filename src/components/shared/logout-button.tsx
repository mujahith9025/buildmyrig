"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

interface LogoutButtonProps {
  scope?: "local" | "global";
  redirectTo?: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}

export function LogoutButton({
  scope = "local",
  redirectTo = "/login",
  label = "Sign Out",
  variant = "outline",
  size = "default",
  className,
}: LogoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      const response = await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
      });

      if (!response.ok && response.status !== 503) {
        toast.error("Unable to sign out cleanly. Please try again.");
        return;
      }

      toast.success(scope === "global" ? "Signed out of all devices." : "Signed out.");
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast.error("Network error while signing out.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      loading={loading}
      onClick={handleLogout}
      className={className}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
    </Button>
  );
}
