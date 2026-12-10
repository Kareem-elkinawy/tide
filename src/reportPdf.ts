import { A4, Pdf, type Run } from './pdf'
import { reportData, details, who as whoLine, dm, dmy, dayLong, hm, plural, type ReportInput } from './ReportDoc'
import { TYPES } from './types'
import { dayKey } from './dates'

const INK = '#1E2A33'
const INK2 = '#3F4A53'
const MUTED = '#56616B'
const LINE = '#D5DBDF'
const TRACK = '#EEF1F3'
const ACC = '#2F4A62'
const RED = '#A3362B'
const SHADES = [TRACK, '#B9C7D3', '#6F87A0', ACC]
const PERIOD = '#B5576A'

const M = 42 // page margin, left and right
const TOP = 44
const BOTTOM = A4.h - 52 // content stops here; the footer sits below
const W = A4.w - M * 2

/** The doctor report as a real PDF: page 1 is the summary, then notes and every log. */
export function reportPdf(input: ReportInput): Uint8Array {
  const d = reportData(input)
  const pdf = new Pdf()
  pdf.title = 'Bowel diary'
  const who = whoLine(input, d.span)
  let y = TOP

  const ensure = (h: number, onNew?: () => void) => {
    if (y + h <= BOTTOM) return
    pdf.addPage()
    y = TOP
    onNew?.()
  }

  const head = (title: string, side: string) => {
    pdf.text(title, M, y, 22, { bold: true })
    const sideLines = pdf.wrap([{ t: side }], 8, 180)
    sideLines.forEach((l, i) => pdf.text(l.map((r) => r.t).join(''), M + W, y + 2 + i * 10.5, 8, { color: MUTED, align: 'right' }))
    y += 29
    const h = pdf.para([{ t: who, color: INK2 }], M, y, 9.5, W - 190)
    y += Math.max(h, sideLines.length * 10.5 - 27) + 6
    pdf.line(M, y, M + W, y, INK, 1.5)
    y += 14
  }

  /** A section heading with a small grey note on the right. Returns the y below it. */
  const section = (title: string, note: string, x: number, at: number, w: number) => {
    pdf.text(title, x, at, 10, { bold: true })
    if (note) pdf.text(note, x + w, at + 1.5, 8, { color: MUTED, align: 'right' })
    pdf.line(x, at + 15, x + w, at + 15, LINE)
    return at + 22
  }

  // ---- Page 1 ----
  head('Bowel diary', `Made with Tide on ${dmy(Date.now())}. Kept by the patient on her phone.`)

  // Four numbers in one bordered row.
  const sum: [string, string, string][] = [
    [String(d.sorted.length), '', 'bowel movements logged'],
    [(d.sorted.length / d.span).toFixed(1), '', 'per day on average'],
    [String(d.daysWithLogs), ` / ${d.span}`, 'days with at least one log'],
    [d.common ? `Type ${d.common}` : 'None', '', d.common ? `most common (${d.types[d.common]} of ${d.sorted.length})` : 'most common type'],
  ]
  const cw = W / 4
  pdf.rect(M, y, W, 54, { stroke: LINE, r: 7 })
  sum.forEach(([big, small, label], i) => {
    const x = M + i * cw + 11
    if (i) pdf.line(M + i * cw, y, M + i * cw, y + 54, LINE)
    pdf.text(big, x, y + 9, 18, { bold: true })
    if (small) pdf.text(small, x + pdf.width(big, 18, true), y + 15, 10, { color: MUTED })
    pdf.para([{ t: label, color: MUTED }], x, y + 32, 8, cw - 18, 9.5)
  })
  y += 54 + 14

  // Worth discussing.
  if (d.flags.length) {
    const inner = W - 30
    const items = d.flags.map((f) => pdf.wrap([{ t: f.label + ' ', bold: true }, { t: f.detail }], 9.5, inner - 12))
    const h = 36 + items.reduce((n, l) => n + l.length * 13 + 2, 0) - 8
    ensure(h)
    pdf.rect(M, y, W, h, { stroke: RED, lw: 1.2, r: 7 })
    pdf.text('Worth discussing', M + 15, y + 10, 10, { bold: true, color: '#8A2F25' })
    let iy = y + 27
    items.forEach((lines) => {
      pdf.text('•', M + 15, iy, 9.5)
      lines.forEach((line, i) => {
        let cx = M + 27
        for (const r of line) {
          pdf.text(r.t, cx, iy + i * 13, 9.5, { bold: r.bold })
          cx += pdf.width(r.t, 9.5, r.bold)
        }
      })
      iy += lines.length * 13 + 2
    })
    y += h + 14
  }

  // Two columns: stool types and symptoms.
  const gap = 22
  const lw = (W - gap) * 0.53
  const rw = W - gap - lw
  const rx = M + lw + gap
  ensure(170)
  let ly = section('Stool types', 'Bristol scale', M, y, lw)
  d.types.slice(1).forEach((c, i) => {
    const mid = i >= 2 && i <= 4
    pdf.text(`Type ${i + 1}`, M, ly, 9, { bold: mid })
    const tx = M + 46
    const tw = lw - 46 - 26
    pdf.rect(tx, ly + 1.5, tw, 7, { fill: TRACK, r: 1.5 })
    if (c) pdf.rect(tx, ly + 1.5, Math.max(2, (c / d.maxType) * tw), 7, { fill: ACC, r: 1.5 })
    pdf.text(String(c), M + lw, ly, 9, { color: INK2, align: 'right' })
    ly += 14
  })
  ly += 3
  ly += pdf.para([{ t: '1 to 2: hard. 3 to 5: in the usual range. 6 to 7: loose.', color: MUTED }], M, ly, 8, lw)

  let ry = section('Symptoms', 'times logged, last seen', rx, y, rw)
  if (d.symRows.length) {
    const nx = rx + rw - 58
    pdf.text('Symptom', rx, ry, 8, { color: MUTED })
    pdf.text('Times', nx, ry, 8, { color: MUTED, align: 'right' })
    pdf.text('Last', rx + rw - 44, ry, 8, { color: MUTED })
    ry += 13
    for (const r of d.symRows.slice(0, 8)) {
      const color = r.care ? RED : INK
      const h = pdf.para([{ t: r.label, color, bold: r.care }], rx, ry, 9, nx - rx - 30, 11)
      pdf.text(String(r.count), nx, ry, 9, { color, bold: r.care, align: 'right' })
      pdf.text(dm(r.last), rx + rw - 44, ry, 9, { color })
      ry += h + 3
      pdf.line(rx, ry - 1.5, rx + rw, ry - 1.5, '#E6EAED', 0.5)
    }
    if (d.symRows.length > 8) ry += pdf.para([{ t: `${d.symRows.length - 8} more in the full list.`, color: MUTED }], rx, ry + 2, 8, rw)
  } else ry += pdf.para([{ t: 'None logged.', color: MUTED }], rx, ry, 9, rw)
  y = Math.max(ly, ry) + 10

  // Logs per day, a week to a row.
  const cal = (first: boolean) => {
    y = section('Logs per day', first && d.weeksCut ? `last ${d.weeks.length} weeks shown, newest at the bottom` : 'week by week, newest at the bottom', M, y, W)
    const labelW = 46
    const cellW = (W - labelW - 6 * 3) / 7
    ;['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((x, i) => pdf.text(x, M + labelW + i * (cellW + 3) + cellW / 2, y, 8, { color: MUTED, align: 'center' }))
    y += 13
    return { labelW, cellW }
  }
  ensure(13 * 4 + 60)
  let g = cal(true)
  d.weeks.forEach((w) => {
    ensure(14, () => (g = cal(false)))
    pdf.text(w.label, M, y + 1.5, 8, { color: MUTED })
    w.cells.forEach((c, i) => {
      const x = M + g.labelW + i * (g.cellW + 3)
      if (c.out) return
      const shade = Math.min(3, c.count)
      pdf.rect(x, y, g.cellW, 11.5, { fill: SHADES[shade], r: 2 })
      if (c.period) pdf.rect(x, y + 9, g.cellW, 2.5, { fill: PERIOD })
      pdf.text(String(c.day), x + g.cellW / 2, y + 2.2, 7.5, { color: shade >= 2 ? '#FFFFFF' : INK, align: 'center' })
    })
    y += 14
  })
  // Legend
  y += 3
  let lx = M
  const legend: [string, string, boolean][] = [[SHADES[0], 'none logged', false], [SHADES[1], '1', false], [SHADES[2], '2', false], [SHADES[3], '3 or more', false]]
  if (input.cp.cycle) legend.push(['#FFFFFF', 'period', true])
  for (const [fill, label, p] of legend) {
    pdf.rect(lx, y + 0.5, 11, 8, { fill, r: 1.5, stroke: p ? LINE : undefined, lw: 0.5 })
    if (p) pdf.rect(lx, y + 6, 11, 2.5, { fill: PERIOD })
    pdf.text(label, lx + 15, y, 8, { color: MUTED })
    lx += 15 + pdf.width(label, 8) + 14
  }
  y += 18

  // Two columns: other details and daily context.
  ensure(110)
  ly = section('Other details', '', M, y, lw)
  for (const [k, v] of [['Pain', d.pain], ['Time taken', d.time], ['Colour', d.colour], ['Size', d.size]]) {
    pdf.text(k, M, ly, 9, { color: MUTED })
    ly += pdf.para([{ t: v }], M + 66, ly, 9, lw - 66, 11.5) + 4
  }
  ry = section('Daily context', `${plural(d.ctxDays, 'day')} filled in`, rx, y, rw)
  const tiles: [number, string][] = [[d.poorSleep, 'nights of poor sleep'], [d.highStress, 'high-stress days']]
  if (input.cp.cycle) tiles.push([d.periodDays, 'period days'])
  const tw = (rw - 8 * (tiles.length - 1)) / tiles.length
  tiles.forEach(([n, label], i) => {
    const x = rx + i * (tw + 8)
    pdf.rect(x, ry, tw, 40, { fill: '#F4F6F7', r: 6 })
    pdf.text(String(n), x + 8, ry + 6, 13, { bold: true })
    pdf.para([{ t: label, color: MUTED }], x + 8, ry + 23, 7.5, tw - 14, 8.5)
  })
  ry += 48
  if (d.foods.length) ry += pdf.para([{ t: `Most logged foods: ${d.foods.join(', ')}.`, color: MUTED }], rx, ry, 8, rw)
  y = Math.max(ly, ry)

  // ---- Notes and every log ----
  if (input.listAll || d.notes.length) {
    pdf.addPage()
    y = TOP
    head(input.listAll ? 'Notes and every log' : 'Notes', 'Newest first')

    if (d.notes.length) {
      ensure(40)
      y = section('Notes', plural(d.notes.length, 'note'), M, y, W)
      for (const l of d.notes) {
        const lines = pdf.wrap([{ t: l.note! }], 9.5, W - 70)
        ensure(lines.length * 13 + 6, () => (y = section('Notes', 'continued', M, y, W)))
        pdf.text(dm(l.at), M, y, 9, { color: MUTED })
        y += pdf.para([{ t: l.note! }], M + 70, y, 9.5, W - 70, 13) + 4
        pdf.line(M, y - 2, M + W, y - 2, '#E6EAED', 0.5)
        y += 3
      }
      y += 10
    }

    if (input.listAll) {
      const cols = [M, M + 86, M + 140, M + 176]
      const detW = M + W - cols[3]
      const tableHead = (note: string) => {
        y = section('All logs', note, M, y, W)
        ;['Date', 'Time', 'Type', 'Details'].forEach((h, i) => pdf.text(h, cols[i], y, 8, { color: MUTED }))
        y += 16
      }
      ensure(60)
      tableHead(`${plural(d.sorted.length, 'log')} in this period`)
      for (const l of [...d.sorted].reverse()) {
        const det = details(l, input.sp)
        const runs: Run[] = det.length
          ? det.flatMap((x, i) => [...(i ? [{ t: ', ' }] : []), { t: x.t, color: x.care ? RED : INK, bold: x.care }])
          : [{ t: TYPES[l.type - 1].name, color: MUTED }]
        const lines = pdf.wrap(runs, 9, detW)
        ensure(lines.length * 12 + 5, () => tableHead('continued'))
        pdf.text(dayLong(l.at), cols[0], y, 9, { color: MUTED })
        pdf.text(hm(l.at), cols[1], y, 9)
        pdf.text(String(l.type), cols[2], y, 9)
        y += pdf.para(runs, cols[3], y, 9, detW, 12) + 3
        pdf.line(M, y - 1.5, M + W, y - 1.5, '#E6EAED', 0.5)
        y += 2
      }
    }
  }

  // Footer and page number on every page.
  const n = pdf.pageCount
  for (let i = 0; i < n; i++) {
    pdf.onPage(i)
    const fy = A4.h - 38
    pdf.line(M, fy - 6, M + W, fy - 6, LINE)
    pdf.text(i === 0 ? 'A record kept by the patient, not a diagnosis. Types follow the Bristol stool scale.' : 'A record kept by the patient, not a diagnosis.', M, fy, 8, { color: MUTED })
    pdf.text(`Page ${i + 1} of ${n}`, M + W, fy, 8, { color: MUTED, align: 'right' })
  }
  return pdf.bytes()
}

export const reportFileName = (start: number, end: number) => `tide-report-${dayKey(start)}-to-${dayKey(end)}.pdf`
