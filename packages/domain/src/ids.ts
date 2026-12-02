import { uuidv7 } from 'uuidv7'

let seeded: { base: string; n: number; r: number } | null = null

const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function newId(): string {
  if (!seeded) return uuidv7()
  const n = (seeded.n++).toString(16).padStart(4, '0')
  return `${seeded.base.slice(0, 32)}${n}`.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, '$1-$2-$3-$4-$5')
}

export function random(): number {
  if (!seeded) return Math.random()
  seeded.r = (Math.imul(seeded.r ^ (seeded.r >>> 15), 2246822519) + 0x9e3779b9) >>> 0
  return seeded.r / 4294967296
}

export function withSeed<T>(seed: string, fn: () => T): T {
  const prev = seeded
  const hex = seed.replace(/-/g, '').toLowerCase()
  const base = /^[0-9a-f]{28,}$/.test(hex) ? hex.slice(0, 28) : [0, 1, 2, 3].map((i) => hash(`${seed}:${i}`).toString(16).padStart(8, '0')).join('').slice(0, 28)
  seeded = { base, n: 0, r: hash(seed) }
  try {
    return fn()
  } finally {
    seeded = prev
  }
}
