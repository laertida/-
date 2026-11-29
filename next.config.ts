import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Export estático: no es compatible con cacheComponents (PPR) ni con
  // partialPrefetching, que depende de él.
  output: "export",
  //basePath: "/canon/v.3",
  experimental: {
    agentFeedback: true,
  },
  allowedDevOrigins: ['192.168.137.205'],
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
