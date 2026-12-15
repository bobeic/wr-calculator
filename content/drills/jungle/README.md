# Jungle drills

"What would you do?": a moment from a real game stops just before a decision; the visitor picks a play, then sees
the call, the reasoning, and what happened next. One file per drill, named by its URL: `mid-pushed-at-1-30.md` is
`/drills/jungle/mid-pushed-at-1-30/`. The call and the reasoning are the owner's, from chat; nothing goes live until
the owner approves it (`draft: false`).

**Footage** is a YouTube video played in YouTube's own player (nothing is downloaded or re-hosted): pro games, other
replays, or the owner's own. The video's owner can turn embedding off, so credit the channel. Own clips or screenshots
could be hosted later.

```
# Mid is pushed at 1:30: what now?
summary: One line for the list.
order: 1
draft: true
video: <YouTube id, the part after watch?v=>
start: 1:05      plays from here...
freeze: 1:32     ...and stops here, before the decision
reveal: 1:50     after the answer: plays from freeze to here (optional)
credit: Channel name, game or event
lesson: gank-or-farm          (optional: a lesson slug, linked once it's live)
try: /jungle/?side=red&...    (optional: the planner set up for this moment)

## Situation
What the visitor should know that the video doesn't show: gold, cooldowns, what's up.

## Options
- [ ] Take Wolves: why not, in a sentence.
- [x] Gank mid: why this is the call.
- [ ] Recall: why not.

## Why
The reasoning, in the owner's words (champion-guide formatting: paragraphs, `- ` bullets, `**bold**`).
```

Exactly one option has `[x]`; the build stops if a drill has none or two, or if the times are out of order.
