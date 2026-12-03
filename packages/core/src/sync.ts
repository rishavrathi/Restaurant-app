export type Path = (string | number)[]
export type Op = { o: 's'; p: Path; v: unknown } | { o: 'd'; p: Path } | { o: 'x'; p: Path; i: number; n: number; v: unknown[] }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

export function diff(a: unknown, b: unknown, path: Path = [], out: Op[] = []): Op[] {
  if (a === b) return out
  if (Array.isArray(a) && Array.isArray(b)) {
    let p = 0
    const min = Math.min(a.length, b.length)
    while (p < min && a[p] === b[p]) p++
    let s = 0
    while (s < min - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++
    const am = a.length - p - s
    const bm = b.length - p - s
    if (am === bm && am <= 8) {
      for (let i = p; i < p + am; i++) diff(a[i], b[i], [...path, i], out)
    } else out.push({ o: 'x', p: path, i: p, n: am, v: b.slice(p, p + bm) })
    return out
  }
  if (isObj(a) && isObj(b)) {
    for (const k in b) {
      if (b[k] === undefined) {
        if (a[k] !== undefined) out.push({ o: 'd', p: [...path, k] })
      } else if (a[k] !== b[k]) {
        if ((isObj(a[k]) && isObj(b[k])) || (Array.isArray(a[k]) && Array.isArray(b[k]))) diff(a[k], b[k], [...path, k], out)
        else out.push({ o: 's', p: [...path, k], v: b[k] })
      }
    }
    for (const k in a) if (!(k in b) && a[k] !== undefined) out.push({ o: 'd', p: [...path, k] })
    return out
  }
  out.push({ o: 's', p: path, v: b })
  return out
}

function clone(v: unknown): unknown {
  return Array.isArray(v) ? v.slice() : isObj(v) ? { ...v } : v
}

export function apply<T>(root: T, ops: Op[]): T {
  if (!ops.length) return root
  const top = { r: clone(root) } as Obj
  const fresh = new Set<unknown>([top.r])
  for (const op of ops) {
    const full: Path = ['r', ...op.p]
    let node = top as Obj | unknown[]
    for (let i = 0; i < full.length - (op.o === 'x' ? 0 : 1); i++) {
      const k = full[i]!
      const cur = (node as Obj)[k as string]
      let next = cur
      if (!fresh.has(cur)) {
        next = clone(cur ?? {})
        fresh.add(next)
        ;(node as Obj)[k as string] = next
      }
      node = next as Obj
    }
    if (op.o === 'x') (node as unknown[]).splice(op.i, op.n, ...op.v)
    else if (op.o === 'd') {
      const k = full[full.length - 1]!
      if (Array.isArray(node)) node.splice(k as number, 1)
      else delete (node as Obj)[k as string]
    } else (node as Obj)[full[full.length - 1] as string] = op.v
  }
  return top.r as T
}
