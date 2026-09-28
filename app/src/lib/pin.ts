export const PIN_LENGTH = 4

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function newSalt(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return toHex(bytes.buffer)
}

/** The PIN only guards against accidental child access; it is hashed so it is not stored in plain text. */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`)
  if (crypto.subtle) return toHex(await crypto.subtle.digest('SHA-256', data))
  // Insecure contexts (plain http, some old WebViews) have no SubtleCrypto; fall back to FNV-1a, a fast,
  // weak hash. vajeha.com is HTTPS-only (HSTS), so this should never run in production; it exists so a
  // local test copy still works. A PIN made here stays usable ("fnv-" hashes verify the same way).
  let h = 0x811c9dc5
  for (const byte of data) {
    h ^= byte
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `fnv-${h.toString(16)}`
}

export async function verifyPin(pin: string, salt: string | null, hash: string | null): Promise<boolean> {
  if (!salt || !hash) return false
  return (await hashPin(pin, salt)) === hash
}
