import { useLayoutEffect, useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { Seg } from './Seg'
import { WarnIcon } from './Icons'
import { daysAgoStart, dayKey, fromInput, toInput } from './dates'
import type { Log } from './types'
import { useSymptomPrefs } from './symptoms'
import { useContextPrefs, type DayContext } from './context'
import { exportCsv, shareFile } from './backup'
import { reportFileName, reportPdf } from './reportPdf'
import { ReportDoc } from './ReportDoc'
import { usePref } from './prefs'

type R = '30' | '90' | 'custom'

/** Choose a range and what to include, see page 1, then save it as a PDF or export a spreadsheet. */
export function ReportSheet({ logs, days, name, onClose }: { logs: Log[]; days: Map<string, DayContext>; name: string; onClose: () => void }) {
  const sp = useSymptomPrefs()
  const cp = useContextPrefs()
  const [range, setRange] = useState<R>('30')
  const [from, setFrom] = useState(() => dayKey(daysAgoStart(29)))
  const [to, setTo] = useState(() => dayKey(Date.now()))
  const [withName, setWithName] = usePref('reportName', '1')
  const [listAll, setListAll] = usePref('reportAll', '1')
  const [msg, setMsg] = useState('')
  const thumb = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.4)

  useLayoutEffect(() => {
    const el = thumb.current
    if (!el) return
    const fit = () => setScale(el.clientWidth / 794)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const start = range === 'custom' ? fromInput(`${from}T00:00`) : daysAgoStart(Number(range) - 1)
  const end = range === 'custom' ? fromInput(`${to}T23:59`) + 59999 : Date.now()
  const bad = range === 'custom' && !(start <= end)
  const inRange = bad ? [] : logs.filter((l) => l.at >= start && l.at <= end)
  const input = { logs: inRange, days, start, end, name, includeName: withName === '1', listAll: listAll === '1', sp, cp }

  const savePdf = () => {
    setMsg('')
    if (!inRange.length) return setMsg('There are no logs in this range yet.')
    try {
      const file = new File([reportPdf(input) as BlobPart], reportFileName(start, end), { type: 'application/pdf' })
      void shareFile(file).catch(() => setMsg('The PDF could not be shared. Try again.'))
    } catch {
      setMsg('The PDF could not be made. Try Export CSV instead.')
    }
  }

  const sw = (on: boolean, label: string, hint: string, set: (v: boolean) => void) => (
    <button className="ctl" role="switch" aria-checked={on} onClick={() => set(!on)}>
      <span>{label}<small>{hint}</small></span>
      <span className="switch" aria-hidden="true" data-on={on} />
    </button>
  )

  return (
    <>
      <Sheet label="Doctor report" onClose={onClose}>
        <div className="sheet-body">
          <h2>Doctor report</h2>
          <Seg className="wide" label="Report range" value={range} onChange={setRange} options={[['30', '30 days'], ['90', '90 days'], ['custom', 'Custom']]} />
          {range === 'custom' && (
            <div className="pills">
              <label className="pill-in"><span className="sr">From</span><input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
              <span className="muted" aria-hidden="true">to</span>
              <label className="pill-in"><span className="sr">To</span><input type="date" value={to} max={toInput(Date.now()).slice(0, 10)} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
            </div>
          )}
          {bad && <div className="err" role="alert"><WarnIcon />The start date is after the end date.</div>}

          <div className="set-card report-opts">
            {name && sw(withName === '1', 'Include my name', `Shows "${name}" at the top`, (v) => setWithName(v ? '1' : '0'))}
            {sw(listAll === '1', 'List every log', 'Adds pages with each log and its details', (v) => setListAll(v ? '1' : '0'))}
          </div>

          <p className="grp-title">Page 1 preview</p>
          <div className="rd-thumb" ref={thumb} aria-hidden="true">
            <div style={{ transform: `scale(${scale})` }}>
              <ReportDoc {...input} />
            </div>
          </div>
          <p className="helper">Made on this phone. Nothing is uploaded. Save PDF opens the share menu, where you can save it to Files or send it to your doctor.</p>
          {msg && <p className="err" role="alert">{msg}</p>}
        </div>
        <div className="savebar two">
          <button className="ghost" onClick={() => void exportCsv(start, end)} disabled={bad}>Export CSV</button>
          <button className="save" onClick={savePdf} disabled={bad}>Save PDF</button>
        </div>
      </Sheet>
    </>
  )
}
