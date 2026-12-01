import Link from 'next/link'
import { ArrowRight, Check, Heart } from 'lucide-react'
import { Pattern } from '@/components/pattern'
import { BrandMark } from '@/components/brand'

const ROWS = [
  {
    id: 'service',
    eyebrow: 'Service',
    title: 'Every table, live, from the counter.',
    body: 'The floor plan shows who is seated, who has ordered and who wants the bill. Orders move from the counter to the kitchen and back without a shout across the room.',
    points: ['Table status with timers and guest requests', 'Counter, takeaway and phone orders in a few taps', 'Kitchen states from sent to served'],
    shot: 'floor',
    alt: 'Floor screen showing tables by area with their status and time seated',
  },
  {
    id: 'money',
    eyebrow: 'Bills and cash',
    title: 'Bills that add up, drawers that balance.',
    body: 'Each bill shows who added what. Discounts stay within the limits you set, and the cash shift closes with a blind count so the drawer tells the truth.',
    points: ['Split, discount and refund with approval', 'QR, cash, card and credit tracked apart', 'Blind cash counts at close'],
    shot: 'cash',
    alt: 'Cash shift screen with expected cash, counted cash and the difference',
  },
  {
    id: 'stock',
    eyebrow: 'Kitchen and stock',
    title: 'Know what runs low before service does.',
    body: 'Stock levels drop as dishes sell. When mutton or LPG falls under its minimum, it lands on a list you can turn into a purchase order in one go.',
    points: ['Running-low list with minimums', 'Purchase orders to your suppliers', 'Waste and counts that keep costs honest'],
    shot: 'stock',
    alt: 'Stock screen listing items, quantities on hand and which ones are low',
  },
]

const GALLERY = [
  { shot: 'orders', title: 'Orders', body: 'Open tickets by table and channel.' },
  { shot: 'payables', title: 'To pay', body: 'Rent, utilities and salaries with due dates.' },
  { shot: 'reports', title: 'Reports', body: 'Sales, best sellers and busy hours.' },
]

const DAY = [
  { time: '10:30', title: 'Open the cash shift', body: 'Count the float in. The drawer is yours until close.' },
  { time: '12:00', title: 'Lunch service', body: 'Seat tables, send orders, watch the floor fill and empty.' },
  { time: '16:00', title: 'Receive the delivery', body: 'Check the supplier’s goods against the purchase order.' },
  { time: '19:30', title: 'Dinner rush', body: 'Bills asked for show up in rose. Nobody waits for the check.' },
  { time: '23:00', title: 'Close the drawer', body: 'Blind count, approve the difference, see the day’s takings.' },
]

const NAV = [
  { href: '#service', label: 'Service' },
  { href: '#money', label: 'Bills and cash' },
  { href: '#stock', label: 'Stock' },
  { href: '#screens', label: 'Screens' },
  { href: '#day', label: 'A day at Puzzles' },
]

function Shot({ name, alt, crop, priority }: { name: string; alt: string; crop?: boolean; priority?: boolean }) {
  return (
    <figure className={crop ? 'a-shot is-crop' : 'a-shot'}>
      <img src={`/shots/${name}.webp`} alt={alt} width={2880} height={1800} loading={priority ? 'eager' : 'lazy'} decoding="async" />
    </figure>
  )
}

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
        <nav className="a-land-links" aria-label="Sections">
          {NAV.slice(0, 4).map((n) => (
            <a key={n.href} href={n.href}>{n.label}</a>
          ))}
        </nav>
        <Link href="/sign-in" className="m-btn m-btn-secondary">
          <span className="m-btn-label">Sign in</span>
        </Link>
      </header>

      <main>
        <section className="a-land-hero">
          <div className="a-land-hero-copy">
            <p className="a-eyebrow">For the owner and managers of Puzzles</p>
            <h1>
              The whole restaurant, <em>on one screen.</em>
            </h1>
          </div>
          <div className="a-land-hero-side">
            <p>Momo to monthly rent. See tonight&apos;s floor, settle bills, close the cash drawer and know what you owe, without leaving the counter.</p>
            <div className="a-land-cta">
              <Link href="/sign-in" className="m-btn m-btn-primary m-btn-lg">
                <span className="m-btn-label">
                  Sign in to the dashboard
                  <ArrowRight aria-hidden="true" />
                </span>
              </Link>
              <a href="#service" className="m-btn m-btn-ghost m-btn-lg">
                <span className="m-btn-label">See what&apos;s inside</span>
              </a>
            </div>
          </div>
          <div className="a-land-hero-shot">
            <Shot name="dashboard" alt="Puzzles dashboard with today's sales, open bills, a 30-day sales chart and how guests paid" priority />
          </div>
        </section>

        {ROWS.map((r, i) => (
          <section key={r.id} id={r.id} className={i % 2 ? 'a-land-row is-flip' : 'a-land-row'}>
            <div className="a-land-row-copy">
              <p className="a-eyebrow">{r.eyebrow}</p>
              <h2>{r.title}</h2>
              <p>{r.body}</p>
              <ul>
                {r.points.map((p) => (
                  <li key={p}>
                    <Check aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <Shot name={r.shot} alt={r.alt} crop />
          </section>
        ))}

        <section id="screens" className="a-land-block">
          <div className="a-land-head">
            <p className="a-eyebrow">Every screen</p>
            <h2>The rest of the restaurant, one click away.</h2>
          </div>
          <div className="a-land-gallery">
            {GALLERY.map((g) => (
              <div key={g.shot} className="a-land-gallery-item">
                <Shot name={g.shot} alt={`${g.title} screen`} crop />
                <h3>{g.title}</h3>
                <p>{g.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="day" className="a-land-block a-land-day">
          <div className="a-land-head">
            <p className="a-eyebrow">A day at Puzzles</p>
            <h2>From the float in to the float out.</h2>
          </div>
          <ol>
            {DAY.map((d) => (
              <li key={d.time}>
                <span className="a-num">{d.time}</span>
                <strong>{d.title}</strong>
                <span>{d.body}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="a-land-close">
          <Pattern />
          <h2>Tonight&apos;s service starts here.</h2>
          <p>Sign in with your work email. We send a six-digit code, no password to forget.</p>
          <Link href="/sign-in" className="m-btn m-btn-primary m-btn-lg">
            <span className="m-btn-label">
              Sign in to the dashboard
              <ArrowRight aria-hidden="true" />
            </span>
          </Link>
        </section>
      </main>

      <footer className="a-land-foot">
        <div className="a-land-foot-grid">
          <div className="a-land-foot-brand">
            <span className="a-row">
              <BrandMark />
              <span className="a-brand-text">
                <strong>Puzzles</strong>
                <span>Jhamsikhel Road, Lalitpur</span>
              </span>
            </span>
            <p>The back office for Puzzles. Floor, orders, bills, cash, stock, accounts and reports in one place.</p>
          </div>
          <nav aria-label="Inside the dashboard">
            <h3>Inside</h3>
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>{n.label}</a>
            ))}
          </nav>
          <nav aria-label="Account">
            <h3>Account</h3>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/dashboard">Dashboard</Link>
          </nav>
        </div>
        <div className="a-land-foot-base">
          <span>© 2026 Puzzles. All rights reserved.</span>
          <span className="a-land-love">
            <Heart aria-hidden="true" />
            Product made with love by Octate Studio
          </span>
        </div>
      </footer>
    </div>
  )
}
