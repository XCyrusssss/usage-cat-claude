# usage-cat

A thin band above the Claude Code prompt with a small orange tabby cat, two swords
crossed on its back, that walks from left to right as your weekly Claude usage
goes up.

- **Position** = percent of your seven-day limit used (left edge 0%, right edge 100%).
- **Flag** at your personal cap (60% by default), then a locked **reserve** box.
- **Poses:** walks when on pace, runs when ahead of pace, stops and looks back
  within 3 points of the flag, sits on the reserve box past the cap, and sleeps
  for the first 6 hours after the weekly reset (until usage passes 1%).
- **Hover:** `41% used · resets Thu 09:00 · 6 pts under pace`.
- **Toasts** at 30%, 45%, 55% and when you reach the cap, once each per week.

"On pace" means used ≈ cap × share of the week gone; "ahead" is more than
5 points over that line.

The figures come from Claude Code itself (the same weekly limit the app
reports). The mod makes no network calls and never reads your login or
cookies. It needs a Claude subscription, and shows after the first reply of a
session; until then it shows the last reading, dimmed.

## Install

Type this at the prompt of a Claude Code session:

```
/plugin install usage-cat --marketplace XCyrusssss/usage-cat-claude
```

Answer `y` to add the marketplace, then pick a scope.

## Use

- `/cat-cap` shows your cap; `/cat-cap 70` changes it (5–100).
- Reduced motion (system or app setting) stills the animation.

## Files

- `hooks/register.tsx`: reads usage, draws the band, toasts, `/cat-cap`
- `hooks/logic.ts`: pace, poses, labels, toast rules
- `hooks/cat.ts`: the cat and flag drawings
- `hooks/register.test.tsx`: tests (`claude plugin test .`)

MIT licensed.
