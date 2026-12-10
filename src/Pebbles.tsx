/**
 * The seven Bristol types, drawn so no two look alike. From 1 to 7 three things change together:
 * the pieces (many small rough nuggets, then one smooth piece, then soft, ragged and watery),
 * the colour (dark and dry to light) and the edges (hard and cracked to soft and runny).
 * Colours come from --t1 to --t7 so dark mode can use lighter browns. Defined once, reused with <use>.
 */
export function PebbleDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {/* 1: separate hard lumps, like nuts */}
        <symbol id="t1" viewBox="0 0 64 64">
          <g fill="var(--t1)">
            <path d="M10 22l6-3 5 3 0 6-6 3-5-3z" /><path d="M30 14l6-1 4 5-2 6-7 1-3-6z" /><path d="M46 22l6 0 3 5-3 5-6 0-3-5z" />
            <path d="M16 40l6-2 4 4-1 6-6 1-4-5z" /><path d="M34 34l7-1 3 6-4 5-6-1-2-5z" /><path d="M48 44l5 1 2 5-4 4-5-2-1-5z" /><path d="M26 52l5-1 3 4-3 4-5-1z" />
          </g>
          <g stroke="var(--tcrack)" strokeWidth="1.2" strokeLinecap="round" opacity=".6"><path d="M13 24l4 2M33 17l2 4M49 25l2 3M19 42l2 3M37 37l3 2" /></g>
        </symbol>
        {/* 2: a sausage made of lumps */}
        <symbol id="t2" viewBox="0 0 64 64">
          <g fill="var(--t2)"><circle cx="13" cy="34" r="7" /><circle cx="23" cy="30" r="8" /><circle cx="34" cy="31" r="8" /><circle cx="45" cy="30" r="8" /><circle cx="54" cy="34" r="6.5" /><rect x="13" y="30" width="41" height="10" /></g>
          <path d="M20 26c2-2 5-2 6 0M31 27c2-2 5-2 6 0M42 26c2-2 5-2 6 0" stroke="#fff" strokeOpacity=".25" strokeWidth="2" fill="none" strokeLinecap="round" />
        </symbol>
        {/* 3: a sausage with cracks */}
        <symbol id="t3" viewBox="0 0 64 64">
          <rect x="6" y="24" width="52" height="18" rx="9" fill="var(--t3)" />
          <path d="M17 24l2 6-2 3M28 24l-1 5 2 4M39 42l1-6-2-3M50 24l-1 6" stroke="var(--tcrack)" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 29h6" stroke="#fff" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round" />
        </symbol>
        {/* 4: smooth and soft, like a snake */}
        <symbol id="t4" viewBox="0 0 64 64">
          <path d="M8 40c8-14 18-14 26-6s18 8 22-6" stroke="var(--t4)" strokeWidth="13" fill="none" strokeLinecap="round" />
          <path d="M12 35c5-7 11-8 16-4M38 36c5 3 10 2 13-3" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </symbol>
        {/* 5: a few big soft blobs with clear edges */}
        <symbol id="t5" viewBox="0 0 64 64">
          <g fill="var(--t5)">
            <path d="M6 40c0-9 7-13 14-12 8 1 11 7 10 13-1 6-6 8-12 8S6 47 6 40z" />
            <path d="M32 30c0-8 7-12 14-11 8 1 12 7 11 13-1 7-7 9-13 9s-12-3-12-11z" />
          </g>
          <g fill="#fff" opacity=".4"><ellipse cx="14" cy="35" rx="4" ry="2.4" /><ellipse cx="41" cy="25" rx="4" ry="2.4" /></g>
        </symbol>
        {/* 6: mushy, with ragged edges */}
        <symbol id="t6" viewBox="0 0 64 64">
          <path fill="var(--t6)" d="M6 44c-1-4 3-6 5-5 0-5 4-7 7-5 1-6 6-8 10-5 3-5 9-4 11 0 4-3 9 0 9 4 4-1 8 2 7 6 4 1 4 6 1 8 1 4-3 6-6 5-2 3-6 3-8 1-3 3-8 3-10 0-3 3-8 2-9-1-4 1-8-1-8-4-3-1-4-3-2-4z" />
          <g fill="var(--t6)"><circle cx="9" cy="52" r="2" /><circle cx="56" cy="54" r="1.8" /><circle cx="31" cy="57" r="1.5" /></g>
        </symbol>
        {/* 7: watery, no solid pieces */}
        <symbol id="t7" viewBox="0 0 64 64">
          <path fill="var(--t7)" d="M5 46c0-5 8-7 15-6 6-3 16-3 22 0 8-1 17 1 17 6s-9 8-18 7c-7 2-17 2-23 0-8 1-13-2-13-7z" />
          <path d="M14 46c6-2 12-2 18 0s12 2 18 0" stroke="#fff" strokeOpacity=".45" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <g fill="var(--t7)"><path d="M22 24c2 4 4 6 4 8a4 4 0 0 1-8 0c0-2 2-4 4-8z" /><path d="M40 18c2 4 3 5 3 7a3 3 0 0 1-6 0c0-2 1-3 3-7z" /></g>
        </symbol>
      </defs>
    </svg>
  )
}

export function Pebble({ n, size = 48 }: { n: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="pebble">
      <use href={`#t${n}`} />
    </svg>
  )
}

/** Where a type sits on the scale, in calm words: 1 to 2 hard, 3 to 5 the usual range, 6 to 7 loose. */
export const typeRange = (n: number) => (n <= 2 ? { key: 'hard', label: 'On the hard side' } : n <= 5 ? { key: 'ok', label: 'Usual range' } : { key: 'loose', label: 'On the loose side' })

export function TypeTag({ n }: { n: number }) {
  const r = typeRange(n)
  return <span className={`ttag ${r.key}`}>{r.label}</span>
}
