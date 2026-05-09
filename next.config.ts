import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    NEXT_PUBLIC_API_URL:      process.env.NEXT_PUBLIC_API_URL      ?? "https://localhost:64287",
    NEXT_PUBLIC_SIGNALR_URL:  process.env.NEXT_PUBLIC_SIGNALR_URL  ?? "https://localhost:64287",
  },
  // Allow all image domains for farm satellite imagery
  images: {
    remotePatterns: [
      { protocol: "http",  hostname: "localhost" },
      { protocol: "http",  hostname: "minio"    },
      { protocol: "https", hostname: "**"        },
    ],
  },
  // Reduce bundle size
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
};

export default nextConfig;
