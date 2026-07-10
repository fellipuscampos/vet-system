import type { NextConfig } from "next";

// Sem scripts/embeds de terceiros hoje (sem analytics, sem iframe) — CSP
// same-origin fecha. 'unsafe-inline' em script/style porque não usamos nonce
// (exigiria forçar renderização dinâmica em toda página, perdendo a geração
// estática de /, /login, /cadastro); ver node_modules/next/dist/docs/01-app/
// 02-guides/content-security-policy.md#without-nonces pro trade-off oficial.
//
// 'unsafe-eval' só em dev: o React usa eval() em desenvolvimento pra
// reconstruir stack traces do servidor no browser (debugging) — nunca em
// produção. Sem isso aqui, todo `next dev` quebra com "eval() is not
// supported" (achado real testando local — ver mesma doc, seção "Development
// vs Production Considerations").
const isDev = process.env.NODE_ENV === "development";
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""};
  style-src 'self' 'unsafe-inline';
  img-src 'self' data:;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
`
  .replace(/\s{2,}/g, " ")
  .trim();

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
