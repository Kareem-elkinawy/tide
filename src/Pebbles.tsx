/** The seven Bristol types drawn as smooth pebbles. Defined once, reused with <use>. */
export function PebbleDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <symbol id="t1" viewBox="0 0 64 64">
          <g fill="#8A8277"><circle cx="18" cy="42" r="8" /><circle cx="34" cy="28" r="8" /><circle cx="46" cy="44" r="8" /><circle cx="31" cy="46" r="6" /></g>
          <g fill="#fff" opacity=".25"><circle cx="15" cy="39" r="2.5" /><circle cx="31" cy="25" r="2.5" /><circle cx="43" cy="41" r="2.5" /></g>
        </symbol>
        <symbol id="t2" viewBox="0 0 64 64">
          <path fill="#9A9184" d="M8 38C6 28 18 24 24 28 28 21 38 21 42 28 52 26 59 34 55 43 51 51 38 51 32 47 26 53 11 51 8 38Z" />
          <path d="M20 33c3-3 6-3 8 0M38 34c3-3 6-2 8 1" stroke="#fff" strokeOpacity=".3" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </symbol>
        <symbol id="t3" viewBox="0 0 64 64">
          <rect x="7" y="22" width="50" height="22" rx="11" fill="#A89E8D" />
          <path d="M20 24v8M30 26v10M42 24v9M50 30v6" stroke="#7d7466" strokeWidth="2" strokeLinecap="round" />
        </symbol>
        <symbol id="t4" viewBox="0 0 64 64">
          <path fill="#B3A894" d="M8 40C7 29 20 25 32 31 44 37 52 29 57 26 61 35 55 49 40 49 28 49 14 54 8 40Z" />
          <path d="M16 38c6-5 14-4 20 0" stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" />
        </symbol>
        <symbol id="t5" viewBox="0 0 64 64">
          <g fill="#BDB29B"><ellipse cx="17" cy="38" rx="10" ry="9" /><ellipse cx="34" cy="26" rx="10" ry="9" /><ellipse cx="46" cy="42" rx="10" ry="9" /></g>
          <g fill="#fff" opacity=".3"><ellipse cx="14" cy="35" rx="3" ry="2" /><ellipse cx="31" cy="23" rx="3" ry="2" /><ellipse cx="43" cy="39" rx="3" ry="2" /></g>
        </symbol>
        <symbol id="t6" viewBox="0 0 64 64">
          <path fill="#C6BBA2" d="M6 40C4 32 10 28 14 28 14 20 24 17 28 22 33 14 44 18 44 26 52 24 58 32 54 38 60 44 54 52 46 50 42 57 32 56 28 51 20 56 10 52 12 46 6 44 6 42 6 40Z" />
        </symbol>
        <symbol id="t7" viewBox="0 0 64 64">
          <path fill="#CFC4AA" d="M4 46C8 40 14 44 18 40 24 34 30 42 36 38 42 34 48 42 54 40 60 38 62 46 58 50 48 54 34 52 24 54 12 56 2 52 4 46Z" />
          <path fill="#CFC4AA" d="M22 30c3-5 4-8 4-8s3 5 4 8c1 4-8 4-8 0ZM42 26c2-3 3-6 3-6s2 4 3 6c1 3-6 3-6 0Z" />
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
