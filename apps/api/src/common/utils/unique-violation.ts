/** Postgres unique violation (23505), optionally on one named constraint/index. Drizzle wraps driver errors in `cause`. */
export const isUniqueViolation = (error: unknown, constraint?: string) => {
  const e = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const pg = e?.code === "23505" ? e : e?.cause?.code === "23505" ? e.cause : null;
  return !!pg && (!constraint || pg.constraint === constraint);
};

/** The live-users email index (migration 0021). */
export const USER_EMAIL_INDEX = "uniq_users_email_live";
