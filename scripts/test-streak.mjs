// Checks the streak rules. Run: node scripts/test-streak.mjs (Node 22.18 or newer)
import assert from 'node:assert/strict'
import { computeStreak, keyOfDay, weekDays } from '../src/streak.ts'

const start = Math.round(Date.UTC(2026, 11, 1) / 864e5) // 1 Dec 2026, a Tuesday
const k = (offset) => keyOfDay(start + offset)
const set = (...offsets) => new Set(offsets.map(k))
const today = k(6) // Monday 7 Dec

// Nothing yet
assert.deepEqual(computeStreak(new Set(), today), { current: 0, best: 0, rest: new Set() })

// Six days in a row, today still open: the streak is alive
let s = computeStreak(set(0, 1, 2, 3, 4, 5), today)
assert.equal(s.current, 6)
assert.equal(s.best, 6)

// Today counts once she checks in
assert.equal(computeStreak(set(0, 1, 2, 3, 4, 5, 6), today).current, 7)

// One missed day is forgiven, and not counted
s = computeStreak(set(0, 1, 3, 4, 5, 6), today)
assert.equal(s.current, 6, 'six checked days, the rest day is not counted')
assert.deepEqual([...s.rest], [k(2)])

// Yesterday missed with today still open: forgiven for now
s = computeStreak(set(0, 1, 2, 3, 4), today)
assert.equal(s.current, 5)
assert.deepEqual([...s.rest], [k(5)])

// Two missed days in a row break it, but best is remembered
s = computeStreak(set(0, 1, 2, 3), today)
assert.equal(s.current, 0)
assert.equal(s.best, 4)

// Two rest days less than a week apart break it
s = computeStreak(set(0, 1, 3, 5, 6), today)
assert.equal(s.current, 2, 'second gap within 7 days breaks the streak, then a new one starts')
assert.equal(s.best, 3)

// Rest days a week or more apart are both allowed
const long = computeStreak(set(0, 1, 3, 4, 5, 6, 7, 8, 10, 11), k(11))
assert.equal(long.current, 10)
assert.equal(long.rest.size, 2)

// Week strip: Monday to Sunday
const week = weekDays(today, set(0, 1, 3, 4), set(5), computeStreak(set(0, 1, 3, 4, 5), today))
assert.equal(week.length, 7)
assert.equal(week[0].key, today, 'Monday 7 Dec is the first day')
assert.equal(week[0].today, true)
assert.equal(week[1].state, 'future')
assert.equal(weekDays(k(5), set(), set(), computeStreak(set(), k(5)))[0].key, keyOfDay(start + 5 - 6), 'Sunday belongs to the week starting the Monday before')

console.log('all streak checks passed')
