import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: ["@oku/ui", "@oku/db", "@oku/shared-types"],
  // The rail's theme button lives bottom-left, where the dev badge sits by default.
  devIndicators: { position: "bottom-right" },
  experimental: {
    agentUpgrade: "latest",
    optimizePackageImports: [
      "@oku/ui",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
    ],
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },
};

export default nextConfig;
