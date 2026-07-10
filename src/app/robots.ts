import type { MetadataRoute } from "next"

// O app inteiro é autenticado (dashboard, agenda, financeiro etc. sempre
// redirecionam pro login sem sessão) — não há conteúdo público pra indexar.
// Bloqueia tudo por padrão pra evitar que o Google gaste crawl budget em
// redirects e, se o app for exposto publicamente, nunca indexe telas internas.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: "/",
    },
  }
}
