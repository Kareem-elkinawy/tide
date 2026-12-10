import { dayKey } from './dates'
import { foodLabel, type ContextPrefs, type DayContext } from './context'
import { symptomLabel } from './symptoms'
import type { Log } from './types'
import type { SymptomPrefs } from './symptoms'

const loose = (l: Log) => l.type >= 6
const hard = (l: Log) => l.type <= 2
const n = (k: number, word: string) => `${k} ${word}${k === 1 ? '' : 's'}`

/** Compares logs on days that match a condition with logs on other days. */
function compare(logs: Log[], days: Map<string, DayContext>, match: (c: DayContext) => boolean, test: (l: Log) => boolean) {
  const inDays = logs.filter((l) => {
    const c = days.get(dayKey(l.at))
    return c ? match(c) : false
  })
  const others = logs.filter((l) => !inDays.includes(l))
  if (inDays.length < 3 || others.length < 3) return null
  const k = inDays.filter(test).length
  const share = k / inDays.length
  const otherShare = others.filter(test).length / others.length
  return share - otherShare >= 0.25 && k >= 2 ? { k, total: inDays.length } : null
}

/**
 * Plain observations from her own logs and context. Each one only shows when the numbers are clear:
 * at least three logs on matching days, and a difference of at least 25 percentage points from other days.
 */
export function observations(logs: Log[], days: Map<string, DayContext>, sp: SymptomPrefs, cp: ContextPrefs): string[] {
  const out: string[] = []
  const add = (r: { k: number; total: number } | null, text: (k: number, total: number) => string) => r && out.push(text(r.k, r.total))

  add(compare(logs, days, (c) => c.sleep === 0, loose), (k, t) => `After nights of poor sleep, ${k} of your ${n(t, 'log')} were type 6 or 7.`)
  add(compare(logs, days, (c) => c.sleep === 0, hard), (k, t) => `After nights of poor sleep, ${k} of your ${n(t, 'log')} were type 1 or 2.`)
  add(compare(logs, days, (c) => c.stress === 2, loose), (k, t) => `On high-stress days, ${k} of your ${n(t, 'log')} were type 6 or 7.`)
  add(compare(logs, days, (c) => c.water === 0, hard), (k, t) => `On days with less water, ${k} of your ${n(t, 'log')} were type 1 or 2.`)
  if (cp.cycle) add(compare(logs, days, (c) => (c.period ?? 0) > 0, loose), (k, t) => `During your period, ${k} of your ${n(t, 'log')} were type 6 or 7.`)

  // A symptom that mostly shows up on days with one food.
  const symptomDays = new Map<string, Set<string>>()
  logs.forEach((l) => l.symptoms?.forEach((s) => symptomDays.set(s, (symptomDays.get(s) ?? new Set()).add(dayKey(l.at)))))
  const ctxDays = [...days.values()].filter((c) => c.foods !== undefined || c.sleep !== undefined || c.stress !== undefined)
  let best: { text: string; lift: number } | null = null
  for (const [s, set] of symptomDays) {
    const withCtx = [...set].filter((d) => days.has(d))
    if (withCtx.length < 3 || ctxDays.length < 5) continue
    const foods = new Set(withCtx.flatMap((d) => days.get(d)?.foods ?? []))
    for (const f of foods) {
      const co = withCtx.filter((d) => days.get(d)?.foods?.includes(f)).length
      const ratio = co / withCtx.length
      const base = ctxDays.filter((c) => c.foods?.includes(f)).length / ctxDays.length
      if (co >= 3 && ratio >= 0.6 && ratio - base >= 0.25 && (!best || ratio - base > best.lift)) {
        best = { lift: ratio - base, text: `${symptomLabel(s, sp)} showed up on ${n(withCtx.length, 'day')} with context. ${co} of those were ${foodLabel(f, cp).toLowerCase()} days.` }
      }
    }
  }
  if (best) out.push(best.text)
  return out.slice(0, 3)
}
