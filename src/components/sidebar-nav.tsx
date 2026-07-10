"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { PawPrint, LogOut } from "lucide-react"

export type NavLink = { href: string; label: string; icon: React.ReactNode }
export type NavGroup = { titulo: string; links: NavLink[] }

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase()
}

/** Sidebar fixa: rail só com ícones em telas estreitas, expande com rótulos
 * a partir de md — resolve o navbar de topo que quebrava em várias linhas
 * em monitores pequenos. Links agrupados por seção pra cortar a sensação de
 * lista plana quando há ~10 itens. */
export function SidebarNav({
  clinicaNome,
  groups,
  onSair,
}: {
  clinicaNome: string
  groups: NavGroup[]
  onSair: () => Promise<void>
}) {
  const pathname = usePathname()

  return (
    <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col bg-brand-800 print:hidden md:w-60">
      <div className="flex items-center gap-2.5 overflow-hidden px-3 py-4 md:px-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
          <PawPrint size={18} strokeWidth={2} />
        </span>
        <span className="hidden truncate font-bold text-white md:inline">{clinicaNome}</span>
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.titulo}>
            <p className="hidden px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-300/80 md:block">
              {group.titulo}
            </p>
            <div className="space-y-0.5">
              {group.links.map(({ href, label, icon }) => {
                const active = pathname === href || pathname.startsWith(href + "/")
                return (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-brand-600 text-white"
                        : "text-brand-100 hover:bg-brand-700 hover:text-white"
                    }`}
                  >
                    {active && (
                      <span className="absolute -left-2 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-orange-400 md:block" />
                    )}
                    {icon}
                    <span className="hidden md:inline">{label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-brand-700 p-2">
        <div className="hidden items-center gap-2.5 rounded-lg px-3 py-2 md:flex">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
            {iniciais(clinicaNome)}
          </span>
          <span className="truncate text-sm font-medium text-brand-100">{clinicaNome}</span>
        </div>
        <form action={onSair}>
          <button
            type="submit"
            title="Sair"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-200 transition-colors hover:bg-brand-700 hover:text-red-100"
          >
            <LogOut size={18} strokeWidth={2} />
            <span className="hidden md:inline">Sair</span>
          </button>
        </form>
      </div>
    </aside>
  )
}
