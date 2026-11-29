export const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const generateRandomSuffix = (length: number): string => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * `preferred` if free, else up to three `<base>-xxxx` attempts; null when all
 * are taken.
 */
export const findFreeSlug = async (
  preferred: string,
  base: string,
  isTaken: (slug: string) => Promise<unknown>,
): Promise<string | null> => {
  let slug = preferred;
  for (let retries = 0; await isTaken(slug); retries++) {
    if (retries === 3) return null;
    slug = `${base}-${generateRandomSuffix(4)}`;
  }
  return slug;
};
