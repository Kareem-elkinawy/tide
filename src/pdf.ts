/**
 * A very small PDF writer: A4 pages, Helvetica and Helvetica Bold, text, lines and boxes.
 * The text is real text, so it can be selected, searched and read aloud.
 * Coordinates are in points from the top left of the page.
 */

export const A4 = { w: 595.28, h: 841.89 }

// Glyph widths (per 1000) for characters 32 to 126, from the standard Helvetica font metrics.
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584]
const BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]

// Characters outside Latin-1 that the PDF's WinAnsi encoding still has.
const WIN: Record<string, number> = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f }
const WIDE: Record<number, [number, number]> = { 0x85: [1000, 1000], 0x91: [222, 278], 0x92: [222, 278], 0x93: [333, 500], 0x94: [333, 500], 0x95: [350, 350], 0x96: [556, 556], 0x97: [1000, 1000], 0xb7: [278, 278], 0xd7: [584, 584], 0xa0: [278, 278] }

/** Turns any text into WinAnsi bytes (one char per byte). Spaces of every kind become plain spaces; what cannot be shown is left out. */
export function encode(s: string): string {
  s = s.replace(/[\r\n\t -​  　]/g, ' ').replace(/≥/g, '>=').replace(/≤/g, '<=')
  let out = ''
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if ((c >= 32 && c <= 126) || (c >= 0xa0 && c <= 0xff)) out += ch
    else if (WIN[ch]) out += String.fromCharCode(WIN[ch])
    else if (/\p{L}/u.test(ch)) {
      const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
      out += /^[\x20-\x7e]$/.test(base) ? base : '?'
    }
  }
  return out
}

/** Width of already encoded text in points. */
function widthOf(enc: string, size: number, bold: boolean) {
  let w = 0
  for (let i = 0; i < enc.length; i++) {
    const c = enc.charCodeAt(i)
    w += c >= 32 && c <= 126 ? (bold ? BOLD : HELV)[c - 32] : (WIDE[c]?.[bold ? 1 : 0] ?? 556)
  }
  return (w * size) / 1000
}

export interface Run {
  t: string
  bold?: boolean
  color?: string
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => +(v / 255).toFixed(3)).join(' ')
}
const num = (n: number) => +n.toFixed(2)

export class Pdf {
  private pages: string[] = []
  private cur = -1
  title = ''

  constructor() {
    this.addPage()
  }

  get pageCount() {
    return this.pages.length
  }

  addPage() {
    this.pages.push('')
    this.cur = this.pages.length - 1
  }

  /** Draws on an earlier page, for example to add page numbers at the end. */
  onPage(i: number) {
    this.cur = i
  }

  private op(s: string) {
    this.pages[this.cur] += s + '\n'
  }

  width(s: string, size: number, bold = false) {
    return widthOf(encode(s), size, bold)
  }

  /** One line of text. `y` is the top of the line box. */
  text(s: string, x: number, y: number, size: number, o: { bold?: boolean; color?: string; align?: 'left' | 'right' | 'center' } = {}) {
    const enc = encode(s)
    if (!enc) return
    const w = widthOf(enc, size, !!o.bold)
    const dx = o.align === 'right' ? -w : o.align === 'center' ? -w / 2 : 0
    const base = A4.h - (y + size * 0.86)
    const esc = enc.replace(/[\\()]/g, (m) => '\\' + m)
    this.op(`BT ${rgb(o.color ?? '#1E2A33')} rg /${o.bold ? 'F2' : 'F1'} ${size} Tf ${num(x + dx)} ${num(base)} Td (${esc}) Tj ET`)
  }

