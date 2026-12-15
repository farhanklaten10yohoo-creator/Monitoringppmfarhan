/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(process.env.VERCEL === '1'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  // Proxy Supabase khusus saat dijalankan lokal/LAN (tidak aktif di Vercel) agar PC LAN tanpa internet tetap bisa mengakses database
  async rewrites() {
    if (process.env.VERCEL === '1') return [];
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!sbUrl) return [];
    return [
      {
        source: '/sb-proxy/:path*',
        destination: `${sbUrl.replace(/\/$/, '')}/:path*`,
      },
    ];
  },
};

export default nextConfig;
