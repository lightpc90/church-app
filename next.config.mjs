/** @type {import('next').NextConfig} */

// import withPWAInit from "@ducanh2912/next-pwa";

// const withPWA = withPWAInit({
//   dest: "public",
//   disable: true, //process.env.NODE_ENV === "development",
//   register: true,
//   scope: "/app",
//   sw: "sw.js",
//   runtimeCaching: {
//     options:{
//       cacheableResponse: {
//         statuses: [200, 302],
//       },
//     }
//   }
  
// });


// Sent with every response. A full Content-Security-Policy (script sources) is left out for now:
// Clerk, YouTube and Google Maps each need several origins, and a mistake breaks sign-in.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Location is used by workers' check-in and the house fellowship finder; nothing uses the rest.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self), browsing-topics=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests" },
];

const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: [
      // {
      //   protocol: "https",
      //   hostname: "instagram.com",
      //   pathname: "/**",
      // },
      {
        protocol: "https",
        hostname: "**.cdninstagram.com", // Allows any CDN subdomain
        pathname: "/**", // Matches all paths
      },
      {
        protocol: "https",
        hostname: "**.fbcdn.net", // Facebook CDNs may also serve images
        pathname: "/**",
      },
      {
        // YouTube thumbnails, served through our image optimiser so visitors' browsers don't
        // contact Google before they've agreed to load videos
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
    ],
  },
};

export default nextConfig
// export default withPWA(nextConfig);;
