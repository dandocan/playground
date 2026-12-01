import { loadEnvFile } from "node:process";

/**
 * Loads a shared env file as a fallback. Variables that are already set (from the
 * environment or from `apps/web/.env.local`, which Next.js loads first) are kept, and a
 * missing file is ignored, as it is on Vercel and in CI.
 *
 * @param {string | URL} file
 */
export function loadRootEnv(file) {
  try {
    loadEnvFile(file);
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== "ENOENT") throw error;
  }
}
