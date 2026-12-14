// Settings for Next.js. The app is exported as static files: there is no
// server, and the back end runs in the browser tab (lib/browser-app.ts).
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  agentRules: false,
  experimental: { agentUpgrade: false },
  devIndicators: false,
};

export default nextConfig;
