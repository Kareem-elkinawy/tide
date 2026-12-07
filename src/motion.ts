// Motion toolkit. The feel: things react the moment you touch them, flex a little, and settle with a spring.
// Everything animates transform and opacity only, and every animation respects Reduce Motion.

export const SPRING = 'cubic-bezier(.34,1.5,.5,1)' // a small overshoot, like a spring settling
export const SOFT = 'cubic-bezier(.22,1,.36,1)' // quick start, gentle landing
export const OUT = 'cubic-bezier(.5,0,.8,.4)' // for leaving

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Plays an animation. With Reduce Motion on, movement and bounce are dropped:
 * animations that fade still fade, quickly, and the rest do nothing.
 */
export function play(el: Element | null | undefined, frames: Keyframe[], ms: number, easing: string = SOFT, opts: KeyframeAnimationOptions = {}) {
  if (!el) return null
  if (reduced()) {
    if (!frames.some((f) => f.opacity !== undefined)) return null
    const faded = frames.map((f) => ({ opacity: f.opacity, ...(f.offset !== undefined ? { offset: f.offset } : {}) }))
    return el.animate(faded, { duration: Math.min(ms, 160), easing: 'ease-out', ...opts })
  }
  return el.animate(frames, { duration: ms, easing, ...opts })
}

// Where the last tap landed, so a sheet can open from the thing she tapped.
let lastTap: { rect: DOMRect; t: number } | null = null
export const lastTapRect = () => (lastTap && performance.now() - lastTap.t < 1200 ? lastTap.rect : null)

// Haptics: iPhone Safari has no vibration API. Toggling a hidden switch control makes a small tap on some iPhones.
// This is an experiment: where it does nothing, nothing happens.
let hapticLabel: HTMLLabelElement | null = null
export function haptic() {
  try {
    if (localStorage.getItem('tide.haptics') === '0') return
    if (!hapticLabel) {
      const label = document.createElement('label')
      label.setAttribute('aria-hidden', 'true')
      label.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;opacity:0;pointer-events:none'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('switch', '')
      input.tabIndex = -1
      label.appendChild(input)
      document.body.appendChild(label)
      hapticLabel = label
    }
    hapticLabel.click()
  } catch {
    /* no haptics here */
  }
}

const PRESS = 'button:not(:disabled), [role=radio], [role=switch]'
const NO_PRESS = '.dim, .confirm-scrim, [data-nopress]'

/**
 * Press feedback for every button: it shrinks the moment a finger lands, a soft light follows the finger,
 * and on release it springs back with a small overshoot.
 */
export function installPressFeedback() {
  let timer: number | undefined
  let current: HTMLElement | null = null
  let madeRelative = false
  let scaleNow = 1

  const clean = (el: HTMLElement) => {
    el.removeAttribute('data-down')
    if (madeRelative) el.style.position = ''
    madeRelative = false
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>(PRESS)
      if (!el || el.closest(NO_PRESS)) return
      lastTap = { rect: el.getBoundingClientRect(), t: performance.now() }
      if (reduced()) return
      if (current && current !== el) clean(current)
      clearTimeout(timer)
      current = el
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', `${e.clientX - r.left}px`)
      el.style.setProperty('--y', `${e.clientY - r.top}px`)
      if (getComputedStyle(el).position === 'static') {
        el.style.position = 'relative'
        madeRelative = true
      }
      el.removeAttribute('data-down')
      void el.offsetWidth // restart the light
      el.setAttribute('data-down', '')
      // Wide rows barely move, small buttons move more.
      scaleNow = r.width > 220 ? 0.985 : r.width > 90 ? 0.96 : 0.92
      el.style.transition = 'scale .12s ease-out'
      el.style.scale = String(scaleNow)
    },
    { passive: true },
  )

  const release = () => {
    const el = current
    if (!el) return
    el.style.transition = 'none'
    const a = el.animate([{ scale: String(scaleNow) }, { scale: String(1 + (1 - scaleNow) * 0.5), offset: 0.5 }, { scale: '1' }], {
      duration: 420,
      easing: SOFT,
    })
    a.onfinish = a.oncancel = () => {
      el.style.scale = ''
      el.style.transition = ''
    }
    timer = window.setTimeout(() => {
      clean(el)
      if (current === el) current = null
    }, 600)
  }
  document.addEventListener('pointerup', release, { passive: true })
  document.addEventListener('pointercancel', release, { passive: true })
}
