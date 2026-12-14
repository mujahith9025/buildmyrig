import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/api/errors";
import { logEvent } from "@/lib/logger";

export interface ApiMeta {
  requestId: string;
  timestamp: string;
}

export interface ApiSuccessBody<T> {
  ok: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorBody {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ApiMeta;
}

function buildMeta(requestId: string): ApiMeta {
  return {
    requestId,
    timestamp: new Date().toISOString(),
  };
}

export function ok<T>(
  data: T,
  status = 200,
  requestId: string = crypto.randomUUID(),
): NextResponse<ApiSuccessBody<T>> {
  return NextResponse.json(
    {
      ok: true,
      data,
      meta: buildMeta(requestId),
    },
    { status },
  );
}

export function fail(
  err: unknown,
  requestId: string = crypto.randomUUID(),
): NextResponse<ApiErrorBody> {
  if (err instanceof AppError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
        meta: buildMeta(requestId),
      },
      { status: err.status },
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "One or more input fields failed validation.",
          details: err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        meta: buildMeta(requestId),
      },
      { status: 400 },
    );
  }

  Sentry.captureException(err, {
    tags: {
      requestId,
      layer: "api_handler",
    },
  });

  logEvent("error", "Unhandled API error", {
    requestId,
    errorName: err instanceof Error ? err.name : typeof err,
    errorMessage: err instanceof Error ? err.message : "Unknown failure",
  });

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
      meta: buildMeta(requestId),
    },
    { status: 500 },
  );
}

export type RouteContext<P = Record<string, string>> = {
  params: Promise<P>;
};

export function withApiHandler<P = Record<string, string>>(
  handler: (request: Request, context: { requestId: string; params: P }) => Promise<NextResponse>,
) {
  return async (request: Request, routeContext?: RouteContext<P>): Promise<NextResponse> => {
    const requestId = crypto.randomUUID();
    try {
      const params = routeContext ? await routeContext.params : ({} as P);
      return await handler(request, { requestId, params });
    } catch (error) {
      return fail(error, requestId);
    }
  };
}
