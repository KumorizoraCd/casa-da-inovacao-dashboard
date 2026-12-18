import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // App 100% autenticado e dinâmico (cookies em toda página): sem Cache Components.
  cacheComponents: false,
  // Impede que o login e a tela de autorizar sejam embutidos em outros sites (clickjacking).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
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
