# usage-cat

A thin band above the Claude Code prompt where a small orange tabby, two swords
crossed on its back, walks from left to right as your weekly Claude usage goes
up.

<p align="center"><img src="assets/usage-cat.gif" width="720" alt="The orange tabby walking along the usage line past the flag at the cap"></p>

### See how it works (40 seconds)

<a href="https://github.com/XCyrusssss/usage-cat-claude/blob/main/assets/usage-cat-explainer.mp4"><img src="assets/usage-cat-video-poster.png" width="720" alt="Explainer video: the band above the prompt, the hover card, the poses and the install line. Click to play."></a>

The band above the prompt, the hover numbers and toasts, what each pose means, and the one-line install. Click the picture to play it (it opens GitHub's video player), or [download the MP4](assets/usage-cat-explainer.mp4).

![Mock-up of the band in each pose, light and dark: the cat on the usage line, the flag at 60%, the reserve box after it](assets/preview.png)

*(The animation and the mock-up of each pose are drawn from the mod's own SVGs; the real band uses your app's colours.)*

- **Position** = percent of your seven-day limit used (left edge 0%, right edge 100%).
- **Flag** at your personal cap (60% by default), then a locked **reserve** box.
- **Poses:** walks when on pace, runs when more than 5 points ahead of pace,
  stops and looks back within 3 points of the flag, sits on the reserve box
  past the cap, and sleeps after the weekly reset (6 hours by default, until
  usage passes 1%).
- **Hover:** `41% used · resets in 4d 18h · 6 pts under pace · cap in ~2d 3h · 5h: 80%`.
  On mobile, where nothing hovers, this line shows under the band.
- **Toasts** at 30%, 45%, 55% and when you reach the cap, once each per week,
  and once per window when the 5-hour limit passes 90%.

"On pace" means used ≈ cap × share of the week gone (or of its weekday hours,
with the weekdays setting). The forecast uses the readings of the last 24
hours on that machine.

The figures come from Claude Code itself: the same limits the app reports. The
mod makes no network calls and never reads your login or cookies. It needs a
Claude subscription (Pro or Max) signed in with `/login`; under API billing
there are no weekly limits to show, and the band keeps the last reading,
marked "last seen".

## Install

Type this at the prompt of a Claude Code session:

```
/plugin install usage-cat --marketplace XCyrusssss/usage-cat-claude
```

Answer `y` to add the marketplace, then pick a scope. From a shell:

```
claude plugin marketplace add XCyrusssss/usage-cat-claude
claude plugin install usage-cat@usage-cat-claude
```

## Use

- `/cat-cap` shows your cap; `/cat-cap 70` changes it (5–100) on this machine;
  `/cat-cap reset` goes back to the setting.
- Settings (Claude Code's plugin settings for `usage-cat`):
  - **Weekly cap (%)**, default 60
  - **Toast at (%)**, default `30,45,55`
  - **Pace**: `even` (the whole week) or `weekdays` (Monday to Friday)
  - **Sleep after reset (hours)**, default 6
  - **Plain-text cat in the terminal**: `=^.^=`, for fonts without the cat glyphs
- Reduced motion (system or app setting) stills the animation.

## Develop

- `hooks/register.tsx`: reads usage, draws the band, toasts, `/cat-cap`
- `hooks/logic.ts`: pace, poses, forecast, labels, toast rules, settings
- `hooks/cat.ts`: the cat and flag drawings
- `hooks/register.test.tsx`: tests

```
claude plugin validate .
claude plugin test .
```

Both run on every push (`.github/workflows/check.yml`). Raise `version` in
`.claude-plugin/plugin.json` and add to `CHANGELOG.md` with each change, so
installed copies update.

MIT licensed.
