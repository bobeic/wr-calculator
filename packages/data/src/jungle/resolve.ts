import type { JungleFact } from '@wr-calc/schema'
import { JUNGLE_FACTS } from './facts'

/** Orders patch ids like 7.3 < 7.3a < 7.3h < 7.4 < 7.10. */
export function comparePatches(a: string, b: string): number {
  const parse = (id: string) => {
    const match = /^(\d+)\.(\d+)([a-z]*)$/.exec(id)
    if (match === null) throw new Error(`not a patch id: '${id}'`)
    return [Number(match[1]), Number(match[2]), match[3]] as const
  }
  const [aMajor, aMinor, aLetter] = parse(a)
  const [bMajor, bMinor, bLetter] = parse(b)
  return aMajor - bMajor || aMinor - bMinor || aLetter.localeCompare(bLetter)
}

/** The jungle facts live on a patch: for each key, the newest fact whose `since` isn't after it. */
export function jungleFacts(patch: string): Map<string, JungleFact> {
  const live = new Map<string, JungleFact>()
  for (const fact of JUNGLE_FACTS) {
    if (comparePatches(fact.since, patch) > 0) continue
    const current = live.get(fact.key)
    if (current === undefined || comparePatches(fact.since, current.since) > 0) live.set(fact.key, fact)
  }
  return live
}

/** A jungle number on a patch, or null when it isn't known (still to measure). Throws on an unknown key. */
export function jungleValue(patch: string, key: string): number | null {
  const fact = jungleFacts(patch).get(key)
  if (fact === undefined) throw new Error(`unknown jungle key '${key}' on patch ${patch}`)
  return fact.value
}
