import type { NextConfig } from "next";
import { loadRootEnv } from "./scripts/load-root-env.mjs";

// Next.js only loads env files from this app's folder; share the repository's root file too.
loadRootEnv(new URL("../../.env.local", import.meta.url));

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
