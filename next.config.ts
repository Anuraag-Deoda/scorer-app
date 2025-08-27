import type {NextConfig} from 'next';

const nextConfig: NextConfig = {

  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
  experimental: {},
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Exclude server-side packages from the client-side bundle
      config.externals.push(
        '@genkit-ai/core',
        '@genkit-ai/firebase',
        '@google-cloud/functions-framework',
        '@opentelemetry/exporter-jaeger',
        'express',
        'handlebars'
      );
    }
    return config;
  },
};

export default nextConfig;
