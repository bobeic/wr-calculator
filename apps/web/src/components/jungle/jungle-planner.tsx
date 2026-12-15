'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { CampId } from '@wr-calc/calc'
import { CURRENT_PATCH } from '@wr-calc/data'
import {
  CAMP_IDS, CAMP_NAMES, DEFAULT_GANK, DEFAULT_NUMBERS, END, analysePlan, decodePlanner, encodePlanner, gankOdds, mmss,
  numbersFor, sourceOf,
} from '../../lib/jungle-plan'
import type { Block, Gank, GankResult, Overrides, PlannerNumbers, PlannerResult, PlannerState } from '../../lib/jungle-plan'

const ROUTE_ORDER: Record<PlannerState['side'], CampId[]> = {
  blue: ['gromp', 'blue', 'wolves', 'raptors', 'red', 'krugs', 'scuttle'],
  red: ['krugs', 'red', 'raptors', 'wolves', 'blue', 'gromp', 'scuttle'],
}
const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(Math.round(n))}`
const nameOf = (label: string) => CAMP_NAMES[label as CampId] ?? label
/** Timeline labels: a camp block is ~3% of six minutes wide. */
const SHORT: Record<CampId, string> = { gromp: 'Grom', blue: 'Blue', wolves: 'Wolf', raptors: 'Rapt', red: 'Red', krugs: 'Krug', scuttle: 'Scut' }

/** Plan the first six minutes of a jungle game: clears, ganks, recall, invades, and what each gank costs in farm. */
export function JunglePlanner() {
  const searchParams = useSearchParams()
  const [initial] = useState(() => decodePlanner(searchParams))
  const [state, setState] = useState<PlannerState>(initial)

  // Same as the calculator: native replaceState after the first edit, so links reproduce a plan.
  useEffect(() => {
    if (state === initial) return
    window.history.replaceState(null, '', `?${encodePlanner(state)}`)
  }, [initial, state])

  const result = useMemo(() => analysePlan(state), [state])
  const numbers = numbersFor(state.overrides)
  const update = (patch: Partial<PlannerState>) => setState((current) => ({ ...current, ...patch }))
  const route = ROUTE_ORDER[state.side]
  const at6 = result.byMinute.at(-1)!
  const gaveAway = Math.round(result.ganks.reduce((sum, gank) => sum + gank.enemy, 0))
  const anyDeath = state.ganks.some((gank) => gank.die > 0)

  return (
    <div className="jungle">
      <header className="jungle-head">
        <h1>Jungle gold planner</h1>
        <p className="jungle-lede">
          Your first six minutes, second by second: where the time goes, and what a gank really costs in farm.
          A camp you leave up isn&apos;t lost, just taken later, and time you&apos;d have spent waiting for respawns is free.
        </p>
        <p className="dateline">
          Patch <strong>{CURRENT_PATCH}</strong> · camp gold, respawns and kill gold are the owner&apos;s estimates, not measured yet
        </p>
      </header>

      <section className="jungle-setup" aria-label="Your clear">
        <div className="jungle-control">
          <span className="jungle-control-label" id="side-label">Start</span>
          <div className="segmented" role="group" aria-labelledby="side-label">
            {(['blue', 'red'] as const).map((side) => (
              <button key={side} type="button" aria-pressed={state.side === side} onClick={() => update({ side })}>
                {side === 'blue' ? 'Blue side (Gromp)' : 'Red side (Krugs)'}
              </button>
            ))}
          </div>
        </div>
        <label className="jungle-control">
          <span className="jungle-control-label">Six camps done by</span>
          <select value={state.sixDoneAt} onChange={(e) => update({ sixDoneAt: Number(e.target.value) })}>
            {range(70, 240, 5).map((t) => <option key={t} value={t}>{mmss(t)}</option>)}
          </select>
        </label>
        <label className="jungle-control">
          <span className="jungle-control-label">Scuttle takes</span>
          <select value={state.scuttleSeconds} onChange={(e) => update({ scuttleSeconds: Number(e.target.value) })}>
            {range(10, 45, 5).map((s) => <option key={s} value={s}>{s}s</option>)}
          </select>
        </label>
        <div className="jungle-control">
          <span className="jungle-control-label" id="recall-label">Recall after the full clear</span>
          <div className="segmented" role="group" aria-labelledby="recall-label">
            <button type="button" aria-pressed={state.recall} onClick={() => update({ recall: true })}>Yes</button>
            <button type="button" aria-pressed={!state.recall} onClick={() => update({ recall: false })}>No</button>
          </div>
        </div>
      </section>

      <Timeline result={result} />

      <div className="jungle-grid">
        <section aria-labelledby="plays-heading">
          <h2 id="plays-heading">Plays</h2>
          <ol className="jungle-plays">
            {state.ganks.map((gank, index) => {
              const outcome = result.ganks[index]
              const setGank = (patch: Partial<Gank>) =>
                update({ ganks: state.ganks.map((g, i) => (i === index ? { ...g, ...patch } : g)) })
              const odds = gankOdds(numbers, gank)
              // A chance can only take what the other two leave.
              const setChance = (key: 'kill' | 'assist' | 'die', raw: string) => {
                const others = gank.kill + gank.assist + gank.die - gank[key]
                const value = Math.round(Number(raw))
                if (raw !== '' && Number.isFinite(value)) setGank({ [key]: Math.min(Math.max(0, value), 100 - others) })
              }
              return (
                <li key={index} className="jungle-play">
                  <div className="jungle-play-head">
                    <strong>Gank {index + 1}</strong>
                    <button type="button" className="link-button" onClick={() => update({ ganks: state.ganks.filter((_, i) => i !== index) })}>
                      Remove
                    </button>
                  </div>
                  <div className="jungle-play-fields">
                    <label className="number-field">After
                      <select value={gank.after} onChange={(e) => setGank({ after: Number(e.target.value) })}>
                        <option value={0}>no camps</option>
                        {range(1, 14, 1).map((n) => (
                          <option key={n} value={n}>{n <= 7 ? `${n} · ${CAMP_NAMES[route[n - 1]]}` : `${n} camps`}</option>
                        ))}
                      </select>
                    </label>
                    <label className="number-field">Away for
                      <select value={gank.seconds} onChange={(e) => setGank({ seconds: Number(e.target.value) })}>
                        {range(10, 90, 5).map((s) => <option key={s} value={s}>{s}s</option>)}
                      </select>
                    </label>
                    <label className="number-field">A kill is
                      <select value={gank.firstBlood ? 'fb' : 'kill'} onChange={(e) => setGank({ firstBlood: e.target.value === 'fb' })}>
                        <option value="fb">First blood ({numbers.firstBloodGold})</option>
                        <option value="kill">A kill ({numbers.killGold})</option>
                      </select>
                    </label>
                  </div>
                  <div className="jungle-play-fields jungle-chances">
                    <label className="number-field">You kill (%)
                      <input type="number" min={0} max={100} step={5} value={gank.kill} onChange={(e) => setChance('kill', e.target.value)} />
                      <span>+{odds.killGold}</span>
                    </label>
                    <label className="number-field">You assist (%)
                      <input type="number" min={0} max={100} step={5} value={gank.assist} onChange={(e) => setChance('assist', e.target.value)} />
                      <span>+{odds.assistGold}</span>
                    </label>
                    <label className="number-field">You die (%)
                      <input type="number" min={0} max={100} step={5} value={gank.die} onChange={(e) => setChance('die', e.target.value)} />
                      <span>+{numbers.deathSeconds}s away</span>
                    </label>
                    <p className="number-field">Nothing happens
                      <output>{100 - gank.kill - gank.assist - gank.die}%</output>
                    </p>
                  </div>
                  {outcome !== undefined && <GankVerdict result={outcome} gank={gank} numbers={numbers} />}
                </li>
              )
            })}
            {state.invades.map((invade, index) => {
              const setInvade = (patch: Partial<typeof invade>) =>
                update({ invades: state.invades.map((v, i) => (i === index ? { ...v, ...patch } : v)) })
              const happened = result.invades.some((v) => v.camp === invade.camp && v.at === invade.at)
              return (
                <li key={`inv-${index}`} className="jungle-play is-invade">
                  <div className="jungle-play-head">
                    <strong>Enemy invade</strong>
                    <button type="button" className="link-button" onClick={() => update({ invades: state.invades.filter((_, i) => i !== index) })}>
                      Remove
                    </button>
                  </div>
                  <div className="jungle-play-fields">
                    <label className="number-field">They take your
                      <select value={invade.camp} onChange={(e) => setInvade({ camp: e.target.value as CampId })}>
                        {CAMP_IDS.map((camp) => <option key={camp} value={camp}>{CAMP_NAMES[camp]}</option>)}
                      </select>
                    </label>
                    <label className="number-field">At
                      <select value={invade.at} onChange={(e) => setInvade({ at: Number(e.target.value) })}>
                        {range(30, END, 5).map((t) => <option key={t} value={t}>{mmss(t)}</option>)}
                      </select>
                    </label>
                  </div>
                  <p className="jungle-verdict">
                    {happened
                      ? <>The enemy gets <strong className="down">{numbers.camps[invade.camp].gold}</strong> and your {CAMP_NAMES[invade.camp]} restarts its respawn from their kill.</>
                      : <>Nothing there: your {CAMP_NAMES[invade.camp]} isn&apos;t up at {mmss(invade.at)}.</>}
                  </p>
                </li>
              )
            })}
          </ol>
          <div className="jungle-add">
            <button type="button" className="chip" disabled={state.ganks.length >= 6}
              onClick={() => update({ ganks: [...state.ganks, { ...DEFAULT_GANK, after: 7, firstBlood: false }] })}>Add a gank</button>
            <button type="button" className="chip" disabled={state.invades.length >= 10}
              onClick={() => update({ invades: [...state.invades, { camp: route[0], at: 150 }] })}>Add an enemy invade</button>
          </div>
        </section>

        <section aria-labelledby="six-heading" className="jungle-summary">
          <h2 id="six-heading">At 6:00</h2>
          <dl className="jungle-totals">
            <div><dt>{state.ganks.length > 0 ? 'Your plan, expected' : 'Your plan'}</dt><dd>{at6.plan}</dd></div>
            <div><dt>Pure farm</dt><dd>{at6.farm}</dd></div>
            <div><dt>Difference</dt><dd className={at6.plan >= at6.farm ? 'up' : 'down'}>{signed(at6.plan - at6.farm)}</dd></div>
          </dl>
          {result.plan.enemyGold > 0 && <p className="note">The enemy jungler also took <strong className="down">{result.plan.enemyGold}</strong> gold of your camps.</p>}
          {gaveAway > 0 && <p className="note">Dying in ganks hands the enemy <strong className="down">{gaveAway}</strong> gold on average.</p>}
          <p className="jungle-where">{anyDeath && 'If no gank gets you killed: '}{whereText(result)}</p>
          <ul className="jungle-camps" aria-label="Your camps at 6:00">
            {CAMP_IDS.map((camp) => {
              const upAt = result.plan.atEnd.upAt[camp]
              return (
                <li key={camp} className={upAt <= END ? 'is-up' : undefined}>
                  <span>{CAMP_NAMES[camp]}</span>
                  <span>{upAt <= END ? 'up' : mmss(upAt)}</span>
                </li>
              )
            })}
          </ul>
          <table className="jungle-minutes">
            <caption className="sr-only">Gold by minute</caption>
            <thead><tr><th scope="col">Minute</th><th scope="col">Plan</th><th scope="col">Farm</th><th scope="col">Difference</th></tr></thead>
            <tbody>
              {result.byMinute.map((row) => (
                <tr key={row.minute}>
                  <th scope="row">{row.minute}:00</th>
                  <td>{row.plan}</td>
                  <td>{row.farm}</td>
                  <td className={row.plan > row.farm ? 'up' : row.plan < row.farm ? 'down' : undefined}>{signed(row.plan - row.farm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <details className="jungle-steps">
        <summary>Step by step{state.ganks.length > 0 && ' (gank gold is what you expect if you live)'}</summary>
        <ol>
          {result.plan.events.map((event, index) => (
            <li key={index}>
              <span className="jungle-time">{mmss(event.at)}</span>
              {event.label.startsWith('enemy took')
                ? <span className="down">Enemy takes your {nameOf(event.label.replace('enemy took ', ''))}</span>
                : <span>{event.gold > 0 ? `${nameOf(event.label)} done, +${event.gold}` : `Back from ${event.label.toLowerCase()}`}</span>}
              <span className="jungle-running">{event.total}</span>
            </li>
          ))}
        </ol>
      </details>

      <NumbersPanel overrides={state.overrides} onChange={(overrides) => update({ overrides })} />

      <p className="note jungle-footnote">
        Gold here is camps and plays only; passive gold is the same either way. Not counted yet: Smite stacks, XP, bounties
        and your laners&apos; gold. The next camp is always the one up soonest, so walking distances sit inside the clear speed.
      </p>
    </div>
  )
}

function GankVerdict({ result, gank, numbers }: { result: GankResult, gank: Gank, numbers: PlannerNumbers }) {
  const { killGold, assistGold } = gankOdds(numbers, gank)
  const net = Math.round(result.net)
  return (
    <p className="jungle-verdict">
      <strong className={net > 0 ? 'up' : net < 0 ? 'down' : undefined}>{signed(net)} expected by 6:00.</strong>{' '}
      {gank.kill}% × {killGold} + {gank.assist}% × {assistGold} = {Math.round(result.expected)} gold,{' '}
      {result.cost < 0.5 ? 'and it costs no farm: it fits in time you\'d have spent waiting' : <>minus {Math.round(result.cost)} farm lost{gank.die > 0 && ', dying included'}</>}.
      {result.enemy > 0 && <> The enemy gets {Math.round(result.enemy)} on average from your deaths.</>}
    </p>
  )
}

function whereText(result: PlannerResult): string {
  const doing = result.plan.atEnd.doing
  if (doing.startsWith('clearing ')) return `You're clearing ${nameOf(doing.slice(9))}.`
  if (doing.startsWith('waiting for ')) return `You're waiting at ${nameOf(doing.slice(12))}.`
  if (doing.startsWith('away: ')) return `You're away: ${doing.slice(6).toLowerCase()}.`
  if (doing.startsWith('just took ')) return `You've just taken ${nameOf(doing.slice(10))}.`
  return ''
}

