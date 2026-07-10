import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { loginBloqueado, registrarFalhaLogin, limparTentativasLogin } from "@/lib/login-throttle"

declare module "next-auth" {
  interface Session {
    clinica: { id: string; nome: string }
  }
  interface User {
    clinicaNome?: string
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, senha: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").toLowerCase().trim()
        const senha = String(credentials?.senha ?? "")
        if (!email || !senha) return null
        // freio de força bruta — mesma mensagem genérica de credencial
        // inválida, não revela se a conta existe ou está temporariamente bloqueada
        if (loginBloqueado(email)) return null
        const clinica = await prisma.clinica.findUnique({ where: { email } })
        if (!clinica) {
          registrarFalhaLogin(email)
          return null
        }
        const ok = await bcrypt.compare(senha, clinica.senhaHash)
        if (!ok) {
          registrarFalhaLogin(email)
          return null
        }
        limparTentativasLogin(email)
        return { id: clinica.id, email: clinica.email, clinicaNome: clinica.nome }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.clinicaId = user.id
        token.clinicaNome = user.clinicaNome
      }
      return token
    },
    session({ session, token }) {
      session.clinica = {
        id: token.clinicaId as string,
        nome: (token.clinicaNome as string) ?? "",
      }
      return session
    },
  },
})

/** Retorna o clinicaId da sessão ou lança — toda server action/página do painel usa isso. */
export async function requireClinicaId(): Promise<string> {
  const session = await auth()
  if (!session?.clinica?.id) throw new Error("Não autenticado")
  return session.clinica.id
}
