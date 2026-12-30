import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is private and always fresh, so nothing is prerendered.
  cacheComponents: false,
};

export default nextConfig;
