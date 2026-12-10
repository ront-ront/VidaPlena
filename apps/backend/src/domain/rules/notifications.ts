export const notificationTemplates = [
  'report.ready',
  'audit.export_ready',
  'exam.result_received',
  'privacy.emergency_requested',
  'privacy.dpo_missing',
  'account.invited',
  'account.inactivity_review',
  'auth.account_locked',
  'auth.password_reset',
  'contact.verification_requested',
  'appointment.confirmed',
  'appointment.reminder',
  'appointment.cancelled',
  'appointment.cancelled_by_clinic',
  'appointment.rescheduled',
  'appointment.rescheduled_by_clinic',
  'appointment.schedule_changed',
  'waitlist.offered',
  'marketing.news',
  'patient.auto_booking_suspended',
] as const
export type NotificationTemplate = (typeof notificationTemplates)[number]
export type NotificationCategory = 'essential' | 'nonessential'
export type DeliveryChannel = 'email' | 'portal'
export interface NotificationPreferences {
  channels: DeliveryChannel[]
  nonEssentialOptOut: boolean
}
export const defaultNotificationPreferences: NotificationPreferences = {
  channels: ['email', 'portal'],
  nonEssentialOptOut: true,
}

export function notificationCategory(
  template: NotificationTemplate,
): NotificationCategory {
  return template === 'marketing.news' ? 'nonessential' : 'essential'
}

export function deliveryPolicy(
  category: NotificationCategory,
  preferences: NotificationPreferences,
  allowed: boolean,
  emailAvailable: boolean,
) {
  if (!allowed)
    return {
      channel: null,
      reason: 'consent_blocked',
      needsReceptionAttention: false,
    } as const
  if (category === 'nonessential' && preferences.nonEssentialOptOut)
    return {
      channel: null,
      reason: 'opted_out',
      needsReceptionAttention: false,
    } as const
  if (emailAvailable && preferences.channels.includes('email'))
    return {
      channel: 'email',
      reason: null,
      needsReceptionAttention: false,
    } as const
  if (category === 'essential' || preferences.channels.includes('portal'))
    return {
      channel: 'portal',
      reason: null,
      needsReceptionAttention: category === 'essential',
    } as const
  return {
    channel: null,
    reason: 'no_channel',
    needsReceptionAttention: false,
  } as const
}

export function safeNotificationText(template: NotificationTemplate): string {
  const texts: Record<NotificationTemplate, string> = {
    'audit.export_ready':
      'Sua exportação da trilha está pronta. Abra a área de auditoria para consultar.',
    'report.ready':
      'Seu relatório está pronto. Abra a área de relatórios para consultar.',
    'exam.result_received':
      'Um resultado de exame foi recebido. Consulte o prontuário pelo sistema.',
    'privacy.emergency_requested':
      'Há um acesso de urgência aguardando revisão na fila administrativa.',
    'privacy.dpo_missing':
      'Não há encarregado de dados designado. A revisão de urgência está na fila do admin.',
    'patient.auto_booking_suspended':
      'Há um paciente com autoagendamento suspenso por faltas. Consulte a agenda da recepção.',
    'auth.account_locked':
      'Um acesso foi temporariamente bloqueado por tentativas. Confira a segurança da conta.',
    'account.inactivity_review':
      'Há uma conta sem acesso recente aguardando revisão na administração.',
    'account.invited': 'Você recebeu um convite para acessar o VidaPlena.',
    'auth.password_reset': 'Foi solicitada a recuperação de seu acesso.',
    'contact.verification_requested':
      'Confirme seu contato para acessar o VidaPlena.',
    'appointment.confirmed':
      'Sua consulta foi confirmada. Consulte os detalhes no portal.',
    'appointment.reminder':
      'Você tem uma consulta próxima. Consulte os detalhes no portal.',
    'appointment.cancelled':
      'Sua consulta foi cancelada. Consulte os detalhes no portal.',
    'appointment.cancelled_by_clinic':
      'A clínica precisou cancelar sua consulta. Consulte os horários disponíveis no portal ou fale com a recepção para reagendar.',
    'appointment.rescheduled':
      'Sua consulta foi remarcada. Consulte os detalhes no portal.',
    'appointment.rescheduled_by_clinic':
      'A clínica precisou remarcar sua consulta. Consulte o novo horário no portal ou fale com a recepção para escolher outra opção.',
    'appointment.schedule_changed':
      'A clínica precisa ajustar sua consulta por alteração de disponibilidade. Procure a recepção para definir o novo horário.',
    'waitlist.offered':
      'Há um horário disponível para você. Consulte a oferta no portal.',
    'marketing.news': 'Há novidades da clínica disponíveis no portal.',
  }
  return texts[template]
}
