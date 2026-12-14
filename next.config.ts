import type { NextConfig } from "next";

import { verificarAmbienteDev } from "./lib/ambiente";

const nextConfig: NextConfig = {
  env: {
    // Selo "DEV" da topbar: só com PERTENCY_ENV=development e fora do piloto.
    NEXT_PUBLIC_SELO_DEV: verificarAmbienteDev(process.env).ok ? "1" : "",
  },
};

export default nextConfig;