const TICKS = [0, 60, 120, 180, 240, 300, 360]

function Track({ label, blocks, invades = [], dim = false }: { label: string, blocks: Block[], invades?: { camp: CampId, at: number }[], dim?: boolean }) {
  return (
    <div className={`jt-row${dim ? ' is-farm' : ''}`}>
      <span className="jt-row-label">{label}</span>
      <div className="jt-track">
        {blocks.map((block, index) => {
          const width = ((block.end - block.start) / END) * 100
          const text = block.kind === 'wait' ? 'wait' : block.kind === 'camp' ? SHORT[block.label as CampId] ?? block.label : block.label
          return (
            <span key={index} className={`jt-block is-${block.kind}`}
              style={{ left: `${(block.start / END) * 100}%`, width: `${width}%` }}
              title={`${block.kind === 'wait' ? 'Waiting' : nameOf(block.label)} ${mmss(block.start)}–${mmss(block.end)}`}>
              {width > 2.6 && <span className="jt-text">{text}</span>}
            </span>
          )
        })}
        {invades.map((invade) => (
          <span key={`${invade.camp}-${invade.at}`} className="jt-invade" style={{ left: `${(invade.at / END) * 100}%` }}
            title={`Enemy takes your ${CAMP_NAMES[invade.camp]} at ${mmss(invade.at)}`} />
        ))}
      </div>
    </div>
  )
}