  /** Splits runs of text into lines no wider than `maxW`. A word longer than a line is cut. */
  wrap(runs: Run[], size: number, maxW: number): Run[][] {
    const lines: Run[][] = [[]]
    let lineW = 0
    const push = (r: Run, t: string) => {
      const line = lines[lines.length - 1]
      const last = line[line.length - 1]
      if (last && !!last.bold === !!r.bold && last.color === r.color) last.t += t
      else line.push({ ...r, t })
      lineW += this.width(t, size, r.bold)
    }
    const next = () => {
      lines.push([])
      lineW = 0
    }
    for (const r of runs) {
      for (let tok of r.t.split(/(?<= )/)) {
        while (tok) {
          if (lineW + this.width(tok.trimEnd(), size, r.bold) <= maxW) {
            push(r, tok)
            tok = ''
          } else if (lineW > 0) next()
          else {
            let cut = tok.length - 1
            while (cut > 1 && this.width(tok.slice(0, cut), size, r.bold) > maxW) cut--
            push(r, tok.slice(0, cut))
            next()
            tok = tok.slice(cut)
          }
        }
      }
    }
    return lines.filter((l, i) => l.length || i === 0)
  }

  /** Draws wrapped runs and returns the height used. */
  para(runs: Run[], x: number, y: number, size: number, maxW: number, lineH = size * 1.35) {
    const lines = this.wrap(runs, size, maxW)
    lines.forEach((line, i) => {
      let cx = x
      for (const r of line) {
        this.text(r.t, cx, y + i * lineH, size, { bold: r.bold, color: r.color })
        cx += this.width(r.t, size, r.bold)
      }
    })
    return lines.length * lineH
  }

  line(x1: number, y1: number, x2: number, y2: number, color = '#D5DBDF', lw = 0.75) {
    this.op(`${rgb(color)} RG ${lw} w ${num(x1)} ${num(A4.h - y1)} m ${num(x2)} ${num(A4.h - y2)} l S`)
  }

  /** A box, filled and/or outlined, with optional rounded corners. */
  rect(x: number, y: number, w: number, h: number, o: { fill?: string; stroke?: string; lw?: number; r?: number } = {}) {
    const r = Math.min(o.r ?? 0, w / 2, h / 2)
    const Y = A4.h - y - h
    let path: string
    if (r <= 0) path = `${num(x)} ${num(Y)} ${num(w)} ${num(h)} re`
    else {
      const k = r * 0.5523
      const [l, b, rt, t] = [x, Y, x + w, Y + h]
      path = [
        `${num(l + r)} ${num(b)} m`,
        `${num(rt - r)} ${num(b)} l`,
        `${num(rt - r + k)} ${num(b)} ${num(rt)} ${num(b + r - k)} ${num(rt)} ${num(b + r)} c`,
        `${num(rt)} ${num(t - r)} l`,
        `${num(rt)} ${num(t - r + k)} ${num(rt - r + k)} ${num(t)} ${num(rt - r)} ${num(t)} c`,
        `${num(l + r)} ${num(t)} l`,
        `${num(l + r - k)} ${num(t)} ${num(l)} ${num(t - r + k)} ${num(l)} ${num(t - r)} c`,
        `${num(l)} ${num(b + r)} l`,
        `${num(l)} ${num(b + r - k)} ${num(l + r - k)} ${num(b)} ${num(l + r)} ${num(b)} c h`,
      ].join(' ')
    }
    const paint = o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S'
    this.op(`${o.fill ? rgb(o.fill) + ' rg ' : ''}${o.stroke ? `${rgb(o.stroke)} RG ${o.lw ?? 0.75} w ` : ''}${path} ${paint}`)
  }

  /** The finished file. */
  bytes(): Uint8Array {
    const objs: string[] = []
    const n = this.pages.length
    // 1 catalog, 2 pages, 3 and 4 fonts, 5 info, then a page and its content for each page.
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>'
    objs[2] = `<< /Type /Pages /Count ${n} /Kids [${this.pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
    const t = encode(this.title).replace(/[\\()]/g, (m) => '\\' + m)
    objs[5] = `<< /Title (${t}) /Producer (Tide) >>`
    this.pages.forEach((content, i) => {
      objs[6 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`
      objs[7 + i * 2] = `<< /Length ${content.length} >>\nstream\n${content}endstream`
    })
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
    const offsets: number[] = []
    for (let i = 1; i < objs.length; i++) {
      offsets[i] = out.length
      out += `${i} 0 obj\n${objs[i]}\nendobj\n`
    }
    const xref = out.length
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`
    for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`
    const bytes = new Uint8Array(out.length)
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255
    return bytes
  }
}
