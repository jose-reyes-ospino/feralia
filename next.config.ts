import type { NextConfig } from "next";

const config: NextConfig = {
  // PGlite ships a WASM Postgres; keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The dashboard preview opens the dev server as 127.0.0.1; without this Next.js blocks its dev scripts.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // The city list is read from disk at startup; ship it with every server function.
  outputFileTracingIncludes: { "/**": ["./data/cities.tsv.gz"] },
};

export default config;
