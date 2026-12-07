export const attachmentFormats = [
  { contentType: 'application/pdf', extensions: ['.pdf'] },
  { contentType: 'image/jpeg', extensions: ['.jpg', '.jpeg'] },
  { contentType: 'image/png', extensions: ['.png'] },
] as const
export const recordingFormat = {
  contentType: 'video/webm',
  extensions: ['.webm'],
} as const
