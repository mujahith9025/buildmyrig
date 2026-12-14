"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export const BMR_THEME_STORAGE_KEY = "buildmyrig-theme" as const;

export const BMR_THEME_POLARITIES = {
  light: {
    id: "light",
    label: "Warm Frost",
    canvas: "#faf7f5",
    surface: "#ffffff",
  },
  dark: {
    id: "dark",
    label: "Obsidian Dark",
    canvas: "#0b0b0b",
    surface: "#16161a",
  },
} as const;

export function ThemeProvider({
  children,
  attribute = "class",
  defaultTheme = "system",
  enableSystem = true,
  disableTransitionOnChange = true,
  storageKey = BMR_THEME_STORAGE_KEY,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute={attribute}
      defaultTheme={defaultTheme}
      enableSystem={enableSystem}
      disableTransitionOnChange={disableTransitionOnChange}
      storageKey={storageKey}
      themes={["light", "dark", "system"]}
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
