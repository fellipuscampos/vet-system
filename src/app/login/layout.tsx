import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Entrar — Vet System",
  description: "Acesse o painel de gestão da sua clínica veterinária.",
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
