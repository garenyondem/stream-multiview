import type { NextConfig } from "next";

// Standalone output for the production container image.
// https://nextjs.org/docs/app/api-reference/config/next-config-js/output#automatically-copying-traced-files
const nextConfig: NextConfig = {
  output: "standalone",
};

export default nextConfig;
