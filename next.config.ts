import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Next.js defaults Server Actions to a 1MB request body, well under a
    // typical phone camera photo (routinely 3-10MB before compression runs
    // server-side in the action) or a scanned PDF - uploads were failing
    // with a 413 before uploadPhotoAction/uploadDocumentAction ever ran.
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
