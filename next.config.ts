import type { NextConfig } from "next";

const config: NextConfig = {
  // PGlite ships a WASM Postgres; keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The city list is read from disk at startup; ship it with every server function.
  outputFileTracingIncludes: { "/**": ["./data/cities.tsv.gz"] },
};

export default config;
