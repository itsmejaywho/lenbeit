import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  logging: {
    incomingRequests: { ignore: [/^\/admin\/accept-invite(?:[/?]|$)/] },
  },
  async headers() {
    // Keep invite tokens out of Referer headers before the client removes the query string.
    return [{ source: "/admin/accept-invite", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
  },
  redirects() {
    return [
      { source: "/dashboard/rooms", destination: "/dashboard", permanent: false },
      { source: "/admin/subscriptions", destination: "/admin#subscriptions", permanent: false },
    ];
  },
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
