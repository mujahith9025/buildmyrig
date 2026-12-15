export interface QueryResponse<T> {
  data: T[] | null;
  count?: number | null;
  error: unknown;
}

export function applyComponentOrFilter<Q>(query: Q, orClause: string | null): Q {
  if (!orClause) return query;
  const candidate = query as { or?: (filters: string) => Q };
  if (typeof candidate.or === "function") {
    return candidate.or(orClause);
  }
  return query;
}

export function applyNumericGteFilter<Q>(query: Q, column: string, value: number | undefined): Q {
  if (value === undefined) return query;
  const candidate = query as { gte?: (col: string, val: number) => Q };
  if (typeof candidate.gte === "function") {
    return candidate.gte(column, value);
  }
  return query;
}

/**
 * Fetches candidate rows cleanly beyond PostgREST's default 1000-row ceiling using
 * `.range()` chunks when supported, while staying compatible with lightweight test mocks.
 */
export async function fetchCandidateRows<T>(
  query: unknown,
  maxRows = 4000,
): Promise<{ data: T[]; error: unknown }> {
  const CHUNK_SIZE = 1000;
  const candidate = query as {
    range?: (from: number, to: number) => PromiseLike<QueryResponse<T>>;
    limit?: (n: number) => PromiseLike<QueryResponse<T>>;
  } & PromiseLike<QueryResponse<T>>;

  if (typeof candidate.range === "function") {
    const collected: T[] = [];
    for (let offset = 0; offset < maxRows; offset += CHUNK_SIZE) {
      const limitEnd = Math.min(offset + CHUNK_SIZE - 1, maxRows - 1);
      const res = await candidate.range(offset, limitEnd);
      if (res.error) {
        return { data: [], error: res.error };
      }
      const batch = res.data ?? [];
      collected.push(...batch);
      if (batch.length < CHUNK_SIZE) {
        break;
      }
    }
    return { data: collected, error: null };
  }

  if (typeof candidate.limit === "function") {
    const res = await candidate.limit(maxRows);
    return { data: res.data ?? [], error: res.error ?? null };
  }

  const res = await candidate;
  return { data: res.data ?? [], error: res.error ?? null };
}
