import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Amplify Gen 3 sets these for every build of an app with a backend.
  // Both are safe in browser code: the publishable key only grants anon or the
  // signed-in user's role, and row level security protects the data.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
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
