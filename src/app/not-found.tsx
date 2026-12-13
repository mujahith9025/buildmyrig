import Link from "next/link";
import { Compass, Cpu, Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[70dvh] w-full max-w-xl items-center justify-center px-4 py-12"
    >
      <Card className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-surface-elevated text-primary">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>Page not found (404)</CardTitle>
          <CardDescription>
            The page, shop profile, or component link you opened may have moved or is no longer
            available.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
          <Button asChild className="min-h-11">
            <Link href="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/builder">
              <Cpu className="h-4 w-4" aria-hidden="true" />
              <span>Open PC Builder</span>
            </Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/search">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Search Catalogue</span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
