// Hash estável de uma linha importada, para não duplicar em reimportações.
export async function computeImportHash(parts) {
  const input = parts.filter(Boolean).join('|').toLowerCase()
  const enc = new TextEncoder().encode(input)
  const buf = await crypto.subtle.digest('SHA-256', enc)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
