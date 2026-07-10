import type { Metadata } from "next"
import { Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
})

export const metadata: Metadata = {
  title: "Vet System",
  description: "Sistema de gestão pra clínica veterinária de bairro",
  // evita que o Chromium/Edge auto-detecte números (preço, telefone) como
  // link clicável com a cor azul padrão de link — achado real ao revisar
  // o visual: "R$ 80,00" aparecia azul sem nenhum <a> no código
  other: {
    "format-detection": "telephone=no, date=no, address=no, email=no",
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={jakarta.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  )
}
