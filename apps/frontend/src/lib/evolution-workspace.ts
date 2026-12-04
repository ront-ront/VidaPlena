import { ApiError } from '@/services/api-client'
import {
  clinicalEvolutions,
  type Evolution,
  type EvolutionForm,
  type EvolutionReceipt,
  emptyEvolutionForm,
  evolutionForm,
  type FinalizedEvolution,
} from '@/services/clinical-evolutions'

export const EVOLUTION_AUTOSAVE_MS = 30000
type Phase =
  | 'loading'
  | 'ready'
  | 'saving'
  | 'error'
  | 'conflict'
  | 'finalizing'
  | 'finalized'
  | 'denied'
type Snapshot = {
  phase: Phase
  form: EvolutionForm
  receipt: EvolutionReceipt | null
  remote: Evolution | null
  finalized: FinalizedEvolution | null
  dirty: boolean
  message: string
  recovered: boolean
  loaded: boolean
}
type Command = {
  form: EvolutionForm
  receipt: EvolutionReceipt | null
  nonce: string
  includeDiagnoses: boolean
}
const equal = (a: EvolutionForm, b: EvolutionForm) =>
  JSON.stringify(a) === JSON.stringify(b)

// PHI stays in this tab's memory only. Authorization is revalidated before revealing it.
const workspaces = new Map<string, EvolutionWorkspace>()
const addendumBuffers = new Map<
  string,
  { userId: string; reason: string; correction: string }
>()
const activeAddenda = new Set<string>()
const clinicalForms = new Map<string, { userId: string; value: unknown }>()
const activeClinicalForms = new Set<string>()
const bufferListeners = new Set<() => void>()
function notifyBuffers() {
  for (const listener of bufferListeners) listener()
}
export function bindEvolutionUser(userId: string) {
  for (const [key, value] of workspaces)
    if (value.userId !== userId) workspaces.delete(key)
  for (const [key, value] of addendumBuffers)
    if (value.userId !== userId) {
      addendumBuffers.delete(key)
      activeAddenda.delete(key)
    }
  for (const [key, value] of clinicalForms)
    if (value.userId !== userId) {
      clinicalForms.delete(key)
      activeClinicalForms.delete(key)
    }
  notifyBuffers()
}
export function hasUnsavedEvolutions() {
  return (
    addendumBuffers.size > 0 ||
    clinicalForms.size > 0 ||
    [...workspaces.values()].some((w) => w.snapshot().dirty || w.inFlight)
  )
}
export function readAddendumBuffer(key: string) {
  return addendumBuffers.get(key)
}
export function readClinicalFormBuffer(key: string): unknown {
  return clinicalForms.get(key)?.value
}
export function writeClinicalFormBuffer(
  key: string,
  userId: string,
  value: unknown,
) {
  if (value === undefined) clinicalForms.delete(key)
  else clinicalForms.set(key, { userId, value })
  notifyBuffers()
}
export function attachClinicalForm(key: string) {
  activeClinicalForms.add(key)
  return () => {
    activeClinicalForms.delete(key)
  }
}
export function writeAddendumBuffer(
  key: string,
  userId: string,
  reason: string,
  correction: string,
) {
  if (reason || correction)
    addendumBuffers.set(key, { userId, reason, correction })
  else addendumBuffers.delete(key)
  notifyBuffers()
}
export function attachAddendum(key: string) {
  activeAddenda.add(key)
  return () => {
    activeAddenda.delete(key)
  }
}
export function subscribeEvolutionBuffers(listener: () => void) {
  bufferListeners.add(listener)
  return () => {
    bufferListeners.delete(listener)
  }
}
export function evolutionWorkspace(
  userId: string,
  patientId: string,
  encounterId: string,
) {
  const key = `${userId}:${patientId}:${encounterId}`
  let value = workspaces.get(key)
  if (!value) {
    value = new EvolutionWorkspace(userId, patientId, encounterId)
    workspaces.set(key, value)
  }
  return value
}
export function confirmLeavingEvolution() {
  return (
    !(
      [...workspaces.values()].some((w) => w.activeChanges) ||
      [...activeAddenda].some((key) => addendumBuffers.has(key)) ||
      [...activeClinicalForms].some((key) => clinicalForms.has(key))
    ) ||
    window.confirm(
      'Há texto clínico ainda não salvo. Salve antes de sair. Se continuar nesta aba, ele poderá ser recuperado após nova autorização; ao fechar ou recarregar, alterações não sincronizadas podem ser perdidas. Deseja sair?',
    )
  )
}

