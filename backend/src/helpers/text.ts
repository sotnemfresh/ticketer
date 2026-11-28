export type InputError = { status: 400; message: string }

// undefined = not sent, null = cleared (empty string), string = trimmed value.
export function parseOptionalText(value: unknown, field: string, maxLength: number): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'string') {
    throw { status: 400, message: `${field} must be text` } satisfies InputError
  }

  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw { status: 400, message: `${field} must be at most ${maxLength} characters` } satisfies InputError
  }
  return trimmed || null
}
