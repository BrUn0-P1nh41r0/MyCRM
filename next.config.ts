import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The CRM is an authenticated, per-user app: every page reads cookies, so
  // cache components / partial prefetching (scaffold defaults) add Suspense work for no gain.
  serverExternalPackages: ["pdfkit"], // pdfkit reads its font files from disk at runtime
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
