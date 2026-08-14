import type { NextConfig } from "next";

/** 可用 NEXT_DIST_DIR 开第二实例（如 3010），避免与默认 .next 抢锁 */
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
