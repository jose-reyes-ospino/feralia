import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Production-only headers. In dev the dashboard preview frames the app and Next.js needs eval for
 * hot reload, so the strict ones would break it. Next.js inlines its boot scripts, hence 'unsafe-inline'.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(isProd
    ? [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        {
          key: "Content-Security-Policy",
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data:",
            "font-src 'self'",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "object-src 'none'",
          ].join("; "),
        },
      ]
    : []),
];

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*{/}?", headers: securityHeaders }];
  },
  // PGlite ships a WASM Postgres; keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The dashboard preview opens the dev server as 127.0.0.1; without this Next.js blocks its dev scripts.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // The city list is read from disk at startup; ship it with every server function.
  outputFileTracingIncludes: { "/**": ["./data/cities.tsv.gz"] },
};

export default config;
