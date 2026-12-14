import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { Toaster } from "sonner";
import { PwaNetworkStatus } from "@/components/shared/pwa-network-status";
import { SkipLink } from "@/components/shared/skip-link";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { WebVitalsObserver } from "@/components/shared/web-vitals-observer";
import { getPublicSiteOrigin } from "@/lib/seo/site-url";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getPublicSiteOrigin()),
  title: {
    default: "BuildMyRig — Mobile-First Custom PC Builder",
    template: "%s | BuildMyRig",
  },
  description:
    "Configure custom PCs from approved local computer shops, verify hardware compatibility, and send your build enquiry directly via WhatsApp.",
  openGraph: {
    type: "website",
    siteName: "BuildMyRig",
    title: "BuildMyRig — Mobile-First Custom PC Builder",
    description:
      "Configure custom PCs from approved local computer shops, verify hardware compatibility, and connect directly via WhatsApp.",
  },
  twitter: {
    card: "summary",
    title: "BuildMyRig — Mobile-First Custom PC Builder",
    description:
      "Configure custom PCs from approved local computer shops and verify hardware compatibility.",
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/icon-192.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0B" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SkipLink targetId="main-content" />
          <PwaNetworkStatus />
          <WebVitalsObserver />
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
