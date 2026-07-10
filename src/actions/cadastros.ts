"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { reaisToCents } from "@/lib/money"
import { clampPercentual } from "@/lib/fiado"

// ------------------------------------------------------------------ tutores --

const tutorSchema = z.object({
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  telefone: z.string().trim().optional(),
  email: z.string().trim().toLowerCase().email("Email inválido").optional().or(z.literal("")),
  endereco: z.string().trim().optional(),
})

export async function criarTutor(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = tutorSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  await prisma.tutor.create({ data: { clinicaId, ...parsed.data } })
  revalidatePath("/tutores")
}

export async function editarTutor(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  const parsed = tutorSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const upd = await prisma.tutor.updateMany({
    where: { id, clinicaId },
    data: parsed.data,
  })
  if (upd.count === 0) throw new Error("Tutor não encontrado")
  revalidatePath(`/tutores/${id}`)
  revalidatePath("/tutores")
}

// --------------------------------------------------------------------- pets --

const petSchema = z.object({
  tutorId: z.string().min(1),
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  especie: z.enum(["CAO", "GATO", "OUTRO"]).default("CAO"),
  raca: z.string().trim().optional(),
  dataNascimento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data de nascimento inválida")
    .optional()
    .or(z.literal("")),
  idadeEstimada: z.string().trim().optional(),
  sexo: z.string().optional(),
  porte: z.string().optional(),
  pesoKg: z.coerce.number().positive().optional(),
  castrado: z.coerce.boolean().default(false),
  corPelagem: z.string().trim().optional(),
  alergiasObs: z.string().trim().optional(),
})

export async function criarPet(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const raw = Object.fromEntries(formData)
  const parsed = petSchema.safeParse({
    ...raw,
    pesoKg: raw.pesoKg || undefined,
    castrado: raw.castrado === "on",
  })
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const { tutorId, dataNascimento, ...resto } = parsed.data

  // tutor precisa ser da clínica logada
  const tutor = await prisma.tutor.findFirst({ where: { id: tutorId, clinicaId } })
  if (!tutor) throw new Error("Tutor não encontrado")

  await prisma.pet.create({
    data: {
      clinicaId,
      tutorId,
      ...resto,
      dataNascimento: dataNascimento ? new Date(dataNascimento) : null,
    },
  })
  revalidatePath(`/tutores/${tutorId}`)
}

const petEditSchema = petSchema
  .omit({ tutorId: true })
  .extend({ status: z.enum(["ATIVO", "OBITO", "PERDIDO"]).default("ATIVO") })

export async function editarPet(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  const raw = Object.fromEntries(formData)
  const parsed = petEditSchema.safeParse({
    ...raw,
    pesoKg: raw.pesoKg || undefined,
    castrado: raw.castrado === "on",
  })
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const { dataNascimento, ...resto } = parsed.data

  const pet = await prisma.pet.findFirst({ where: { id, clinicaId } })
  if (!pet) throw new Error("Pet não encontrado")

  await prisma.pet.update({
    where: { id },
    data: { ...resto, dataNascimento: dataNascimento ? new Date(dataNascimento) : null },
  })
  revalidatePath(`/tutores/${pet.tutorId}`)
  revalidatePath(`/pets/${id}`)
}

// ----------------------------------------------------------------- serviços --

const servicoSchema = z.object({
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  preco: z.string().min(1, "Preço é obrigatório"),
  duracaoMin: z.coerce.number().int().positive().default(30),
  comissaoOverride: z.string().trim().optional(),
})

/** "" (em branco) vira null (usa o padrão do vet); senão, clampa 0-100. */
function parseComissaoOverride(raw: string | undefined): number | null {
  if (!raw || raw.trim() === "") return null
  return clampPercentual(raw)
}

export async function criarServico(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = servicoSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const precoCents = reaisToCents(parsed.data.preco)
  if (precoCents <= 0) throw new Error("Preço precisa ser maior que zero")
  await prisma.servico.create({
    data: {
      clinicaId,
      nome: parsed.data.nome,
      precoCents,
      duracaoMin: parsed.data.duracaoMin,
      comissaoPercentualOverride: parseComissaoOverride(parsed.data.comissaoOverride),
    },
  })
  revalidatePath("/servicos")
}

export async function desativarServico(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  await prisma.servico.updateMany({
    where: { id, clinicaId },
    data: { ativo: false },
  })
  revalidatePath("/servicos")
}

const servicoEditSchema = servicoSchema.extend({
  ativo: z.coerce.boolean().default(true),
})

export async function editarServico(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  const raw = Object.fromEntries(formData)
  const parsed = servicoEditSchema.safeParse({ ...raw, ativo: raw.ativo === "on" })
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const precoCents = reaisToCents(parsed.data.preco)
  if (precoCents <= 0) throw new Error("Preço precisa ser maior que zero")
  const upd = await prisma.servico.updateMany({
    where: { id, clinicaId },
    data: {
      nome: parsed.data.nome,
      precoCents,
      duracaoMin: parsed.data.duracaoMin,
      ativo: parsed.data.ativo,
      comissaoPercentualOverride: parseComissaoOverride(parsed.data.comissaoOverride),
    },
  })
  if (upd.count === 0) throw new Error("Serviço não encontrado")
  revalidatePath("/servicos")
}

// ------------------------------------------------------------- profissionais --

const profissionalSchema = z.object({
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  crmv: z.string().trim().optional(),
  telefone: z.string().trim().optional(),
  comissaoPercentual: z.coerce.number().min(0).max(100).default(0),
})

export async function criarProfissional(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = profissionalSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  await prisma.profissional.create({ data: { clinicaId, ...parsed.data } })
  revalidatePath("/profissionais")
}

const profissionalEditSchema = profissionalSchema.extend({
  ativo: z.coerce.boolean().default(true),
})

export async function editarProfissional(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  const raw = Object.fromEntries(formData)
  const parsed = profissionalEditSchema.safeParse({ ...raw, ativo: raw.ativo === "on" })
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const upd = await prisma.profissional.updateMany({
    where: { id, clinicaId },
    data: parsed.data,
  })
  if (upd.count === 0) throw new Error("Profissional não encontrado")
  revalidatePath("/profissionais")
}

// ------------------------------------------------------------------- config --

const configSchema = z.object({
  nome: z.string().trim().min(1, "Nome é obrigatório"),
  telefone: z.string().trim().optional(),
  endereco: z.string().trim().optional(),
  pixChave: z.string().trim().optional(),
  limiteFiado: z.string().default("300"),
})

export async function salvarConfig(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = configSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const limiteFiadoCents = reaisToCents(parsed.data.limiteFiado)
  if (limiteFiadoCents < 0) throw new Error("Limite de fiado não pode ser negativo")
  await prisma.clinica.update({
    where: { id: clinicaId },
    data: {
      nome: parsed.data.nome,
      telefone: parsed.data.telefone,
      endereco: parsed.data.endereco,
      pixChave: parsed.data.pixChave,
      limiteFiadoCents,
    },
  })
  revalidatePath("/config")
}
