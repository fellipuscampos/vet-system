import { redirect } from "next/navigation"
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ShoppingCart,
  Wallet,
  Percent,
  Landmark,
  Stethoscope,
  UserCog,
  Settings,
} from "lucide-react"
import { auth, signOut } from "@/lib/auth"
import { SidebarNav, type NavGroup } from "@/components/sidebar-nav"

const GRUPOS_CONFIG = [
  [
    "Operação",
    [
      ["/dashboard", "Início", LayoutDashboard],
      ["/agenda", "Agenda", CalendarDays],
      ["/tutores", "Tutores", Users],
      ["/venda-avulsa", "Venda avulsa", ShoppingCart],
    ],
  ],
  [
    "Financeiro",
    [
      ["/fiado", "Fiado", Wallet],
      ["/comissoes", "Comissões", Percent],
      ["/financeiro", "Financeiro", Landmark],
    ],
  ],
  [
    "Cadastros",
    [
      ["/servicos", "Serviços", Stethoscope],
      ["/profissionais", "Equipe", UserCog],
      ["/config", "Config", Settings],
    ],
  ],
] as const

export default async function PainelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session?.clinica?.id) redirect("/login")

  async function sair() {
    "use server"
    await signOut({ redirectTo: "/login" })
  }

  const groups: NavGroup[] = GRUPOS_CONFIG.map(([titulo, links]) => ({
    titulo,
    links: links.map(([href, label, Icon]) => ({
      href,
      label,
      icon: <Icon size={18} strokeWidth={2} />,
    })),
  }))

  return (
    <div className="flex min-h-screen">
      <SidebarNav clinicaNome={session.clinica.nome} groups={groups} onSair={sair} />
      <div className="min-w-0 flex-1">
        <main className="mx-auto max-w-7xl px-4 py-8 pb-16 sm:px-8">{children}</main>
      </div>
    </div>
  )
}
