"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("offline", callback);
  window.addEventListener("online", callback);
  return () => {
    window.removeEventListener("offline", callback);
    window.removeEventListener("online", callback);
  };
}

function getOfflineSnapshot(): boolean {
  return !window.navigator.onLine;
}

function getOfflineServerSnapshot(): boolean {
  return false;
}

export function PwaNetworkStatus() {
  const offline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOfflineSnapshot,
    getOfflineServerSnapshot,
  );

  useEffect(() => {
    if (
      "serviceWorker" in window.navigator &&
      window.location.hostname !== "127.0.0.1" &&
      !window.navigator.webdriver
    ) {
      window.navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-warning-border bg-warning-bg px-4 py-2 text-xs font-medium text-warning-fg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        Offline mode — live shop stock, build saving, and enquiry updates pause until reconnected.
      </span>
    </div>
  );
}
