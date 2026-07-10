import { NextResponse, type NextRequest } from "next/server"

// Só checa a PRESENÇA do cookie de sessão pra redirecionar cedo (otimista,
// roda antes de qualquer coisa renderizar); a validação real da sessão
// acontece no layout do painel e de novo em cada Server Action via
// requireClinicaId() — Proxy não substitui autenticação/autorização por
// Server Function (ver docs/file-conventions/proxy#execution-order).
export function proxy(req: NextRequest) {
  const publica =
    req.nextUrl.pathname.startsWith("/login") ||
    req.nextUrl.pathname.startsWith("/cadastro") ||
    req.nextUrl.pathname.startsWith("/extrato/") ||
    req.nextUrl.pathname.startsWith("/api/auth") ||
    req.nextUrl.pathname === "/robots.txt" ||
    req.nextUrl.pathname === "/sitemap.xml"

  const temSessao =
    req.cookies.has("authjs.session-token") ||
    req.cookies.has("__Secure-authjs.session-token")

  if (!temSessao && !publica) {
    return NextResponse.redirect(new URL("/login", req.nextUrl))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
