import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A link to a page that does not exist fails the type check.
  typedRoutes: true,
};

export default nextConfig;
