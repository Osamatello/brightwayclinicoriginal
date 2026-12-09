import type { NextConfig } from "next";

// Until launch the site must not be indexed: a copy on *.vercel.app would compete with brightway.clinic in Google.
// On launch day set ALLOW_INDEXING=true in Vercel's production env vars (plan Phase 6).
const allowIndexing = process.env.ALLOW_INDEXING === "true";

// Only what the site really loads: own files, Meta Pixel (connect.facebook.net + facebook.com/tr), Google Maps iframe,
// and the privacy-enhanced YouTube player (loads only after a visitor presses play in the Videos section).
// Add a source here before embedding anything new (e.g. a hosted hero video).
const csp = [
  "default-src 'self'",
  // www.google.com + www.gstatic.com: the "I'm not a robot" box (reCAPTCHA v2) on the enquiry forms
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"} https://connect.facebook.net https://www.google.com https://www.gstatic.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.facebook.com",
  "font-src 'self'",
  "connect-src 'self' https://www.facebook.com https://connect.facebook.net",
  "frame-src https://www.google.com https://recaptcha.google.com https://maps.google.com https://www.youtube-nocookie.com",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  // No includeSubDomains: the clinic's mail/cPanel subdomains stay on the old host after launch
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  // WordPress URLs end with "/" — keep every old URL identical (plan D5)
  trailingSlash: true,
  images: {
    // WebP only: AVIF files are smaller but take several times longer to decode, which caused pauses while scrolling
    formats: ["image/webp"],
  },
  async headers() {
    const headers = allowIndexing ? securityHeaders : [...securityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [{ source: "/:path*", headers }];
  },
  // After launch (ALLOW_INDEXING=true) the vercel.app copy sends everyone to the real domain, so Google sees one site
  async redirects() {
    if (!allowIndexing) return [];
    return [{
      source: "/:path*",
      has: [{ type: "host", value: "brightway-clinic.vercel.app" }],
      destination: "https://brightway.clinic/:path*",
      permanent: true,
    }];
  },
};

export default nextConfig;
