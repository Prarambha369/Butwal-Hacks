/**
 * Bounded pagination for reads that must not lose rows past PostgREST's cap.
 *
 * Deliberately half of PostgREST's default max_rows (1000). If the server is
 * configured lower, `readAllPages` will notice via the exact count rather than
 * quietly returning a short page and calling the result complete.
 */
export const PAGE_SIZE = 500;

/** Upper bound on pages, so a bug cannot spin here indefinitely. */
export const MAX_PAGES = 24;

/**
 * Read every row a query matches, one bounded page at a time, and prove the
 * pages covered the whole result set.
 *
 * Three PostgREST behaviours make an unpaginated read unsafe:
 *
 *  1. It caps a response at max_rows (1000 by default) and returns NO error
 *     when it truncates, so a short result is indistinguishable from a
 *     complete one.
 *  2. LIMIT/OFFSET paging without a total ORDER BY has no defined row order,
 *     so page 2 can repeat a row from page 1 and omit another entirely.
 *  3. `count: "exact"` reports the count for the query it is attached to. An
 *     embed changes the population: `profile:profiles!inner(...)` becomes an
 *     INNER JOIN and drops rows whose profile is missing, so a count taken
 *     from a *different* query than the data counts rows the data query will
 *     never return.
 *
 * So: one query shape, ordered by a unique column, counted by PostgREST itself,
 * and rows de-duplicated by id. An insert that shifts OFFSET boundaries can
 * repeat a row, and a tally would let that repeat silently cancel the omission
 * it caused; comparing distinct ids cannot.
 */
export async function readAllPages<T>(
  what: string,
  idOf: (row: T) => string,
  page: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
    count: number | null;
  }>,
): Promise<T[]> {
  const seen = new Map<string, T>();
  let expected: number | null = null;

  for (let n = 0; n < MAX_PAGES; n++) {
    const from = n * PAGE_SIZE;
    const { data, error, count } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Could not read ${what}: ${error.message}`);

    // count: null means the count was not honoured, which is not the same as
    // zero -- reading it as zero reports a complete empty set for what is
    // really a broken response. NaN is guarded too: postgrest-js parses the
    // total out of Content-Range with parseInt, and every comparison against
    // NaN is false, which would silently disable the coverage check and return
    // whatever was read.
    if (typeof count !== "number" || !Number.isFinite(count)) {
      throw new Error(
        `Could not verify how many ${what} exist: the server returned no usable count.`,
      );
    }
    // PostgREST reports the whole-query total on every page, so any page can
    // establish it. A concurrent insert can raise it mid-read; take the
    // largest seen, which is the set we then have to match.
    expected = expected === null ? count : Math.max(expected, count);

    for (const row of data ?? []) {
      const key = idOf(row);
      if (!seen.has(key)) seen.set(key, row);
    }

    if (seen.size >= expected) break;

    // An empty or short page before the count is reached means the server
    // capped us below PAGE_SIZE, or the rows moved under us. Either way we do
    // not have the whole set, and pretending otherwise is the bug this
    // function exists to prevent.
    if (!data || data.length === 0) {
      throw new Error(
        `Could not read all ${expected} ${what}: the server returned only ${seen.size}.`,
      );
    }
  }

  if (expected !== null && seen.size < expected) {
    // Distinguish "the pages did not cover the set" from "there are more rows
    // than one read is allowed to load". The latter is a capacity limit, not a
    // paging bug.
    const ceiling = MAX_PAGES * PAGE_SIZE;
    throw new Error(
      expected > ceiling
        ? `There are ${expected} ${what}, more than can be read in one go (limit ${ceiling}).`
        : `Could not read all ${expected} ${what}: got ${seen.size}.`,
    );
  }
  return [...seen.values()];
}
