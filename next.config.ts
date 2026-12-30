import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is private and always fresh, so nothing is prerendered.
  cacheComponents: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } },
  },
};

export default nextConfig;
