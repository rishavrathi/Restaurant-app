import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'
import { money, symbolFor, useStore } from '@resto/core'
import { duration } from '@resto/tokens'

export function useMoney() {
  const s = useStore()
  return { m: (paisa: number, decimals = false) => money(s, paisa, decimals), symbol: symbolFor(s) }
}

export function useCountUp(target: number, ms = duration.countUp) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    let alive = true
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!alive) return
      if (reduced) return setV(target)
      const start = Date.now()
      const tick = () => {
        const p = Math.min(1, (Date.now() - start) / ms)
        setV(Math.round(target * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      tick()
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [target, ms])
  return v
}
