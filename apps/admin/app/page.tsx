import Link from 'next/link'
import { ArrowRight, Armchair, Wallet, Package, ChartColumn } from 'lucide-react'
import { Pattern } from '@/components/pattern'
import { BrandMark } from '@/components/brand'

const FEATURES = [
  { icon: <Armchair />, title: 'Floor and orders', body: 'Every table, session code and guest request live. Counter, takeaway and phone orders in a few taps.' },
  { icon: <Wallet />, title: 'Bills and cash', body: 'Line-by-line bills that show who added what. Split, discount within limits, blind cash counts.' },
  { icon: <Package />, title: 'Stock and buying', body: 'Running-low lists, purchase orders to suppliers, waste and counts that keep costs honest.' },
  { icon: <ChartColumn />, title: 'Accounts and reports', body: 'Rent, bills and salaries due, credit customers to chase, and a clear profit picture each month.' },
]

export default function Landing() {
  return (
    <div className="a-land">
      <header className="a-land-nav">
        <Link href="/" className="a-row" aria-label="Puzzles home">
          <BrandMark />
          <span className="a-brand-text">
            <strong>Puzzles</strong>
            <span>Jhamsikhel, Lalitpur</span>
          </span>
        </Link>
        <Link href="/sign-in" className="m-btn m-btn-secondary">
          <span className="m-btn-label">Sign in</span>
        </Link>
      </header>

      <main className="a-land-hero">
        <div>
          <p className="a-eyebrow" style={{ marginBottom: 24 }}>For the owner and managers of Puzzles</p>
          <h1>
            The whole restaurant, <em>on one screen.</em>
          </h1>
          <p>Momo to monthly rent. See tonight&apos;s floor, settle bills, close the cash drawer and know what you owe, without leaving the counter.</p>
          <div className="a-land-cta">
            <Link href="/sign-in" className="m-btn m-btn-primary m-btn-lg">
              <span className="m-btn-label">
                Sign in to the dashboard
                <ArrowRight aria-hidden="true" />
              </span>
            </Link>
            <a href="#features" className="m-btn m-btn-ghost m-btn-lg">
              <span className="m-btn-label">What&apos;s inside</span>
            </a>
          </div>
        </div>

        <div className="a-land-visual" aria-hidden="true">
          <Pattern />
          <div className="a-land-float" style={{ left: 32, top: 32, width: 'min(280px, calc(100% - 64px))' }}>
            <span className="a-eyebrow">Sales today</span>
            <span className="a-num" style={{ font: '500 36px/1 var(--font-sans)', letterSpacing: '-.025em' }}>रू 1,42,380</span>
            <span className="a-small a-success">Up 12.4% on last Tuesday</span>
          </div>
          <div className="a-land-float" style={{ right: 32, top: '44%', width: 220 }}>
            <span className="m-status is-live" style={{ ['--c' as string]: 'var(--status-bill)' }}>Bill asked</span>
            <span style={{ font: '500 32px/1 var(--font-display)', letterSpacing: '-.02em' }}>Table 7</span>
            <span className="a-small a-muted">3 guests · 1h 18m</span>
          </div>
          <div className="a-land-float" style={{ left: 32, bottom: 32, width: 'min(300px, calc(100% - 64px))' }}>
            <span className="a-strong">12 items running low</span>
            <span className="a-small a-muted">Mutton, butter and LPG are below their minimum.</span>
          </div>
        </div>
      </main>

      <section id="features" className="a-land-feats" aria-label="What the dashboard covers">
        {FEATURES.map((f) => (
          <div key={f.title} className="a-land-feat">
            <span className="a-ico-disc t-accent">{f.icon}</span>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        ))}
      </section>

      <footer className="a-land-foot">
        <span>Puzzles · Jhamsikhel Road, Lalitpur</span>
        <span>Powered by Octate Studio</span>
      </footer>
    </div>
  )
}
