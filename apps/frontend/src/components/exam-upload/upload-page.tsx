'use client'
import { FileUp } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { selectClass } from '@/components/ui/select'
import { PanelHeading } from '@/components/workspaces/panel-heading'
import { myAccount } from '@/services/my-account'
import { UploadScope } from './upload-scope'

type Subject = { patientId: string; fullName: string }
export function ExamUploadPage({
  audience,
  patientId = '',
  orderDocumentId = '',
}: {
  audience: 'patient' | 'reception'
  patientId?: string
  orderDocumentId?: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes(audience === 'patient' ? 'patient' : 'receptionist'))
    return <ForbiddenState />
  if (
    (patientId && !z.uuid().safeParse(patientId).success) ||
    (orderDocumentId && !z.uuid().safeParse(orderDocumentId).success)
  )
    return (
      <ErrorState
        title="Pessoa ou pedido indisponível"
        nextStep="Volte ao histórico e escolha novamente uma pessoa e um pedido autorizado."
      />
    )
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <PanelHeading className="flex items-center gap-3 font-heading text-2xl font-semibold">
          <FileUp aria-hidden="true" className="size-7 shrink-0 text-primary" />
          Enviar resultado de exame
        </PanelHeading>
        <p className="text-sm leading-6 text-muted-foreground">
          Envie um resultado externo ou associe-o a um pedido da clínica. O
          arquivo é registrado para avaliação da equipe autorizada.
        </p>
      </header>
      {audience === 'patient' ? (
        <PatientSubjects
          key={user.id}
          self={
            user.patientId
              ? { patientId: user.patientId, fullName: user.profile.fullName }
              : null
          }
          hintPatientId={patientId}
          hintDocumentId={orderDocumentId}
        />
      ) : (
        <ReceptionSubject key={user.id} />
      )}
    </div>
  )
}
function PatientSubjects({
  self,
  hintPatientId,
  hintDocumentId,
}: {
  self: Subject | null
  hintPatientId: string
  hintDocumentId: string
}) {
  const [subjects, setSubjects] = useState<Subject[] | null>(null),
    [patientId, setPatientId] = useState(''),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [locked, setLocked] = useState(false),
    selfId = self?.patientId,
    selfName = self?.fullName
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload revalida representação e cadastro atuais.
  useEffect(() => {
    let active = true
    setSubjects(null)
    setError(false)
    myAccount
      .dependents()
      .then((page) => {
        if (!active) return
        const all = new Map<string, Subject>()
        if (selfId && selfName)
          all.set(selfId, { patientId: selfId, fullName: selfName })
        for (const item of page.items)
          if (item.status === 'active') all.set(item.patientId, item)
        if (hintPatientId && !all.has(hintPatientId)) {
          setError(true)
          return
        }
        setSubjects([...all.values()])
        setPatientId(hintPatientId || all.keys().next().value || '')
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [selfId, selfName, hintPatientId, reload])
  if (error)
    return (
      <ErrorState
        title="Pessoa indisponível"
        nextStep="Confira seus vínculos e consentimentos em Minha conta, ou fale com a clínica."
        onRetry={() => setReload((n) => n + 1)}
      />
    )
  if (!subjects) return <LoadingState label="Conferindo pessoas autorizadas…" />
  if (!subjects.length)
    return (
      <EmptyState
        title="Nenhuma pessoa vinculada"
        description="Confira o cadastro em Minha conta ou procure a recepção."
      />
    )
  const subject = subjects.find((item) => item.patientId === patientId)
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="result-subject">Resultado de quem?</Label>
        <select
          id="result-subject"
          className={selectClass}
          value={patientId}
          disabled={locked}
          onChange={(event) => setPatientId(event.target.value)}
        >
          {subjects.map((item) => (
            <option key={item.patientId} value={item.patientId}>
              {item.fullName}
              {item.patientId === selfId ? ' (você)' : ' (dependente)'}
            </option>
          ))}
        </select>
      </div>
      {subject && (
        <UploadScope
          key={patientId}
          subject={subject}
          audience="patient"
          hintDocumentId={patientId === hintPatientId ? hintDocumentId : ''}
          onLockedChange={setLocked}
        />
      )}
      <Link
        className="inline-flex min-h-11 items-center text-sm text-primary underline"
        href={`/meu-historico?patientId=${patientId}`}
      >
        Voltar ao meu histórico
      </Link>
    </>
  )
}
function ReceptionSubject() {
  const [cpf, setCpf] = useState(''),
    [subject, setSubject] = useState<Subject | null>(null),
    [busy, setBusy] = useState(false),
    [locked, setLocked] = useState(false),
    [error, setError] = useState('')
  async function identify() {
    if (busy || locked) return
    setBusy(true)
    setSubject(null)
    setError('')
    try {
      const { examUploads } = await import('@/services/exam-uploads')
      setSubject(await examUploads.candidate(cpf))
    } catch {
      setError(
        'Paciente não encontrado ou identificação não autorizada. Confira o CPF completo.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <form
        className="space-y-4 rounded-2xl border border-border bg-card p-5"
        onSubmit={(event) => {
          event.preventDefault()
          void identify()
        }}
      >
        <TextField
          id="result-cpf"
          label="CPF completo do paciente"
          value={cpf}
          maxLength={14}
          autoComplete="off"
          disabled={busy || locked}
          onChange={(event) => {
            setCpf(event.target.value)
            setSubject(null)
          }}
        />
        <Button
          type="submit"
          variant="outline"
          disabled={busy || locked || !cpf.trim()}
        >
          Identificar paciente
        </Button>
      </form>
      {error && <ErrorState title="Paciente indisponível" nextStep={error} />}{' '}
      {!subject ? (
        <EmptyState
          title="Identifique o paciente"
          description="Confirme a pessoa antes de enviar o resultado. A recepção recebe somente o protocolo, sem acesso ao conteúdo clínico."
        />
      ) : (
        <UploadScope
          key={subject.patientId}
          subject={subject}
          audience="reception"
          hintDocumentId=""
          onLockedChange={setLocked}
        />
      )}
    </>
  )
}
