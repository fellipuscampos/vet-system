"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarClock, MessageCircle, XCircle, UserX } from "lucide-react"
import { cancelarAgendamento, remarcarAgendamento } from "@/actions/agenda"
import { formatBRL } from "@/lib/money"
import { BtnLink, AcaoBtn, Btn, Campo, inputCls } from "@/components/ui"
import { Modal } from "@/components/modal"

interface Servico {
  id: string
  nome: string
  precoCents: number
}
interface Prof {
  id: string
  nome: string
}
interface Agendamento {
  id: string
  data: string
  hora: string
  status: string
  servicoId: string
  profissionalId: string | null
  petNome: string
  tutorNome: string
  servicoNome: string
  servicoPrecoCents: number
  profissionalNome: string | null
}

export function LinhaAgendamento({
  ag,
  servicos,
  profs,
  lembreteHref,
}: {
  ag: Agendamento
  servicos: Servico[]
  profs: Prof[]
  lembreteHref: string | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <>
      <tr className={ag.status !== "AGENDADO" ? "opacity-50" : ""}>
        <td className="px-3 py-2">{ag.hora}</td>
        <td className="px-3 py-2">{ag.petNome}</td>
        <td className="px-3 py-2">{ag.tutorNome}</td>
        <td className="px-3 py-2">
          {ag.servicoNome} ({formatBRL(ag.servicoPrecoCents)})
        </td>
        <td className="px-3 py-2">{ag.profissionalNome ?? "—"}</td>
        <td className="px-3 py-2 lowercase">{ag.status}</td>
        <td className="flex flex-wrap items-center gap-1 px-3 py-2">
          {ag.status === "AGENDADO" && (
            <>
              <BtnLink href={`/atender/${ag.id}`}>Atender</BtnLink>
              <AcaoBtn tone="brand" icon={CalendarClock} onClick={() => setOpen(true)}>
                Remarcar
              </AcaoBtn>
              {lembreteHref && (
                <BtnLink href={lembreteHref} variante="wa" externo>
                  <MessageCircle size={14} strokeWidth={2} />
                  Lembrete
                </BtnLink>
              )}
              <form
                action={(fd) =>
                  startTransition(async () => {
                    await cancelarAgendamento(fd)
                    router.refresh()
                  })
                }
                className="inline-flex gap-1"
                onSubmit={(e) => {
                  const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
                  const msg =
                    submitter?.value === "FALTOU"
                      ? `Marcar que ${ag.tutorNome} faltou nesse horário?`
                      : `Cancelar o agendamento de ${ag.petNome} (${ag.hora})?`
                  if (!window.confirm(msg)) e.preventDefault()
                }}
              >
                <input type="hidden" name="id" value={ag.id} />
                <AcaoBtn tone="perigo" icon={XCircle} type="submit" name="status" value="CANCELADO">
                  Cancelar
                </AcaoBtn>
                <AcaoBtn tone="perigo" icon={UserX} type="submit" name="status" value="FALTOU">
                  Faltou
                </AcaoBtn>
              </form>
            </>
          )}
        </td>
      </tr>
      <Modal open={open} onClose={() => setOpen(false)} title="Remarcar agendamento">
        <form
          action={(fd) =>
            startTransition(async () => {
              try {
                await remarcarAgendamento(fd)
                setOpen(false)
                setErro(null)
                router.refresh()
              } catch (e) {
                setErro(e instanceof Error ? e.message : "Erro ao salvar")
              }
            })
          }
          className="flex flex-col gap-3"
        >
          {erro && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          )}
          <input type="hidden" name="id" value={ag.id} />
          <Campo label="Serviço">
            <select name="servicoId" defaultValue={ag.servicoId} className={inputCls}>
              {servicos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome} — {formatBRL(s.precoCents)}
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Veterinário">
            <select name="profissionalId" defaultValue={ag.profissionalId ?? ""} className={inputCls}>
              <option value="">definir na hora</option>
              {profs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Data">
            <input
              type="date"
              name="data"
              defaultValue={ag.data}
              data-testid="remarcar-data"
              className={inputCls}
            />
          </Campo>
          <Campo label="Hora">
            <input
              type="time"
              name="hora"
              defaultValue={ag.hora}
              data-testid="remarcar-hora"
              className={inputCls}
            />
          </Campo>
          <div className="mt-1 flex items-center gap-3">
            <Btn disabled={pending}>{pending ? "Salvando..." : "Salvar"}</Btn>
            <AcaoBtn tone="neutro" onClick={() => setOpen(false)}>
              Cancelar
            </AcaoBtn>
          </div>
        </form>
      </Modal>
    </>
  )
}
