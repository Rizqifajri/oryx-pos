import { env } from "@dio-sys-be/env/server";
import { type PoolClient, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as relation from "./relations";
import { retryReads } from "./retry";
import * as schema from "./schema";

// The websocket's ErrorEvent has no message of its own; say what kind of failure it was.
const describe = (error: unknown) =>
  (error as { message?: string })?.message ||
  (error as { error?: Error })?.error?.message ||
  "websocket error (network blip or Neon compute waking up)";

export function createDb() {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  // A dropped socket fails the query in flight; reads are retried on a fresh connection.
  // Queries inside db.transaction() run on a checked-out client and are not retried.
  pool.query = retryReads(pool.query.bind(pool) as (...args: never[]) => Promise<unknown>, (error, attempt) => {
    console.warn(`[db] read failed on a dropped connection (${describe(error)}), retry ${attempt}`);
  }) as typeof pool.query;
  // Neon closes idle websocket connections. Without a listener that error is
  // "unhandled" and takes the whole process down; the pool discards the dead
  // client and opens a fresh one on the next query.
  pool.on("error", (error: Error) => {
    console.warn(`[db] idle connection closed: ${describe(error)}`);
  });
  // Same for a client that is checked out (mid-request): the query in flight
  // fails with its own error, but the process must not crash.
  pool.on("connect", (client: PoolClient) => {
    client.on("error", (error: Error) => {
      console.warn(`[db] connection dropped: ${describe(error)}`);
    });
  });
  return drizzle(pool, {
    schema: {
      ...schema,
      ...relation,
    },
  });
}

export const db = createDb();

export type Db = typeof db;

/**
 * Either the pooled connection or an open transaction handle. Repository
 * methods take this so the same query can run standalone or inside
 * `db.transaction(...)`.
 */
export type DbOrTx = Db | Parameters<Parameters<typeof db.transaction>[0]>[0];
