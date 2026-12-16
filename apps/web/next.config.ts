import path from "node:path";
import type { NextConfig } from "next";

const API_URL = (process.env.API_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");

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
  // API Django sur la même origine que le site (cookies de session et CSRF). En production, Caddy envoie
  // ces chemins à Django avant Next.js ; ce relais sert au développement et aux tests de bout en bout.
  rewrites: async () => [
    { source: "/api/:path*", destination: `${API_URL}/api/:path*` },
    { source: "/comptes/:path*", destination: `${API_URL}/comptes/:path*` },
    // Images envoyées dans l'admin (logo, favicon, partage) ; en production Caddy les sert directement.
    { source: "/media/:path*", destination: `${API_URL}/media/:path*` },
  ],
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
