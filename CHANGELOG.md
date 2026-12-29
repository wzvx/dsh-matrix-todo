# Changelog

## 1.2.0

- Sidebar due reminder: the 「四象限待办」/「Todo matrix」sidebar label turns
  red when any open to-do is overdue and yellow when any open to-do is due
  today. Overdue wins when both exist, completed rows never count, and the
  label returns to its normal color once nothing is due. The reminder is
  injected through the row's trailing slot and uses the same
  `--dsw-alias-state-error-primary` / `--dsw-alias-state-warn-primary` tokens
  as the panel, so it follows light and dark themes.
- The sidebar reminder stays live without keeping the panel open: every list
  the panel loads or mutates is published immediately, and the marker polls
  the cached list every 30 seconds (midnight rollover) and refreshes when the
  page becomes visible again.
- Added offline regression tests in `test/sidebar-due.test.mjs` (run with
  `npm test` / `node --test`) covering tone priority, completed rows, panel to
  sidebar sync, stale-response protection, midnight rollover, double
  evaluation and plugin re-activation, plus a `test` script in `package.json`.

## 1.1.3

- Host compatibility: declare `engines.dsh` as `>=0.2.1-rc.5` (minimum only, no upper bound) in `package.json`, and state the same requirement in the README badge and prerequisite tables.

## 1.1.2

- Completed-view empty state now reads "Less is More." in both locales
  (English previously said "No completed to-dos yet.").
- Quadrant/completed switcher is a sliding pill instead of a fixed label: the
  fill is derived from the label ink, so it stays visible on light backgrounds
  where the host layer token is effectively white, and it animates between the
  two tabs (`prefers-reduced-motion` disables the slide).
- In the Cross frame style the header controls no longer draw their own
  hairline wrapper, so the quadrant cross lines are the only lines on screen.

## 1.1.1

- GitHub account rename: the repository moved from
  `Zhang-Eli/dsh-matrix-todo` to `wzvx/dsh-matrix-todo`. Package metadata
  (author/repository/homepage/bugs), README links, LICENSE and the settings
  panel footer ("Developed by wzvx", repo/issues links) now point at the new
  handle. No functional changes.

## 1.1.0

- First-run guide: when the panel opens on an empty store, the client sends
  seven localized onboarding to-dos (one per interaction: add, drag, edit,
  quadrant split, settings, overdue coloring, date picker). The Host writes
  them once behind a new `seeded` flag, so deleting the guide never brings it
  back; an existing list is treated as already seeded (no duplicates for
  upgrades).
- New `seed` API action: idempotent, accepts localized titles from the client,
  validates them like any other create, and stamps their own creation order.

## 1.0.1

- Drop the module-level window guard so the client bundle re-registers after
  hot reload or after the plugin row is disabled and enabled again (the loader
  already de-duplicates by bundle URL).

## 1.0.0

First public release.

- Eisenhower-matrix panel: four importance × urgency quadrants (do first /
  schedule / delegate / drop), each auto-filling the panel with its own count
  and an inline "add here" row.
- One-click switch between the matrix and the completed view; completed items
  can be restored or removed, and clearing requires a second confirmation.
- Drag any to-do to reorder inside a quadrant or drop it into another quadrant
  (the important/urgent flags follow it); the order is persisted.
- The centre dot resizes the quadrants (20%–80%), snaps back to an even split,
  and a double click resets it.
- Per-item due dates with a hand-drawn picker (single click previews, double
  click commits and adds the item); due/overdue items are colour-marked and can
  show a countdown.
- Completing an item pops a random encouragement in the centre of the plugin
  panel, split into "on time" praise and "overdue" encouragement, never
  repeating the previous line.
- Double-click a to-do to edit its title in place; Enter saves, Escape cancels.
- Settings: urgent column side, frame style (cards / grid / cross), soft
  quadrant tint, corner radius, font size, text wrap or truncate, date or
  countdown, custom sidebar label, reset to defaults.
- Minimal styling built only on `--dsw-alias-*` theme tokens, so the panel
  follows light/dark appearance and the active skin.
- Bilingual UI (English / 简体中文) following the Harness language setting.
- Data and settings live in one JSON file under the profile (`data/dsh-matrix-todo/todos.json`),
  written atomically with a serialised queue; a corrupt file is backed up and
  replaced with an empty list.
- Settings footer links to GitHub feedback and the author's profile.
