'use client'

import { useEffect } from 'react'
import { useStore } from '@/lib/store'

export function BrandMark({ size }: { size?: number }) {
  const s = useStore()
  const logo = s.settings.logo
  useEffect(() => {
    if (!logo) return
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = logo
  }, [logo])
  const style = size ? { width: size, height: size, fontSize: size * 0.6 } : undefined
  return logo ? (
    <span className="a-brand-mark is-logo" style={style} aria-hidden="true">
      <img src={logo} alt="" />
    </span>
  ) : (
    <span className="a-brand-mark" style={style} aria-hidden="true">{(s.settings.restaurant || 'P').trim().charAt(0).toUpperCase()}</span>
  )
}