function Timeline({ result }: { result: PlannerResult }) {
  const summary = result.planBlocks.filter((b) => b.kind !== 'wait').map((b) => `${nameOf(b.label)} until ${mmss(b.end)}`).join(', ')
  return (
    <figure className="jt" aria-label={`Timeline of your plan: ${summary}. The step-by-step list below has the same information.`}>
      <div className="jt-scroll">
        <div className="jt-inner" aria-hidden="true">
          <div className="jt-axis">
            <span className="jt-row-label" />
            <div className="jt-track">
              {TICKS.map((t) => <span key={t} className="jt-tick" style={{ left: `${(t / END) * 100}%` }}>{mmss(t)}</span>)}
            </div>
          </div>
          <Track label="Your plan" blocks={result.planBlocks} invades={result.invades} />
          <Track label="Pure farm" blocks={result.farmBlocks} dim />
        </div>
      </div>
      <figcaption className="jt-key">
        <span><i className="jt-swatch is-camp" />Camp</span>
        <span><i className="jt-swatch is-gank" />Gank</span>
        <span><i className="jt-swatch is-recall" />Recall</span>
        <span><i className="jt-swatch is-wait" />Waiting for a respawn</span>
        {result.invades.map((invade) => (
          <span key={`${invade.camp}-${invade.at}`} className="down"><i className="jt-swatch is-invade" />Enemy takes your {CAMP_NAMES[invade.camp]} ({mmss(invade.at)})</span>
        ))}
      </figcaption>
    </figure>
  )
}

