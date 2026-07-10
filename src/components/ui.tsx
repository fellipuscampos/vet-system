/** Componentes básicos compartilhados, com Tailwind puro e sem lib de UI.
 * Identidade visual: verde institucional, laranja de destaque, sombra sutil
 * e ícones consistentes em toda a tela. */
import Link from "next/link"
import { CircleCheck, Circle } from "lucide-react"
import type { LucideIcon } from "lucide-react"

/** Checklist de primeiros passos no dashboard — some sozinho quando os passos
 * estiverem completos (sem "dispensar" persistido, mantém simples). */
export function OnboardingChecklist({
  passos,
}: {
  passos: { label: string; done: boolean; href: string }[]
}) {
  if (passos.every((p) => p.done)) return null
  return (
    <div className="mb-6 rounded-xl border border-brand-200 bg-brand-50 p-4">
      <p className="mb-2 text-sm font-semibold text-brand-800">Primeiros passos</p>
      <ul className="flex flex-col gap-1.5">
        {passos.map((p) => (
          <li key={p.label}>
            <Link
              href={p.href}
              className={`flex items-center gap-2 text-sm ${p.done ? "text-ink-muted line-through" : "text-brand-800 hover:underline"}`}
            >
              {p.done ? (
                <CircleCheck size={16} strokeWidth={2} className="shrink-0 text-brand-600" />
              ) : (
                <Circle size={16} strokeWidth={2} className="shrink-0 text-brand-400" />
              )}
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Card({
  children,
  alerta = false,
}: {
  children: React.ReactNode
  alerta?: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-4 text-sm shadow-sm transition-shadow ${
        alerta
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-neutral-200 bg-white text-ink-muted hover:shadow-md"
      }`}
    >
      {children}
    </div>
  )
}

/** Cabeçalho de página: título + subtítulo opcional + slot de ações à direita.
 * Substitui o <h1> cru repetido em toda página — dá hierarquia e um lugar
 * consistente pra CTAs (ex: ações rápidas do dashboard). */
export function PageHeader({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string
  subtitulo?: string
  children?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-ink-muted">{subtitulo}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function CardNum({
  valor,
  rotulo,
  alerta = false,
  extra,
  icon: Icon,
}: {
  valor: string | number
  rotulo: string
  alerta?: boolean
  extra?: string
  icon?: LucideIcon
}) {
  return (
    <Card alerta={alerta}>
      <div className="flex items-start gap-3">
        {Icon && (
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              alerta
                ? "bg-red-100 text-red-700"
                : "bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600"
            }`}
          >
            <Icon size={18} strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <span
            className={`block text-2xl font-bold leading-tight ${alerta ? "text-red-700" : "text-brand-800"}`}
          >
            {valor}
          </span>
          <span className="text-ink-muted">{rotulo}</span>
          {extra && <small className="block text-red-700">{extra}</small>}
        </div>
      </div>
    </Card>
  )
}

export function BtnLink({
  href,
  children,
  variante = "primario",
  externo = false,
}: {
  href: string
  children: React.ReactNode
  variante?: "primario" | "wa"
  externo?: boolean
}) {
  const cls = `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors ${
    variante === "wa"
      ? "bg-green-600 hover:bg-green-700"
      : "bg-brand-600 hover:bg-brand-700"
  }`
  if (externo)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
      </a>
    )
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  )
}

export function Btn({
  children,
  variante = "primario",
  disabled = false,
}: {
  children: React.ReactNode
  variante?: "primario" | "perigo" | "destaque"
  disabled?: boolean
}) {
  const cls =
    variante === "perigo"
      ? "text-sm text-red-700 underline hover:text-red-900 disabled:opacity-50"
      : variante === "destaque"
        ? "rounded-lg bg-brand-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
        : "rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:opacity-50"
  return (
    <button type="submit" disabled={disabled} className={cls}>
      {children}
    </button>
  )
}

export const inputCls =
  "rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm shadow-sm transition-shadow focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"

export function Campo({
  label,
  children,
  full = false,
}: {
  label: string
  children: React.ReactNode
  full?: boolean
}) {
  return (
    <label
      className={`flex flex-col gap-1 text-xs font-medium text-ink-muted ${full ? "col-span-full" : ""}`}
    >
      {label}
      {children}
    </label>
  )
}

export function FormGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
      {children}
    </div>
  )
}

export function Tabela({
  cabecalho,
  children,
}: {
  cabecalho: string[]
  children: React.ReactNode
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-neutral-50 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {cabecalho.map((h) => (
              <th key={h} className="px-3 py-2.5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100 [&>tr]:transition-colors [&>tr:hover]:bg-brand-50/40">
          {children}
        </tbody>
      </table>
    </div>
  )
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-3 rounded-xl border border-dashed border-neutral-200 bg-neutral-50/60 px-4 py-6 text-center text-sm text-ink-muted">
      {children}
    </div>
  )
}

/** Bloco de seção com cabeçalho (ícone + título) — usado pra agrupar tabelas
 * e conteúdo relacionado sem repetir <h2> cru em cada página. */
export function Secao({
  titulo,
  icon: Icon,
  children,
}: {
  titulo: string
  icon?: LucideIcon
  children: React.ReactNode
}) {
  return (
    <section className="mt-6 first:mt-0">
      <h2 className="mb-2 flex items-center gap-2 text-base font-semibold text-ink">
        {Icon && <Icon size={16} strokeWidth={2.25} className="text-brand-600" />}
        {titulo}
      </h2>
      {children}
    </section>
  )
}

export function AcaoBtn({
  children,
  tone = "neutro",
  icon: Icon,
  type = "button",
  ...props
}: {
  children: React.ReactNode
  tone?: "neutro" | "brand" | "perigo"
  icon?: LucideIcon
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const toneCls =
    tone === "perigo"
      ? "text-red-700 hover:bg-red-50"
      : tone === "brand"
        ? "text-brand-700 hover:bg-brand-50"
        : "text-ink-muted hover:bg-neutral-100"
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${toneCls}`}
    >
      {Icon && <Icon size={13} strokeWidth={2.25} />}
      {children}
    </button>
  )
}

export function Badge({
  children,
  tone = "brand",
}: {
  children: React.ReactNode
  tone?: "brand" | "accent" | "neutro"
}) {
  const cls =
    tone === "accent"
      ? "bg-orange-100 text-orange-700"
      : tone === "neutro"
        ? "bg-neutral-100 text-neutral-600"
        : "bg-brand-100 text-brand-700"
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {children}
    </span>
  )
}
