import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  allowedDevOrigins: ["192.168.1.148"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      // Only run Tailwind's loader on the global stylesheet. Applying it to
      // "*.css" also captured "*.module.css", which disabled Turbopack's
      // native CSS Modules scoping (Lightning CSS) and left scoped class
      // names unresolved (styles.* === undefined).
      "**/globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
