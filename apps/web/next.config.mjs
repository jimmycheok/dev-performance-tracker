/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  transpilePackages: ['@dpt/shared', '@dpt/database'],
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
};

// Bundle analyzer (only when ANALYZE=true)
let config = nextConfig;
if (process.env.ANALYZE === 'true') {
  const withBundleAnalyzer = (await import('@next/bundle-analyzer')).default({ enabled: true });
  config = withBundleAnalyzer(nextConfig);
}

export default config;
