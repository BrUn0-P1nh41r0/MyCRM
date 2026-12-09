import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The CRM is an authenticated, per-user app: every page reads cookies, so
  // cache components / partial prefetching (scaffold defaults) add Suspense work for no gain.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
