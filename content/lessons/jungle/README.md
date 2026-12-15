# Jungle lessons

One file per lesson, named by its URL: `gank-or-farm.md` is `/learn/jungle/gank-or-farm/`. Lessons are written from
the owner's answers in chat (no AI filler) and sit on the jungle gold model (`docs/next-steps.md` item 10).

The head, above the first `##`:

```
# Title
summary: One line for the lesson list and search results.
order: 3
draft: true
try: /jungle/?side=red&...   (optional: a planner link set up for this lesson)
```

A lesson stays a **draft** (shown by `next dev`, left out of the built site) until the owner approves it and it says
`draft: false`.

The body uses the champion-guide formatting (`content/guides/README.md`): `## Heading` sections, blank-line paragraphs,
`- ` bullets, `**bold**`. A `## Remember` section becomes the "one thing to remember" box at the top.
