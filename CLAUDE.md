# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

- The app is deliberately one self-contained `index.html` (inline CSS and JS, data in localStorage). Don't add frameworks, build tools or dependencies unless asked.
- `PLAN.md` is the spec. Update it whenever behaviour changes.

## Architecture boundaries

`index.html` has three scripts, loaded in this order; keep code in the right one.

- `<script id="model">` defines only the global `Model`: pure calculations, no DOM, no localStorage. Anything that depends on "now" takes a `today` string argument instead of reading the clock (only `todayStr()` and `newId()` touch it). The API reference is the comment at the top of that script; keep it in step when you add or change a function. `tests.html` extracts and runs this script on its own, so it must not reference anything defined in the other two.
- `<script id="app">` is the shell (`h()`, formatters, `App`, Router, theme, toast, dialogs/forms, `Charts`). It knows nothing about the data format.
- `<script id="views">` holds `Store` (API comment at its top) and the views. `Store.update(fn, opts)` (and `Store.replace` for backup import) is the only way to change data: mutate the draft inside `fn`, never `Store.data` directly. It normalizes, saves, then redraws the open tab.
- Views rebuild their whole tab body on every render; never patch the DOM in place to reflect data changes. To keep focus across a redraw, give controls `dataset: { focusKey: '...' }` and pass `focus` in `Store.update` opts. Calculated figures are never stored; derive them from records in the Model.

## Constants and rules

- Default maintenance intervals live in `Model.DEFAULT_SCHEDULE`; every Singapore rule figure (PARF tiers, surcharges, late fees, inspection ages, reminder lead times) lives in `Model.SG_RULES`. Change figures there, never inline in views, update `SG_RULES.asOf` for rule changes, and update the matching table/section and sources in `PLAN.md`.

## Data compatibility

- Saved data and old backup files must keep loading. `Model.normalize(raw)` is the single migration point (used by `Store.load` and backup import): fill missing fields with defaults, coerce, drop only truly invalid records. Records and settings are copied with `Object.assign({}, r, ...)`, so unknown keys are preserved; keep it that way. If the schema changes, handle the old shape in `normalize` and add a `normalize` test with old-format input.

## Dates

- Dates are local `"YYYY-MM-DD"` strings everywhere. Never use `new Date("YYYY-MM-DD")` (parsed as UTC, off by a day in Singapore). Use `Model.addDays` / `addMonths` / `daysBetween` / `monthsBetween` / `isDate`, and `App.today()` (views) or a `today` argument (Model).

## Testing and verification

- Serve the folder (`python -m http.server 8770`, or the `logbook` config in `.claude/launch.json` on port 8770) and open `/tests.html`; it must show 0 failed (page title `PASS`). It fetches `index.html`, so it does not work from `file://`. Add tests to `tests.html` for any Model change.
- UI changes have no automated tests: check them in the browser, including that data survives a reload, the dark theme, and a 375px-wide viewport.
