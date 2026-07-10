#!/usr/bin/env node
// Backup manual do dev.db (SQLite) — não substitui migrar pra Postgres
// gerenciado antes de operar com clínicas reais em produção (ver README),
// mas cobre o risco imediato de perder prontuário/fiado de clínicas beta
// por não ter cópia nenhuma do arquivo único do banco.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs"
import { join } from "node:path"

const RAIZ = join(import.meta.dirname, "..")
const DB = join(RAIZ, "dev.db")
const PASTA_BACKUPS = join(RAIZ, "backups")
const MANTER_ULTIMOS = 20

if (!existsSync(DB)) {
  console.error("dev.db não encontrado — nada pra fazer backup.")
  process.exit(1)
}

mkdirSync(PASTA_BACKUPS, { recursive: true })

const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
const destino = join(PASTA_BACKUPS, `dev-${timestamp}.db`)
copyFileSync(DB, destino)
console.log(`Backup criado: ${destino}`)

const backups = readdirSync(PASTA_BACKUPS)
  .filter((f) => f.startsWith("dev-") && f.endsWith(".db"))
  .map((f) => ({ nome: f, mtime: statSync(join(PASTA_BACKUPS, f)).mtimeMs }))
  .sort((a, b) => b.mtime - a.mtime)

for (const antigo of backups.slice(MANTER_ULTIMOS)) {
  unlinkSync(join(PASTA_BACKUPS, antigo.nome))
  console.log(`Backup antigo removido: ${antigo.nome}`)
}
