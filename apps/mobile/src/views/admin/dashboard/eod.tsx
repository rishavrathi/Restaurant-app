import { View } from 'react-native'
import { fmtDateLong, isToday, type State } from '@resto/core'
import { Card, T } from '@/components'
import { ThemeScope, useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { METHODS, pct, today } from './data'
import { methodLabel } from '@resto/core'

type Today = ReturnType<typeof today>

function headline(sales: number, lastSales: number | undefined, day: string) {
  if (!lastSales) return `A day in the books, ${day}`
  const d = pct(sales, lastSales)
  if (d >= 10) return `A strong ${day}`
  if (d <= -10) return `A quiet ${day}`
  return `A steady ${day}`
}

function Body({ s, t, lastSales }: { s: State; t: Today; lastSales?: number }) {
  const { c } = useTheme()
  const { m } = useMoney()
  const shift = s.shifts.find((x) => x.closedAt && isToday(x.closedAt))
  const diff = shift && shift.counted !== undefined && shift.expected !== undefined ? shift.counted - shift.expected : undefined
  const day = new Date().toLocaleDateString('en-GB', { weekday: 'long' })
  const avg = t.paid.length ? Math.round(t.sales / t.paid.length) : 0
  const mixText = METHODS.filter((k) => t.byMethod[k] > 0)
    .map((k) => `${methodLabel(k).toLowerCase()} ${t.sales ? Math.round((t.byMethod[k] / t.sales) * 100) : 0}%`)
    .join(', ')
  const cash = diff === undefined ? 'The cash shift has not been counted yet.' : diff === 0 ? 'The cash count matched.' : `The cash count was ${m(Math.abs(diff))} ${diff < 0 ? 'short' : 'over'}.`
  return (
    <Card style={{ backgroundColor: c.surface }}>
      <T v="label" c="ink-muted">{`End of day, ${fmtDateLong(new Date())}`}</T>
      <T v="headline">{headline(t.sales, lastSales, day)}</T>
      <T v="titleL" tabular color={c.metallic} numberOfLines={1} adjustsFontSizeToFit>{m(t.sales)}</T>
      <T v="body" c="ink-muted">
        {`${t.paid.length} bills and ${t.covers} covers, with an average bill of ${m(avg)}. Guests paid ${mixText || 'nothing yet'}. Discounts came to ${m(t.discounts)} and ${t.voids} ${t.voids === 1 ? 'line was' : 'lines were'} voided. ${cash}`}
      </T>
    </Card>
  )
}

export function EndOfDay({ s, t, lastSales }: { s: State; t: Today; lastSales?: number }) {
  return (
    <ThemeScope name="daylight">
      <View>
        <Body s={s} t={t} lastSales={lastSales} />
      </View>
    </ThemeScope>
  )
}
