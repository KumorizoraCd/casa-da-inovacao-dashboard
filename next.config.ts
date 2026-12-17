import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // App 100% autenticado e dinâmico (cookies em toda página): sem Cache Components.
  cacheComponents: false,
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
