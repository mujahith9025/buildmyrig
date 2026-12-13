import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OfflineFallbackPage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[70dvh] w-full max-w-lg items-center justify-center px-4 py-12"
    >
      <Card className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-warning-bg text-warning-fg">
            <WifiOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>You are currently offline</CardTitle>
          <CardDescription>
            Live PC component availability, shop profiles, saved builds, and WhatsApp enquiry
            submissions require an active internet connection.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild className="min-h-11">
            <Link href="/">Retry Home</Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/shops">Browse Approved Shops</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
