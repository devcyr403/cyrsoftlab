import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Image autonome pour le conteneur de production (infra/docker/web.Dockerfile).
  output: "standalone",
  // Racine du monorepo : le traçage inclut les paquets du workspace (@cyrsoftlab/tokens).
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // La liste des solutions vit sur l'accueil.
  redirects: async () => [{ source: "/solutions", destination: "/#solutions", permanent: false }],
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
