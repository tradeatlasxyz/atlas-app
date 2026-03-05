/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/docs",
        destination: "https://docs.atlasai.page",
      },
      {
        source: "/docs/:path*",
        destination: "https://docs.atlasai.page/:path*",
      },
    ];
  },
  webpack: (config, { isServer }) => {
    // Ignore optional dependencies that aren't needed in Next.js
    config.resolve.fallback = {
      ...config.resolve.fallback,
      '@react-native-async-storage/async-storage': false,
      'pino-pretty': false,
    };
    return config;
  },
};
export default nextConfig;
