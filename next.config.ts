import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow hot module reloading and dev tools when debugging on 127.0.0.1
  allowedDevOrigins: ['127.0.0.1'],
};

export default nextConfig;
