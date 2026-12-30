<p align="center">
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D22-3178c6" />
  <img alt="dsh" src="https://img.shields.io/badge/DSH-%3E%3D0.2.1--rc.5-2563eb" />
  <img alt="npm" src="https://img.shields.io/npm/v/dsh-matrix-todo?label=dsh-matrix-todo" />
  <img alt="license" src="https://img.shields.io/badge/license-MIT-2ea44f" />
</p>

<p align="center">
  <a href="README.md">中文</a> &nbsp;·&nbsp; <b>English</b>
</p>

# Eisenhower Matrix To-Do · dsh-matrix-todo

## 1. What it is

A sidebar four-quadrant to-do plugin for DeepSeek Harness. The main view is the Eisenhower matrix (important × urgent), with a one-click "Completed" toggle in the top-right corner. All data lives on your machine in a single JSON file.

- **Not one long list**: every to-do naturally lands in one of four quadrants — *Do now / Plan it / Delegate / Don't do* — and dragging it to another quadrant flips its important/urgent flags for you
- **Due-date nudges**: items due today are bolded and overdue rows turn red; the sidebar entry title mirrors the urgency (red when any open item is overdue, yellow when only today's items are due) and returns to normal once nothing is due; switch between calendar dates (`11-15`) and countdowns (`7d`, `-3d`)
- **Guided first run**: on the very first open with an empty list, 7 localized seed to-dos appear covering all four quadrants; delete them and they never come back
- **Layout you control**: urgent column left or right, border style, quadrant tints, corner radius, font size, row/column ratios (drag the center dot, double-click to reset)
- **Theme-aware**: every color comes from Harness theme tokens, so light and dark mode both just work
- **Bilingual UI**: interface copy follows your Harness language setting

## 2. Preview

The four-quadrant panel (soft tint version):

![Four-quadrant panel · soft tints](assets/screenshot-1.png)

The same panel (plain background version):

![Four-quadrant panel · plain background](assets/screenshot-2.png)

| Area | What you can do |
|---|---|
| Title row (top-left) | "To-Do · Important × Urgent" orientation hint |
| Top-right toggle | Switch between the "Four quadrants" and "Completed" views; completed items can be restored or deleted |
| Quadrant header | Quadrant name, important/urgent markers, live count for that quadrant |
| To-do row | Check to complete; double-click the title to edit in place; the due date is pinned to the far right |
| Empty quadrant space / "＋ Add" | Create a new to-do belonging to that quadrant right there |
| Matrix center dot | Drag to resize row/column ratios; double-click to restore the even split |
| Sidebar entry (Four-Quadrant To-Do) | Title text follows the due state: red while any open item is overdue, yellow while only today's items are due, normal otherwise |

## 3. Quick start

### 3.1 Prerequisites

| Item | Requirement |
|---|---|
| DeepSeek Harness | Desktop version installed and working, DSH `>=0.2.1-rc.5` |
| Runtime | Node.js ≥ 22 shipped with the Host — nothing extra to install |
| Permissions | Read/write access to the Harness profile data directory |

### 3.2 Installation

From npm (recommended):

```bash
dsh plugin --profile desktop add dsh-matrix-todo
```

Or search for `dsh-matrix-todo` in the Harness plugin marketplace and click install.

From a source checkout (if you want to hack on the code):

```bash
git clone https://github.com/wzvx/dsh-matrix-todo.git
```

Then, in the Harness plugin manager:

```text
plugin_manager install_bundle  target: <absolute path to this repo>
```

**Restart DeepSeek Harness** after installing to load the panel.

### 3.3 First-time setup

1. Open the "Four-Quadrant To-Do" entry in the sidebar.
2. On a first, empty list you get 7 guided to-dos that teach drag-sorting, double-click editing and the date panel.
3. Try it out: drag a to-do into another quadrant; double-click a title to rename it; use the calendar button to set a due date (single-click to preview, double-click to confirm).
4. The gear icon in the top-right adjusts borders, tints, font size and urgent-column direction; changes apply instantly and are saved automatically.

### 3.4 Restoring in a new environment

All your data is one file:

```text
%DSH_PROFILE_DIR%\data\dsh-matrix-todo\todos.json
```

Copy it to the same location in the new environment, install the plugin, and everything is back (to-dos + UI settings). Prefer another location? Override it in the plugin config:

```yaml
- id: matrix-todo
  config:
    dataPath: 'D:\notes\todos.json'
```

### 3.5 Verification

- After the restart, "Four-Quadrant To-Do" appears in the sidebar;
- Opening the panel shows the four quadrants, and the 7 guided to-dos appear on a first empty list;
- The data file exists at the path above.

## 4. Design trade-offs

- **No agent tools**: Harness already ships the built-in `personal_todo` tool, so the panel deliberately does not expose a second set of to-do semantics — one source of truth.
- **Seeding happens once**: deleting the guided to-dos counts as "learned"; they will not come back automatically. See the FAQ to bring them back.
- **Single file + atomic writes**: data is written as "temp file + replace", so a power cut mid-save cannot corrupt your file; if the file really is damaged, it is first backed up as `todos.corrupt-<timestamp>.json` and the app starts with an empty list.
- **A restart is required**: panels mount at Harness startup; there is no hot reload.
- **Theme tokens only**: the panel ships no palette of its own, so it blends into both dark and light mode.
- **Newest first**: until you sort manually, items are ordered by creation time (newest on top); once you drag, your order is final.

## 5. Uninstall & rollback

```bash
dsh plugin --profile desktop remove dsh-matrix-todo
```

Or remove it in the plugin marketplace, then restart Harness.

- Uninstalling does **not** delete your to-do data — `todos.json` stays in the data directory;
- To wipe everything: delete the `%DSH_PROFILE_DIR%\data\dsh-matrix-todo\` folder;
- Rollback: restore a backup (`todos.corrupt-<timestamp>.json` or your own copy) as `todos.json`, then start Harness again.

## 6. FAQ

**No "Four-Quadrant To-Do" in the sidebar after installing?**
Restart DeepSeek Harness — panels load at startup.

**How do I get the 7 guided to-dos back?**
Clear all to-dos, set `seeded` to `false` in `todos.json`, restart Harness and open the panel.

**Why is a to-do red?**
Its due date has passed. Items due today are bolded; overdue dates and titles turn red. The sidebar "Four-Quadrant To-Do" title mirrors the signal: red when any open item is overdue, yellow when only today's items are due. You can switch between the "date / countdown" display in settings.

**My manual edits to todos.json didn't take effect?**
Invalid values are ignored and fall back to defaults. Edit the file after quitting Harness, or restart it so the file is re-read.

**How do I migrate to a new machine or disk?**
Copy `todos.json` to the same location in the new environment, or point `dataPath` at a custom file (see *Restoring in a new environment*).

**Is there batch editing?**
No multi-select; one drag moves one item. The only batch action is "Clear completed", which asks for confirmation.

## 7. License

MIT © wzvx — see `LICENSE`.
