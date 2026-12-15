# Next steps

Where the project stands (2026-10-03) and what comes next. Update this file as items are done.

## Where it stands

- The site is live at https://bobeic.github.io/wr-calculator/ and redeploys on every push to `main`
  (`.github/workflows/deploy-site.yml`).
- The daily CN win-rate and patch-check workflows run on schedules and open pull requests when something changes. The
  CN one merges its own PR once the full typecheck and tests pass, then starts a deploy (2026-10-04); patch-check PRs
  stay manual.
- Launch basics (2026-10-04): `sitemap.xml`, `robots.txt` (blocks `/debug/`, only read by crawlers once the site has
  its own domain), a link-preview image (`apps/web/src/app/opengraph-image.png`; re-render it if the name changes), a
  404 page, and `/debug` is a 404 in production builds (`next dev` only). The site URL comes from GitHub Pages in the
  deploy workflow, so all of this follows a custom domain without code changes.
- Analytics: Cloudflare Web Analytics is wired up but off until `CF_ANALYTICS_TOKEN` in
  `apps/web/src/lib/site/brand.ts` is filled in (owner: create a free Cloudflare account → Web Analytics → add site →
  copy the token).
- Champion pages show CN Diamond+ builds (top 3-item cores and rune pages per lane, each with a "Try" link into the
  calculator), from `https://wrchina.gg/api/build/<heroId>_1.json`, refreshed by the same daily workflow. Upgraded
  support items and transformed items (Muramana, Seraph's, Fimbulwinter) show as their base item; Diadem of Songs
  isn't in wrpocket's item list, so the builds that contain it (Sona support) are dropped. wrchina also serves
  Master+ (`_2`) and Challenger (`_3`) if we ever want them.
- Pages: home, CN tier list, champions, items, runes, patches, the calculator (two-build comparison, damage per ability,
  time to kill) and `/debug`.
- Hand-modelled champion kits: Ambessa; Darius, Lee Sin, Hwei (all nine spells), Caitlyn, Senna; Cho'Gath, Master Yi,
  Yasuo, Miss Fortune, Nautilus; Garen, Xin Zhao, Brand, Yunara, Thresh; Mordekaiser, Viego, Veigar, Tristana, Leona;
  Sett, Graves, Galio, Samira, Lux; Dr. Mundo, Tryndamere, Mel, Jinx, Seraphine; Nasus, Kha'Zix, Akali, Draven,
  Blitzcrank; Aatrox, Nocturne, Yone, Jhin, Malphite; Volibear, Jarvan IV, Morgana, Kai'Sa, Yuumi; K'Sante, Kayn,
  Ahri, Ashe, Lulu; Teemo, Pantheon, Ziggs, Ezreal, Pyke; Urgot, Vi, Ekko, Kalista, Zyra; Renekton, Shyvana, Syndra,
  Twitch, Swain; Kayle, Kindred, Aurelion Sol, Vayne, Braum; Fiora, Wukong, Twisted Fate, Smolder, Soraka; Gnar,
  Rammus, Zed, Varus, Alistar; Jax, Nidalee, Aurora, Lucian, Maokai; Gwen, Rengar, Viktor, Xayah, Karma; Jayce,
  Warwick, Orianna, Sivir, Nami; Riven, Lillia, Vel'Koz, Kog'Maw, Rell; Rumble, Skarner, Ryze, Zeri, Rakan; Camille, Evelynn, Fizz, Sona; Kennen, Olaf, Lissandra, Milio; Irelia, Talon, Vladimir, Janna; Sion, Amumu, Vex, Ornn; Shen, Fiddlesticks, Heimerdinger, Zilean; Poppy, Nunu & Willump, Annie; Hecarim, Diana, Taliyah, Norra, Katarina, Kassadin; Akshan, Bard, Corki, Gragas, Nilah, Singed, Zoe. That is every
  champion: none uses the auto-imported ability numbers ("rough kit") any more.
- Every item and rune that changes a damage number is modelled. Most values are unchecked in game; the open questions
  are in `docs/test-sheets/pending-checks.md`.

## Domain (not bought yet)

The name is **Wild Rift Coach** (owner, 2026-10-04: the site's focus is helping people get better; owner isn't worried
about the trademark). Checked against the registries on 2026-10-04: `wildriftcoach.com` is taken (registered
2025-03, no website), and so are `wrcoach.com`, `riftcoach.com`, `riftcoach.app`, `riftcoach.gg` and
`wildriftcoaching.com` (a coaching business's site). Free: `wildriftcoach.gg`, `.app`, `.io`, `.net`, `.org`,
`wildrift.coach`, `wrcoach.gg`, `wrcoach.app`, `thewildriftcoach.com`.

Steps once a name is chosen:

1. **Buy it** from a registrar: Cloudflare Registrar (at cost; check it sells the ending you want, e.g. `.gg`) or
   Porkbun. Turn on auto-renew.
2. **Add DNS records** at the registrar (Cloudflare: set them to "DNS only", not proxied):

   | Type | Name | Value |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | CNAME | www | bobeic.github.io |

3. **Repo Settings → Pages → Custom domain**: enter the domain, wait for the DNS check, then tick "Enforce HTTPS".
4. **Optional:** verify the domain under your GitHub account's Settings → Pages, so no one else can point a site at it.
5. **Re-run the "Deploy site" workflow.** With a custom domain the build drops the `/wr-calculator/` sub-path
   automatically.
6. **Rename the site** if the name changes: `SITE_NAME` in `apps/web/src/lib/site/brand.ts` (header, titles, footer),
   the README, and re-render `apps/web/src/app/opengraph-image.png` (the link preview has the name in it).

## Needs the owner

- **Tier letters (decided 2026-10-03: keep for now).** The tier list keeps Tencent's strength order with our S+/S/A/B/C
  cut (top 8% / 17% / 25% / 25% / 25%). Later the owner may want our own order with win rate weighted very highly;
  if so, pull low-pick win rates toward 50% before ranking so 0.3%-pick flukes don't land in S+.
- **CN vs global (decided 2026-10-03).** CN win/pick/ban rates, builds and the tier list stay CN-sourced and labelled
  as such; every calculator number is global (wrpocket). `patch:update` now puts a "Possible CN data in this import"
  table at the top of `PATCH_DIFF.md` (and a warning in the PR body) when an item value moved onto exactly Tencent's
  CN number, saying "don't merge" when no official global notes were found. Champion numbers aren't checked that way
  (wrpocket's differ from Tencent's in ~300 rows, so they look sourced separately).
- **In-game checks**, in `docs/test-sheets/pending-checks.md`. The most useful: Caitlyn's Headshot (6th or 7th
  attack?), Nautilus's passive and Miss Fortune's Love Tap at level 15, Master Yi's Wuju passive, Yasuo's crit damage,
  a few rows of `docs/test-sheets/predictions-7.3a.md`, and skimming the ranged list in
  `packages/data/src/attack-types.ts`.

## Development, roughly in order

1. **More champion kits:** done — every champion has a hand-modelled kit (batches 1-29). The simplifications are listed
   per batch in `docs/test-sheets/pending-checks.md`; the biggest gaps are mechanics the calculator lacks (abilities
   applying on-hit effects, shreds limited to one ability, stacking/charges, pets and turrets).
2. **Runes and spells in the patch pipeline:** done — `patch:update` now fetches wrpocket's `runes.json` and
   `spells.json` into each patch snapshot and lists every added, removed or reworded rune/spell (with the numbers
   that moved) in a "Runes and summoner spells" section of `PATCH_DIFF.md`. The models in `runes.ts`/`spells.ts` stay
   hand-written and carry into later patches unchanged; a flagged one gets a corrected list in the new patch's layer.
3. **Calculator polish:** done — ability ranks in the UI, a per-build item order (gold/burst/DPS/TTK at each item,
   via the new `buildBreakpoints`), and picking a champion target's runes (turned out already wired: `TargetPicker`
   already reuses the same `BuildPanel` as the attacker's build, runes included — just checked it actually changes
   the target's resolved stats).
4. **"Best first item" view:** done — a "Best first item" panel in the calculator ranks every legendary item bought
   alone by time to kill, computed lazily (only once opened) so it doesn't slow down every edit.
5. **Patch preview:** v1 done — `/patches/cn-preview/` (design: `docs/superpowers/specs/2026-10-02-cn-patch-preview-design.md`).
   `cn-preview:update` (in the daily CN workflow) snapshots Tencent's item and hero feed to
   `snapshots/tencent/latest.json`, logs every field that changes from one day to the next (marked "already live" /
   "CN only" / "?"), and lists where CN and live disagree today. That second list is ~340 rows, nearly all champion
   ability rows (e.g. Aatrox Q 10/40/70/100 live vs 15/45/75/105 CN): wrpocket's champion numbers are *not* a straight
   copy of Tencent's, unlike its items. A few rows look like Tencent glitches (Ahri E shows one value). Later: the
   calculated preview (brainstorm §4.2), if the log shows CN changes worth simulating.
6. **Design pass:** first pass (2026-10-03, merged): dark, splash-led shell, home, tier list and champion page. The
   owner liked it but it read too close to wildriftalpha.com, so a second pass followed (merged to `main`; screenshots in `docs/design/2026-10-03b/`): the home page is a lane board (highest win rates per lane
   with their most-picked core, over the leader's splash) plus a champion search, and "Builds beating the meta" (cores
   out-winning the most-picked one by 3+ points in 5%+ of games, rule in `apps/web/src/lib/site/builds.ts`) with
   "Compare" links that open both builds in the calculator; champion pages badge those builds and get a compact hero;
   damage-type colours (physical orange, magic blue, true white) colour ability text and split each calculator row;
   the tier list has a "Meta map" view (win rate against pick rate). Items, runes, patches and the calculator still
   need their own pass; a logo waits for the name. The design system is in `apps/web/DESIGN.md`; how to edit it:
   `docs/design/README.md`.
9. **Learning features** (merged to `main`; owner wants the site educational):
   - Direction (2026-10-04): the site is now **Wild Rift Coach**; guides and the AI coach are the focus, the data pages
     support them. First guides: **jungle** (when to gank, objectives), the owner's strongest area. These are role
     guides, not champion guides, so they need a topic-guide page (not built yet; `content/guides/` is per champion).
   - Stream transcripts: the owner has many long streams; draft guide notes from their transcripts, which the owner
     checks before anything is published. Waiting on: where the VODs live (Twitch/YouTube) and a first one to try.
   - Done: toughest matchups per lane on champion pages (wrchina's Diamond+ counter data, fetched by
     `cn-builds:update`); power spikes (combo damage after each item) on every popular core; champion guides from
     `content/guides/<id>.md` (template and writing rules in `content/guides/`), shown under the builds. No guides
     are written yet: they come from the owner.
   - Next patch: "what this patch did to your build" (each champion's most-picked core run on the old and new patch).
     Not done for 7.3 → 7.3a because kits and most items were only modelled in 7.3a, so the comparison would show
     modelling, not game changes; from the next patch both sides carry the same models.
   - Later: item decision guides (e.g. armour pen vs lethality by target armour, from the calculator).
   - AI coach: a chat on the site that knows the guides and data and can run the calculator as a tool. Needs a small
     server (e.g. a Cloudflare Worker) holding an Anthropic API key, with per-visitor rate limits. Waiting on the
     owner: accounts, a monthly budget, and some guides for it to know.
10. **Jungle course: the gold model** (owner, 2026-12-14). The jungle is taught as one idea: the best play is
    the one worth the most gold. Unit: gold per minute of the jungler's time, with a full clear's GPM (walking
    included) as the baseline wage. A play's cost is its time × that wage plus camps lost or respawning late; its
    value is the expected gold; a gank breaks even at kill chance = cost ÷ gold if it works. Plays are scored by the
    jungler's **own** gold (solo queue teammates are unreliable): plays that need teammates are discounted by a
    follow-up chance (default 50%), a play that clearly loses the team gold (a Dragon for a camp) is never
    recommended, and the team gold swing is shown next to each play as information. XP is tracked from the start.
    Guides come from the owner's answers in chat (no usable stream transcripts). One PR per phase, owner reviews each.
    - **Phase 0, jungle data: done (this PR).** `packages/data/src/jungle/` holds every jungle number per patch
      (`JungleFact` in `packages/schema/src/jungle.ts`: value, source kind patch-notes / guide-site / measured, URL,
      date, quote); `jungleValue(patch, key)` resolves the live one. Values not in any source are `null`.
      `pnpm --filter @wr-calc/data jungle-sheet` prints the measurement sheet (`docs/test-sheets/jungle-7.3h.md`).
      Found while sourcing: stack gold went 45 (7.3) → 30 (7.3f), but 7.3f's notes say "40 → 30" and no notes record
      45 → 40; the official notes give a 1:30 first spawn for the Scuttler only (owner: 1:35; Dragon and Herald
      6:00, Baron 11:00, Elder 18:00, stored as the owner's readings); 7.3a's notes quote the old Smite burn
      as 30-198 where 7.3 said 30-225. Monster HP/armour/MR per level (for clear-speed estimates) are in the 7.3 notes,
      not yet in the data.
    - **Needs the owner:** a custom-game session with the sheet (camp gold/XP/spawns, epic monster gold and timers,
      kill/assist/first-blood and wave gold, and ticking the sourced values).
    - **Owner's estimates (2026-12-14, source kind `estimate`, still on the sheet):** camps 100 gold (Scuttle 85);
      respawns Blue/Red 2:25, small camps 1:50, Scuttle 2:00 (a respawn starts when the camp dies); kill 300;
      assist 33% alone or 50% split; passive gold 3/s. Owner: numbers adjustable, mechanics fixed.
    - **Phase 1, gold model in the engine: done.** `packages/calc/src/jungle/gold-model.ts`, defaults from
      `jungleNumbers(patch)` in `@wr-calc/data` (which also lists the unverified keys used). The wage is farming on
      cooldown (Σ camp gold ÷ respawn); a play's cost is how late it makes each camp (a respawn starts on the kill),
      so a gank while camps respawn is free. `scorePlay` gives the break-even chance by own gold (follow-up discount
      0.5, optional fail cost), the team swing as information and a flag for plays that lose the team gold; also
      kill/assist gold, plate decay, Herald gold, the lane gold cut. Every answer carries its working.
      Owner's correction: a delayed camp isn't lost, you take it later, so `campDelayCost` is only an upper bound.
      The real figure is `simulateJungle` / `compareWithFarming` (`packages/calc/src/jungle/timeline.ts`): the route
      second by second (clear + walk per camp, waits for respawns, plays slotted in after N clears), gold by minute
      against pure farming. Owner's route: Gromp, Blue, Wolves, Raptors, Red, Krugs, Scuttle; six camps done by
      ~1:35-1:45, Scuttle by ~2:00, then gank or reset to Gromp. Camps first spawn at 0:20 (owner). Invades are
      in too (`enemyClears`: the enemy takes a camp that's up, gets its gold, and you skip it). The owner wants the
      examples kept to the first 6 minutes, the most consistent part of the game before objectives.
      Over 6 minutes: a fast clearer waits ~2 minutes for respawns, so a 30s first-blood gank after 3 camps ends the
      full 450 ahead (a 45s gank after the full clear is free; +350 if the enemy takes the respawned Gromp at 2:30 meanwhile); a slow clearer (25s per camp) never waits and
      ends +350.
      Pathing: after the first clear the jungler takes whichever camp is up soonest (ties in route order), which
      gives the owner's second clear: Gromp, Wolves, Raptors, Blue, then Krugs and Red. Owner: at that Blue the
      enemy has usually taken theirs too, and it's the big decision: path back bot side (Krugs, Red), gank top, or
      invade (a lesson, and a planner choice). 3 camps into mid usually follows a red-side start (Krugs, Red,
      Raptors).
      Recalls: a play with `routine: true` stays in the pure-farm line (owner: people usually recall after the first
      full clear); recall 6s channel + ~15s walk to the first camp (owner's estimate, `map.recall.*`). `atEnd` says where you
      are at the end (clearing, waiting, away) and when each camp is up, e.g. for the 6:00 objectives.
      Not yet: stacks (owner: later), XP (no values), Dragon buffs in gold, invade risk as a chance.
    - **Phase 2, site tools: done.** One page, `/jungle/` ("Jungle" first in the nav; owner chose one planner over
      two tools, 2026-12-14): side, "six camps done by", Scuttle time, recall after the full clear, ganks (after N
      camps, time away, first blood / kill / assist) each with its farm cost by 6:00 and break-even chance, and enemy
      invades. Lead view: a 0:00-6:00 timeline, plan over pure farm; then totals at 6:00, where you are and which
      camps are up, gold by minute, a step-by-step list, and a collapsed "Numbers" panel (defaults with their
      source, editable). State in the URL (`apps/web/src/lib/jungle-plan.ts`).
    - **Phase 3, lessons hub: done (2026-12-15).** `content/lessons/jungle/<slug>.md` (format in its README) at
      `/learn/jungle/<slug>/` plus an index; a lesson has a summary, a `## Remember` box, sections, and an optional
      planner link (`try:`). Drafts show in `next dev` only. Not in the nav or sitemap until a lesson is approved;
      add "Lessons" to the nav then. YouTube embeds skipped until there's a video. Ten stubs (titles and outline only, behind a `draft` flag so they don't go live
      unapproved): where a jungler's gold comes from; never waste a stack (the 60 second rule); is this gank worth
      it; Scuttle; invading for gold; what a Dragon is worth; Herald and plates; camps after 12 minutes; Baron maths;
      fastest and slowest clearers.
    - **Phase 4, decision drills: format done (2026-12-15).** Like MOBA Trainer's LoL daily puzzle (owner wants it "almost
      exactly" that, not a YouTube embed): a short clip (mp4 in `apps/web/public/drills/clips/`) plays in our own
      player with no controls, freezes at the decision with the options popping up over the frame, the visitor picks,
      sees the call, and the clip plays on; then "Why", every option's reason, and links to the lesson and planner.
      Own footage is safe to host; others' only with permission. Ceiling: clips live in the repo (fine for dozens of
      few-MB clips; move to object storage if it grows). `content/drills/jungle/<slug>.md`
      (format in its README) at `/drills/jungle/<slug>/`; drafts dev-only; the owner gives the call and reasoning in
      chat. No drills yet: the owner picks the moments. Not in the nav until the first is approved.
    - **Later:** shorts from the drills, clear-speed estimates from the engine checked against
      measured times, a jungle duel check and a "can I kill them?" card, item decision guides, a jungle patch brief
      each patch, guides for the owner's top 5 junglers, annotated VOD reviews, the AI coach once ~10 lessons exist.
      No live player data ever (no official Wild Rift API).
8. **Later: light mode and other languages.** Both are likely wanted. Keep every colour a token in `globals.css` (no
   hard-coded colours in pages) so a light theme is a second token block, and keep UI strings easy to pull into
   per-language files (wildriftalpha does EN, TR, RU, ES, FR, PL). Champion and item names would need Riot's or
   Tencent's localized data.
7. **Housekeeping:** done — workflow actions bumped off Node 20.
