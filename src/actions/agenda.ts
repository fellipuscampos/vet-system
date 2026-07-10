"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { requireClinicaId } from "@/lib/auth"
import { agoraHHMM, hojeISO } from "@/lib/dates"

const agendamentoSchema = z.object({
  petId: z.string().min(1, "Escolha um pet"),
  servicoId: z.string().min(1, "Escolha um serviço"),
  profissionalId: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  hora: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  observacoes: z.string().trim().optional(),
  encaixe: z.string().optional(),
})

export async function criarAgendamento(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = agendamentoSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const d = parsed.data

  const encaixe = d.encaixe === "on"
  const data = encaixe ? hojeISO() : d.data
  const hora = encaixe ? agoraHHMM() : d.hora
  if (!data || !hora) throw new Error("Data e hora são obrigatórias")

  // pet, serviço e profissional (se informado) precisam ser da clínica logada
  const [pet, servico, prof] = await Promise.all([
    prisma.pet.findFirst({ where: { id: d.petId, clinicaId } }),
    prisma.servico.findFirst({ where: { id: d.servicoId, clinicaId } }),
    d.profissionalId
      ? prisma.profissional.findFirst({ where: { id: d.profissionalId, clinicaId } })
      : null,
  ])
  if (!pet || !servico) throw new Error("Pet ou serviço não encontrado")
  if (d.profissionalId && !prof) throw new Error("Profissional não encontrado")

  await prisma.agendamento.create({
    data: {
      clinicaId,
      petId: d.petId,
      servicoId: d.servicoId,
      profissionalId: d.profissionalId || null,
      data,
      hora,
      observacoes: d.observacoes,
    },
  })
  revalidatePath("/agenda")
  revalidatePath("/dashboard")
}

export async function cancelarAgendamento(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const id = String(formData.get("id"))
  const status = String(formData.get("status"))
  if (status !== "CANCELADO" && status !== "FALTOU") throw new Error("Status inválido")
  await prisma.agendamento.updateMany({
    where: { id, clinicaId, status: "AGENDADO" },
    data: { status: status as "CANCELADO" | "FALTOU" },
  })
  revalidatePath("/agenda")
  revalidatePath("/dashboard")
}

const remarcarSchema = z.object({
  id: z.string().min(1),
  servicoId: z.string().min(1, "Escolha um serviço"),
  profissionalId: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  hora: z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida"),
  observacoes: z.string().trim().optional(),
})

export async function remarcarAgendamento(formData: FormData) {
  const clinicaId = await requireClinicaId()
  const parsed = remarcarSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) throw new Error(parsed.error.issues[0].message)
  const d = parsed.data

  const [servico, prof] = await Promise.all([
    prisma.servico.findFirst({ where: { id: d.servicoId, clinicaId } }),
    d.profissionalId
      ? prisma.profissional.findFirst({ where: { id: d.profissionalId, clinicaId } })
      : null,
  ])
  if (!servico) throw new Error("Serviço não encontrado")
  if (d.profissionalId && !prof) throw new Error("Profissional não encontrado")

  // só remarca se ainda estiver AGENDADO — atendimento concluído não se remarca
  const upd = await prisma.agendamento.updateMany({
    where: { id: d.id, clinicaId, status: "AGENDADO" },
    data: {
      servicoId: d.servicoId,
      profissionalId: d.profissionalId || null,
      data: d.data,
      hora: d.hora,
      observacoes: d.observacoes,
    },
  })
  if (upd.count === 0) throw new Error("Agendamento não encontrado ou já foi fechado")
  revalidatePath("/agenda")
  revalidatePath("/dashboard")
}
