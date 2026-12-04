export function validateClinicalUploadFile(
  file: File | null,
  policy: { formats: readonly string[]; maxBytes: number },
) {
  if (!file) return 'Selecione um arquivo.'
  const mimeByExtension: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
  }
  const mime = mimeByExtension[file.name.split('.').at(-1)?.toLowerCase() ?? '']
  if (
    !mime ||
    !policy.formats.some((format) => format === mime) ||
    (file.type && file.type !== mime)
  )
    return policy.formats.length === 3
      ? 'Selecione um PDF, JPG ou PNG com extensão e tipo correspondentes.'
      : 'Selecione um arquivo em um dos formatos permitidos, com extensão correspondente.'
  if (!file.size || file.size > policy.maxBytes)
    return 'O arquivo está vazio ou ultrapassa o limite informado pela clínica.'
  return ''
}

const labels: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
}
const extensions: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg,.jpeg',
  'image/png': '.png',
}
export const clinicalUploadFormatsLabel = (formats: readonly string[]) =>
  formats.map((value) => labels[value]).join(', ')
export const clinicalUploadAccept = (formats: readonly string[]) =>
  formats.map((value) => extensions[value]).join(',')
