# Jungle drills

"What would you do?": a moment from a real game stops just before a decision; the visitor picks a play, then sees
the call, the reasoning, and what happened next. One file per drill, named by its URL: `mid-pushed-at-1-30.md` is
`/drills/jungle/mid-pushed-at-1-30/`. The call and the reasoning are the owner's, from chat; nothing goes live until
the owner approves it (`draft: false`).

**Footage** is a short clip file played in the site's own player (no YouTube): it plays, freezes at `freeze` with
the question over the frame, and after the answer plays to the end. Cut it to the moment: ~10-20 seconds before the
decision and ~5-15 after, 720p **H.264 mp4** (plays in every browser), a few MB. Put it in
`apps/web/public/drills/clips/`. Own games are safe to host; only host others' footage (pro games, other players'
replays) with their permission, and credit it.

```
# Mid is pushed at 1:30: what now?
summary: One line for the list.
order: 1
draft: true
clip: mid-pushed.mp4          a file in apps/web/public/drills/clips/
freeze: 0:12                  where the clip stops for the question
poster: mid-pushed.jpg        (optional: the still shown before Play)
credit: Who played it, which game
lesson: gank-or-farm          (optional: a lesson slug, linked once it's live)
try: /jungle/?side=red&...    (optional: the planner set up for this moment)

## Situation
What the visitor should know that the clip doesn't show: gold, cooldowns, what's up. Shown above the player.

## Options
- [ ] Take Wolves: why not, in a sentence.
- [x] Gank mid: why this is the call.
- [ ] Recall: why not.

## Why
The reasoning, in the owner's words (champion-guide formatting: paragraphs, `- ` bullets, `**bold**`).
```

Exactly one option has `[x]`; the build stops if a drill has none or two, no clip file name, or no freeze time.
