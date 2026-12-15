import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ship the OG image fonts with the serverless function
  outputFileTracingIncludes: { "/api/og": ["./src/assets/*.woff"] },
};

export default nextConfig;
