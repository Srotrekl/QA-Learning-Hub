import type { NextConfig } from "next";
import path from "path";

const isDev = process.env.NODE_ENV !== "production";

// CSP in REPORT-ONLY mode: browsers log violations to the console but block nothing.
// Allow-list reasons (see docs/THREAT-MODEL.md):
// - 'unsafe-inline' scripts/styles: Next.js injects inline bootstrap scripts and styles;
//   removing this needs nonces (dynamic rendering) or hashes. Documented residual risk.
// - 'wasm-unsafe-eval': Pyodide (Python in WebAssembly) compiles WASM.
// - cdn.jsdelivr.net: Pyodide runtime is loaded from this CDN (components/CodeRunner.tsx).
// - *.codesandbox.io / *.csb.app: Sandpack bundler runs in a cross-origin iframe.
// - 'unsafe-eval' only in `next dev` (React dev tooling), never in production.
const sandpackHosts = "https://*.codesandbox.io https://*.csb.app";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' https://cdn.jsdelivr.net ${sandpackHosts}`,
  `frame-src ${sandpackHosts}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// HSTS is intentionally NOT set here: Vercel already sends it for the production domain.
const securityHeaders = [
  { key: "Content-Security-Policy-Report-Only", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
