// Resource limits for the in-browser SQL runtime. Every limit exists to keep the UI usable
// and to bound what a hostile or accidental query can do (see docs/THREAT-MODEL.md).

/** Maximum length of a submitted query, in characters. */
export const MAX_QUERY_LENGTH = 2000;

/** Maximum number of rows returned to the UI; further rows are dropped and `truncated` is set. */
export const MAX_ROWS = 500;

/** Maximum length of a single text cell; longer values are cut and `truncated` is set. */
export const MAX_CELL_LENGTH = 300;

/** Time a single query may run in the Worker before the Worker is terminated. */
export const QUERY_TIMEOUT_MS = 2000;

/**
 * Hard cap on SQLite heap memory (PRAGMA hard_heap_limit). Without it one query such as
 * printf('%900000000s', 'x') allocates ~900 MB. With it the query fails at once with
 * "out of memory" and the Worker stays usable.
 */
export const MAX_HEAP_BYTES = 64 * 1024 * 1024;

/** Time allowed for the Worker to load the SQL engine (WASM) on first use. */
export const INIT_TIMEOUT_MS = 15000;
