/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdfkit (used by @react-pdf/renderer) resolves its standard font files
  // relative to its own package directory at runtime. Next's serverless
  // bundler doesn't carry those non-JS asset files when it bundles pdfkit
  // into the route, which breaks PDF generation only in production (local
  // `next dev` doesn't bundle the same way, so it works there). Marking
  // these external keeps them unbundled so Node resolves them straight
  // from node_modules.
  serverExternalPackages: ["@react-pdf/renderer", "pdfkit"],
};

module.exports = nextConfig;
