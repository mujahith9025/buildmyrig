"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Loader2, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { GlobalSearchResultDto } from "@/services/search.service";

interface GlobalSearchBarProps {
  targetPath: "/search" | "/shop/search" | "/admin/search";
  storageKey: string;
  placeholder?: string;
  buttonClassName?: string;
  compactTrigger?: boolean;
}

const MAX_HISTORY = 5;

export function GlobalSearchBar({
  targetPath,
  storageKey,
  placeholder = "Search shops, hardware, builds...",
  buttonClassName,
  compactTrigger = false,
}: GlobalSearchBarProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<GlobalSearchResultDto | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function readStoredRecent(): string[] {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((s): s is string => typeof s === "string").slice(0, MAX_HISTORY);
        }
      }
    } catch {
      // Ignore storage failures
    }
    return [];
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setRecent(readStoredRecent());
    }
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setRecent(readStoredRecent());
          }
          return next;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const sp = new URLSearchParams({
          q: trimmed,
          mode: "suggest",
          pageSize: "6",
        });
        const res = await fetch(`/api/v1/search?${sp.toString()}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: GlobalSearchResultDto;
          error?: { message?: string };
        };
        if (!res.ok || !json.ok || !json.data) {
          setErrorMsg(json.error?.message ?? "Unable to fetch search suggestions.");
          setResults(null);
          return;
        }
        setResults(json.data);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setErrorMsg("Network error while searching.");
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  function saveHistoryTerm(term: string) {
    const clean = term.trim();
    if (!clean) return;
    const next = [
      clean,
      ...recent.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, MAX_HISTORY);
    setRecent(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage restrictions
    }
  }

  function clearHistory() {
    setRecent([]);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage restrictions
    }
  }

  function submitFullSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    saveHistoryTerm(clean);
    setOpen(false);
    router.push(`${targetPath}?q=${encodeURIComponent(clean)}`);
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Open global search"
          className={
            buttonClassName
              ? `min-h-11 min-w-11 ${compactTrigger ? "" : "sm:w-auto sm:px-3"} ${buttonClassName}`
              : `min-h-11 min-w-11 ${compactTrigger ? "" : "sm:w-auto sm:px-3"}`
          }
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!compactTrigger ? (
            <span className="hidden xl:inline text-xs text-muted-foreground">Search (Ctrl+K)</span>
          ) : null}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Global Search</DialogTitle>
          <DialogDescription>
            Role-aware search across authorized hardware, shops, builds, and operational records.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitFullSearch(query);
          }}
          className="mt-2 flex items-center gap-2"
        >
          <label htmlFor="global-search-modal-input" className="sr-only">
            {placeholder}
          </label>
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="global-search-modal-input"
              type="search"
              autoFocus
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (!next.trim()) {
                  setResults(null);
                  setErrorMsg(null);
                  setLoading(false);
                }
              }}
              placeholder={placeholder}
              className="min-h-11 w-full rounded-lg border border-border bg-card pl-9 pr-9 text-sm text-foreground"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setQuery("");
                  setResults(null);
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <Button type="submit" className="min-h-11 shrink-0">
            Search
          </Button>
        </form>

        <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto">
          {loading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Searching authorized records...</span>
            </div>
          ) : null}

          {errorMsg ? (
            <p className="rounded-lg border border-error-border bg-error-bg p-3 text-xs text-error-fg">
              {errorMsg}
            </p>
          ) : null}

          {!query.trim() && recent.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium">Recent Searches</span>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="text-xs underline hover:text-foreground"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      submitFullSearch(item);
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs text-foreground hover:border-primary"
                  >
                    <Clock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {!loading && results && results.items.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Top matches ({results.pagination.totalCount} total · {results.durationMs}ms)
                </span>
                <button
                  type="button"
                  onClick={() => submitFullSearch(query)}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
              <ul className="space-y-1.5">
                {results.items.map((item) => (
                  <li key={`${item.entityType}:${item.id}`}>
                    <Link
                      href={item.href}
                      onClick={() => {
                        saveHistoryTerm(query);
                        setOpen(false);
                      }}
                      className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated px-3 py-2 transition-colors hover:border-primary"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                      </div>
                      <Badge variant="neutral" className="shrink-0">
                        {item.badge}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {!loading && query.trim() && results && results.items.length === 0 ? (
            <div className="space-y-2 rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
              <p>No matching records found for &ldquo;{query.trim()}&rdquo;.</p>
              <div className="flex flex-wrap gap-1.5">
                {results.fallbackSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => submitFullSearch(sug)}
                    className="rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground hover:border-primary"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
