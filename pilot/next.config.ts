import type { NextConfig } from "next";
import path from "node:path";

const config: NextConfig = {
  // Separate application root: never load the legacy app's routes or env files.
  poweredByHeader: false,
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  outputFileTracingRoot: path.resolve(__dirname),
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/api/private/daily-backup': ['./supabase/migrations/*.sql', './node_modules/@electric-sql/pglite/dist/*.{wasm,data}'],
  },
  experimental: {serverActions: {bodySizeLimit: "4mb"}},
};
export default config;
