import { apiFetch } from './api'

export async function fetchKnowledgeFile(documentId: string): Promise<Blob> {
  const response = await apiFetch(`/knowledge/documents/${documentId}/file`)
  return response.blob()
}

export async function downloadKnowledgeFile(
  documentId: string,
  filename: string,
): Promise<void> {
  const response = await apiFetch(
    `/knowledge/documents/${documentId}/file?download=true`,
  )
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000)
}
