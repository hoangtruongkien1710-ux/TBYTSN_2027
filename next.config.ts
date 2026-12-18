import type { NextConfig } from "next";

// App nội bộ: mọi trang đọc phiên + DB theo từng request, nên dùng mô hình render động
// (không bật cacheComponents) cho đơn giản. Xem kehoach.md mục 2.
const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
