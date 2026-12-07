/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  images: { unoptimized: true },
  // Lawyers are not listed on the public website. Old links go to the app page.
  async redirects() {
    return [
      { source: "/lawyers", destination: "/get-the-app/", permanent: false },
      { source: "/lawyers/:path*", destination: "/get-the-app/", permanent: false },
    ];
  },
};
export default nextConfig;