export class EvolutionWorkspace {
  private data: Snapshot = {
    phase: 'loading',
    form: emptyEvolutionForm(),
    receipt: null,
    remote: null,
    finalized: null,
    dirty: false,
    message: '',
    recovered: false,
    loaded: false,
  }
  private persisted = emptyEvolutionForm()
  private listeners = new Set<() => void>()
  private pending: Command | null = null
  private loadGeneration = 0
  private initialized = false
  private explicitReview = false
  private saving: Promise<boolean> | null = null
  private finalizing: Promise<void> | null = null
  private views = 0
  get activeChanges() {
    return this.views > 0 && (this.data.dirty || this.inFlight)
  }
  attach() {
    this.views++
    return () => {
      this.views = Math.max(0, this.views - 1)
    }
  }
  get inFlight() {
    return !!this.saving || !!this.finalizing
  }
  constructor(
    readonly userId: string,
    readonly patientId: string,
    readonly encounterId: string,
  ) {}
  snapshot = () => this.data
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  private update(value: Partial<Snapshot>) {
    this.data = { ...this.data, ...value }
    for (const listener of this.listeners) listener()
    notifyBuffers()
  }
  private assertScope(value: Evolution) {
    if (
      value.patientId !== this.patientId ||
      value.encounterId !== this.encounterId
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  }
  async load() {
    const generation = ++this.loadGeneration
    this.update({ phase: 'loading', message: '', loaded: false })
    try {
      // A write already sent may have committed while the screen was unmounted.
      if (this.saving) await this.saving
      if (this.finalizing) await this.finalizing
      const remote = await clinicalEvolutions.lookup(this.encounterId)
      if (generation !== this.loadGeneration) return
      if (remote) this.assertScope(remote)
      if (this.data.dirty) {
        // Never overwrite a local buffer implicitly, including after a lost response.
        this.update({
          phase: 'conflict',
          remote,
          message:
            'Há texto não sincronizado nesta aba. Compare com a versão persistida antes de continuar.',
          recovered: true,
          loaded: true,
        })
      } else this.adopt(remote)
    } catch (error) {
      if (generation === this.loadGeneration) this.failure(error)
    }
  }
  private adopt(remote: Evolution | null) {
    this.explicitReview = false
    this.pending = null
    this.initialized = true
    this.persisted = remote ? evolutionForm(remote) : emptyEvolutionForm()
    this.update({
      phase: remote?.status === 'finalized' ? 'finalized' : 'ready',
      form: this.persisted,
      receipt: remote?.status === 'draft' ? remote : null,
      finalized: remote?.status === 'finalized' ? remote : null,
      remote: null,
      dirty: false,
      message: '',
      recovered: false,
      loaded: true,
    })
  }
  edit(form: EvolutionForm) {
    if (
      !this.initialized ||
      ['loading', 'denied', 'finalizing', 'finalized'].includes(this.data.phase)
    )
      return
    this.update({
      form,
      dirty: !equal(form, this.persisted),
      message: this.data.phase === 'ready' ? '' : this.data.message,
    })
  }
  private failure(error: unknown) {
    const denied =
      error instanceof ApiError && [401, 403, 404].includes(error.status)
    this.update({
      phase: denied ? 'denied' : 'error',
      message: denied
        ? 'Acesso indisponível. O texto não sincronizado permanece somente nesta aba; entre novamente com a mesma conta e revalide o atendimento.'
        : 'Não foi possível confirmar o salvamento. Seu texto permanece nesta aba. Tente salvar novamente ou compare com o servidor.',
    })
  }
  async compare() {
    if (this.inFlight) return
    try {
      const remote = await clinicalEvolutions.lookup(this.encounterId)
      if (remote) this.assertScope(remote)
      this.update({
        phase: 'conflict',
        remote,
        message:
          'Compare as versões. Nenhuma alteração local foi enviada sobre a versão do servidor.',
      })
    } catch (error) {
      this.failure(error)
    }
  }
  adoptServer() {
    if (this.data.phase === 'conflict') this.adopt(this.data.remote)
  }
  keepLocal() {
    if (
      this.data.phase !== 'conflict' ||
      this.data.remote?.status === 'finalized'
    )
      return
    const remote = this.data.remote
    this.persisted = remote ? evolutionForm(remote) : emptyEvolutionForm()
    this.pending = null
    this.explicitReview = true
    this.initialized = true
    this.update({
      receipt: remote?.status === 'draft' ? remote : null,
      remote: null,
      phase: 'ready',
      dirty: !equal(this.data.form, this.persisted),
      message:
        'Texto local mantido para revisão. Salve explicitamente para gravar sobre a versão comparada.',
    })
  }
  autoSave(): Promise<boolean> {
    if (!this.data.dirty || this.explicitReview) return Promise.resolve(false)
    return this.save()
  }
  save(): Promise<boolean> {
    if (this.saving) return this.saving
    if (
      !this.initialized ||
      ['loading', 'denied', 'conflict', 'finalizing', 'finalized'].includes(
        this.data.phase,
      )
    )
      return Promise.resolve(false)
    if (!this.data.dirty && !this.pending && this.data.receipt) {
      this.update({ phase: 'ready', message: '' })
      return Promise.resolve(true)
    }
    this.explicitReview = false
    this.saving = this.performSave().finally(() => {
      this.saving = null
      notifyBuffers()
    })
    return this.saving
  }
  private async performSave() {
    const command = this.pending ?? {
      form: this.data.form,
      receipt: this.data.receipt,
      nonce: crypto.randomUUID(),
      includeDiagnoses:
        JSON.stringify(this.data.form.diagnosisCodes) !==
        JSON.stringify(this.persisted.diagnosisCodes),
    }
    this.pending = command
    this.update({ phase: 'saving', message: '' })
    try {
      const result = command.receipt
        ? await clinicalEvolutions.patch(
            command.receipt.evolutionId,
            command.form,
            command.receipt.draftVersion,
            command.nonce,
            command.includeDiagnoses,
          )
        : await clinicalEvolutions.create(this.encounterId, command.form)
      if (command.receipt && result.evolutionId !== command.receipt.evolutionId)
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      this.pending = null
      this.persisted = command.form
      this.update({
        phase: 'ready',
        receipt: result,
        dirty: !equal(this.data.form, command.form),
        message: '',
        recovered: false,
      })
      return !this.data.dirty
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // A conflict is not a retry authorization. Fetch authorized content for comparison.
        try {
          const remote = await clinicalEvolutions.lookup(this.encounterId)
          if (remote) this.assertScope(remote)
          this.update({
            phase: 'conflict',
            remote,
            message:
              'Outra versão foi gravada ou a evolução foi finalizada. Compare antes de continuar; seu texto foi preservado.',
          })
        } catch (readError) {
          this.failure(readError)
        }
      } else {
        // Validation errors did not commit; let the author correct the next command.
        if (error instanceof ApiError && [400, 422].includes(error.status))
          this.pending = null
        this.failure(error)
      }
      return false
    }
  }
  finalize(): Promise<void> {
    if (this.finalizing) return this.finalizing
    this.finalizing = this.performFinalize().finally(() => {
      this.finalizing = null
      notifyBuffers()
    })
    return this.finalizing
  }
  private async performFinalize() {
    if (
      !(await this.save()) ||
      !this.data.receipt ||
      this.data.dirty ||
      this.data.phase !== 'ready'
    )
      return
    const receipt = this.data.receipt
    this.update({ phase: 'finalizing', message: '' })
    try {
      await clinicalEvolutions.finalize(
        receipt.evolutionId,
        receipt.draftVersion,
      )
      const remote = await clinicalEvolutions.read(receipt.evolutionId)
      this.assertScope(remote)
      if (remote.status !== 'finalized')
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      this.adopt(remote)
    } catch (error) {
      // The response can be lost after commit. Inspect, never blindly re-finalize.
      try {
        const remote = await clinicalEvolutions.read(receipt.evolutionId)
        this.assertScope(remote)
        if (remote.status === 'finalized') this.adopt(remote)
        else
          this.update({
            phase: 'conflict',
            remote,
            message:
              'A finalização não foi confirmada. Confira a versão persistida antes de tentar novamente.',
          })
      } catch {
        this.failure(error)
      }
    }
  }
}
