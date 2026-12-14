import type { CampId, JungleNumbers } from '@wr-calc/calc'
import { jungleFacts } from './resolve'

const CAMP_IDS: readonly CampId[] = ['blue', 'red', 'gromp', 'krugs', 'raptors', 'wolves', 'scuttle']

/**
 * The gold model's default numbers on a patch, plus the keys behind them that aren't checked in game (for the site to
 * label). Throws when a number the model needs has no value yet.
 */
export function jungleNumbers(patch: string): { numbers: JungleNumbers, unverified: string[] } {
  const facts = jungleFacts(patch)
  const unverified: string[] = []
  const get = (key: string): number => {
    const fact = facts.get(key)
    if (fact?.value == null) throw new Error(`jungle gold model needs '${key}' on patch ${patch}`)
    if (!fact.verifiedInGame) unverified.push(key)
    return fact.value
  }
  const numbers: JungleNumbers = {
    camps: Object.fromEntries(CAMP_IDS.map((camp) =>
      [camp, { gold: get(`camp.${camp}.gold`), respawn: get(`camp.${camp}.respawn`) }])) as JungleNumbers['camps'],
    killGold: get('map.kill.gold'),
    assistSoloShare: get('map.assist.soloShare'),
    assistSharedShare: get('map.assist.sharedShare'),
    outerPlateGold: get('turret.outer.plateGold'),
    innerPlateGold: get('turret.inner.plateGold'),
    plateDecayStart: get('turret.outer.plateDecayStart'),
    plateDecayInterval: get('turret.outer.plateDecayInterval'),
    plateDecayStep: get('turret.outer.plateDecayStep'),
    plateGoldMin: get('turret.outer.plateGoldMin'),
    heraldChargeGold: get('epic.herald.chargeGold'),
    laneGoldRatio: get('penalty.laneGoldRatio'),
    laneGoldCut: get('penalty.laneGoldCut'),
    laneGoldEndsAt: get('penalty.laneGoldEndsAt'),
  }
  return { numbers, unverified }
}
