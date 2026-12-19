# Changelog

## 0.2.0

- **Thinner band**: about 17 px tall. The cat walks on the usage line, and the
  flag sits at the start of the reserve box.
- **New week, clean slate**: a saved reading whose reset has passed now shows
  0% and a sleeping cat ("new week, waiting for a reading"), not last week's
  figure.
- **Reset time as a span**: "resets in 4d 18h", the same on every machine,
  whatever its time zone.
- **Forecast**: the hover says when you'd reach your cap at your recent rate
  ("cap in ~1d 12h"), or that you won't before the reset.
- **5-hour limit**: shown in the hover ("5h: 80%"), with one toast at 90% per
  five-hour window.
- **Settings**: cap, toast levels, pace (whole week or weekdays only), sleep
  length, and a plain-text terminal cat, in Claude Code's plugin settings.
  `/cat-cap reset` goes back to the setting.
- **Toasts once, everywhere**: matched per week by the hour, and recorded with
  a versioned write, so two sessions reading at once toast once.
- **Terminal**: used `━` and unused `─` are told apart up to the flag.
- **Mobile**: the summary shows under the band, as nothing hovers there.
- **Fixes**: the band no longer refuses to draw at a reading with a decimal
  (Box widths are whole percents); each pose's drawing is made once, so a
  redraw doesn't restart the walk mid-step.

## 0.1.0

- First version: the cat, the flag at your cap, the locked reserve, five
  poses, hover summary, toasts at 30, 45, 55% and the cap, `/cat-cap`.
