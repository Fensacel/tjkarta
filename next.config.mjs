/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: {
    // Type checking runs in the `typecheck` script; keep `next build` focused.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