function NumbersPanel({ overrides, onChange }: { overrides: Overrides, onChange: (overrides: Overrides) => void }) {
  const numbers = numbersFor(overrides)
  const setCamp = (camp: CampId, key: 'gold' | 'respawn', raw: string) => {
    const value = Number(raw)
    if (!Number.isFinite(value) || raw === '') return
    onChange({ ...overrides, camps: { ...overrides.camps, [camp]: { ...overrides.camps?.[camp], [key]: value } } })
  }
  const setTop = (key: 'killGold' | 'firstBloodGold' | 'recallSeconds' | 'assistShare' | 'deathSeconds', raw: string, scale = 1) => {
    const value = Number(raw)
    if (!Number.isFinite(value) || raw === '') return
    onChange({ ...overrides, [key]: value / scale })
  }
  const changed = Object.keys(overrides).length > 0
  return (
    <details className="jungle-numbers">
      <summary>Numbers ({changed ? 'changed' : 'owner\'s estimates and patch notes'})</summary>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Camp</th><th scope="col">Gold</th><th scope="col">Respawn (s)</th><th scope="col">Source</th></tr></thead>
          <tbody>
            {CAMP_IDS.map((camp) => (
              <tr key={camp}>
                <th scope="row">{CAMP_NAMES[camp]}</th>
                <td><input type="number" inputMode="numeric" min={0} max={1000} aria-label={`${CAMP_NAMES[camp]} gold`}
                  value={numbers.camps[camp].gold} onChange={(e) => setCamp(camp, 'gold', e.target.value)} /></td>
                <td><input type="number" inputMode="numeric" min={10} max={600} aria-label={`${CAMP_NAMES[camp]} respawn in seconds`}
                  value={numbers.camps[camp].respawn} onChange={(e) => setCamp(camp, 'respawn', e.target.value)} /></td>
                <td className="muted">{sourceOf(`camp.${camp}.gold`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="field-row">
        <label className="number-field">Kill gold
          <input type="number" min={0} max={2000} value={numbers.killGold} onChange={(e) => setTop('killGold', e.target.value)} />
          <span>{sourceOf('map.kill.gold')}</span>
        </label>
        <label className="number-field">First blood gold
          <input type="number" min={0} max={2000} value={numbers.firstBloodGold} onChange={(e) => setTop('firstBloodGold', e.target.value)} />
          <span>{sourceOf('map.firstBlood.gold')}</span>
        </label>
        <label className="number-field">Assist share (%)
          <input type="number" min={0} max={100} value={Math.round(numbers.assistShare * 100)} onChange={(e) => setTop('assistShare', e.target.value, 100)} />
          <span>{sourceOf('map.assist.soloShare')}</span>
        </label>
        <label className="number-field">Recall, there and back (s)
          <input type="number" min={0} max={120} value={numbers.recallSeconds} onChange={(e) => setTop('recallSeconds', e.target.value)} />
          <span>{sourceOf('map.recall.channel')}</span>
        </label>
        <label className="number-field">Dying costs (s)
          <input type="number" min={0} max={120} value={numbers.deathSeconds} onChange={(e) => setTop('deathSeconds', e.target.value)} />
          <span>{sourceOf('map.death.earlyTimer')}</span>
        </label>
      </div>
      {changed && (
        <button type="button" className="link-button" onClick={() => onChange({})}>
          Back to the defaults ({DEFAULT_NUMBERS.killGold} kill gold, {DEFAULT_NUMBERS.camps.gromp.gold} per camp…)
        </button>
      )}
    </details>
  )
}
