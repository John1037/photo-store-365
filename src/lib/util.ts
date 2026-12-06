/** Run at most `n` async tasks at once. */
export function createLimiter(n: number) {
  let active = 0
  const waiting: (() => void)[] = []
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= n) await new Promise<void>((resolve) => waiting.push(resolve))
    active++
    try {
      return await fn()
    } finally {
      active--
      waiting.shift()?.()
    }
  }
}

export const naturalCompare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

/**
 * Capitalise the first letter of each all-lowercase word. Words that already
 * contain a capital (iPhone, NYC, McDonald) are left exactly as they are.
 */
export function capitalizeWords(s: string) {
  return s.replace(/[^\s\-_.()]+/gu, (word) =>
    /\p{Lu}/u.test(word) ? word : word.replace(/^\p{Ll}/u, (ch) => ch.toUpperCase()),
  )
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
