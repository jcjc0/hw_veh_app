# The Logbook

A personal web app for tracking what a car costs to run in Singapore: fuel fill-ups, servicing, COE, road tax, insurance, inspections, season parking and other costs. It works out fuel efficiency and cost per kilometre, warns when a service, renewal or inspection is coming due, and gives a yearly cost summary. It is laid out like a motoring magazine, with numbered index tabs down the right-hand side and pages that turn like a book's when you change tabs, and runs entirely in your browser: one HTML file, no server, no account, no dependencies. It can be installed on a phone or computer, works offline, and can keep your logbook in sync across devices through your own Dropbox.

## Features by tab

**01 Overview** (the "cover"). Headline figures for the latest fuel efficiency, cost per km this year and spend this year, plus a COE countdown strip. A "Coming up" panel lists services, COE expiry, road tax, insurance, inspection and season parking dates that are due soon (amber) or overdue (red), each linking to its entry. Below it: a small efficiency trend and the last three fill-ups. On a phone a big "Log a fill-up" button sits at the top, and when it's been well over your usual gap since the last fill-up a dismissible "Forgot one?" note appears.

**02 Fuel.** Log fill-ups with date, odometer, litres, total cost, full tank (on by default), "missed previous", and optional station and note. Price per litre is shown as you type, against last time's. A new fill-up starts with today's date, your usual station and "full tank" filled in; the odometer is left for you, with an estimate from your usual driving as a hint. On a phone the form fills the screen and shows the four main fields, with the rest under "More". The installed app's icon has a "Log a fill-up" shortcut (long-press it, on Android and desktop). The table lists entries newest first with the efficiency and cost per km of each full-to-full stretch. Entries can be edited and deleted (with undo). The fuel log can be exported as CSV.

**03 Trends.** SVG line charts of efficiency over time (with a rolling average of the last 5 stretches) and of price per litre, over 6 months, 1 year or all time. Needs at least two full fills. Every chart can also be shown as a table.

**04 Service.** A maintenance schedule (each item with a km and/or months interval, last-done date and km, and an OK / Due soon / Overdue status) and a service history. One logged visit can cover several items and moves them all forward. Km-based items also get an estimated date from your recent driving rate. A "Next garage visit" box groups items that fall due close together. New vehicles start from a default schedule (see below), which you can switch off item by item, override with your owner's manual figures, or extend with your own items.

**05 Ownership.** The Singapore paperwork:
- **Car info** card with the same fields and order as OneMotoring's vehicle details (vehicle no., make, model, registration dates, OMV, ARF, COE category, QP, dates, term, renewals), car age, and status chips for COE, road tax, insurance and inspection.
- **COE:** countdown and progress bar, 10-year and 5-year renewal cost from a PQP you type in, notes on early and late renewal, the "5-year renewal only once" rule for categories A, B and D, the "paper value" if deregistered today (COE rebate plus PARF rebate) with a chart over the COE term, recording a renewal, and COE depreciation per year (needs the purchase price).
- **Road tax:** payment records (6 or 12 months), next expiry, an estimate of the next amount including the age surcharge for cars over 10 years, late-renewal fees, and a readiness checklist (insurance covers the new period, inspection passed, no outstanding fines).
- **Insurance:** policy records (insurer, policy no., premium, NCD, excess, cover type), premium and NCD history, and a check for gaps in cover or cover that ends before the road tax period does.
- **Inspection:** the next LTA periodic inspection date from the car's age and last inspection, which you can override with the date on LTA's notice. A failed inspection does not move the due date.
- **Season parking:** one pass per car park (HDB, URA, condo, office...), each period with its dates, amount and GIRO setting. Shows the cost per month and a reminder 14 days before a period ends (GIRO passes only once they lapse); "Renew" pre-fills the next period and "Stop tracking" silences a pass you gave up.
- **Other costs:** one-off parking, ERP top-ups, car wash, accessories, repairs, tyres, fines and so on, listed by year.

**06 Year in Review.** Pick a year to see a stacked bar chart of spending per month by category (fuel, servicing, insurance, road tax, COE renewal, inspection, season parking, other), category totals and shares, km driven, litres, average efficiency and running cost per km (with and without COE renewals), and the change against the previous year. COE depreciation is shown as a separate non-cash line. Payments count in the year they were paid.

**07 Garage.** Add, edit and remove vehicles (removal can be undone), connect Dropbox to sync, set the currency symbol, efficiency unit (L/100 km or km/L) and the "due soon" thresholds (default 30 days / 1,000 km), export and import backups, and export the fuel log as CSV.

Also: multiple vehicles (picker in the masthead), light / dark / automatic theme, page-turn transitions between tabs (off with reduced motion), a narrow-screen layout, keyboard-navigable tabs, and two open tabs stay in sync.

## Singapore rules and the disclaimer

The app builds in Singapore's rules for:
- **COE:** 10-year renewal at the full PQP, 5-year renewal at half the PQP (rounded up); categories A, B and D may renew for 5 years only once; renewal within 1 month after expiry with a late fee by engine size.
- **PARF and COE rebates:** COE rebate from the unused months; PARF rebate by age at deregistration in three schedules (COE obtained before Feb 2023; Feb 2023 to Feb 2026 with a S$60,000 cap; from the 2nd bidding exercise of Feb 2026 with the lower 30% to 5% schedule and a S$30,000 cap).
- **Road tax:** age surcharge of 10% to 50% for cars over 10 years, and late-renewal fees.
- **Inspection:** none under 3 years, every 2 years from 3 to 10 years, yearly after 10 years.
- **Insurance:** gap checks against the road tax period (an insurance requirement for renewing road tax).

**Please read this:**
- The rules are as of the date in `SG_RULES.asOf` in `index.html` (currently 10 Dec 2026), and the Ownership tab shows "Rules as of <date>, check OneMotoring". LTA changes them from time to time.
- The default maintenance intervals are **general guidelines** compiled from published sources, not advice for your car. **Your owner's manual and OneMotoring always win.**
- The app **does not connect to OneMotoring** or scrape it (OneMotoring has no public API and vehicle details sit behind Singpass). You copy the figures across yourself; the form follows OneMotoring's field order to make that quick.
- All figures (rebates, renewal costs, road tax estimates) are estimates for planning, not official amounts.

## Running it

Either open `index.html` directly in a browser, or serve the folder:

```
python -m http.server 8770
```

and visit http://localhost:8770/.

**Where your data lives.** Everything is kept in that browser's `localStorage`, on that machine only:
- `vlog-data`: all vehicles and records, as one JSON object.
- `vlog-theme`: the theme choice (`light` or `dark`; absent means follow the system).
- `vlog-data-unreadable`: only created if saved data ever fails to parse; the unreadable copy is kept there instead of being overwritten.
- `vlog-nudge-dismissed`: which car's "Forgot a fill-up?" note you dismissed (this device only).

With Dropbox connected, the sync keys `vlog-dropbox`, `vlog-sync` and `vlog-presync` are kept too (see `PLAN.md`), and a copy of the logbook lives in your Dropbox at `Apps/The Logbook/logbook.json`.

Note that `file://` and `http://localhost` are different origins, so data saved while opening the file directly is not visible when serving it, and vice versa. Clearing site data in the browser deletes your logbook.

**Install and sync.** The hosted copy is at https://hwvehapp.vercel.app/ (deployed from `main`). Install it from the browser (on iPhone: Share, then Add to Home Screen), and it keeps working offline. In 07 Garage, "Connect Dropbox" keeps the logbook in your own Dropbox and syncs it between your devices: each record merges on its own and the newest change wins. Only the app's own Dropbox folder is used, and nobody else (including whoever hosts the app) can see it. Sync needs the Dropbox app key set in `DROPBOX_APP_KEY`; see "Setting up Dropbox" in `PLAN.md`.

**Backups.** In 07 Garage, "Export backup" downloads `vehicle-logbook-YYYY-MM-DD.json`. "Import backup" checks the file, asks before replacing your data, and can be undone straight after. Use this to keep a copy or move to another browser or machine. Backups from older versions keep loading.

## Running the tests

The tests cover the calculation model (efficiency, dates, service status, COE, rebates, road tax, inspection, insurance gaps, renewals, yearly summary, data normalisation). They need a web server, because `tests.html` fetches `index.html` and runs the code in its `<script id="model">`:

```
python -m http.server 8770
```

then open http://localhost:8770/tests.html. A passing run shows "N passed, 0 failed" in green and the page title becomes `PASS`; failures are listed in red under their group with the error message, and the title becomes `FAIL <count>`.

## How fuel efficiency is calculated

The app uses the **full-tank method**, because the fuel used over a stretch is only known exactly between two full fills.

- For each full fill, the distance is its odometer reading minus the previous full fill's reading. The litres are everything bought after that previous full fill, up to and including this one, so any partial top-ups in between are counted.
- L/100 km = litres / distance x 100, and km/L = distance / litres. Fuel cost per km is worked out over the same stretches.
- **Partial fills** (full tank unticked) produce no figure of their own; their litres and cost roll into the next full fill.
- **Missed previous:** if you forgot to log a fill-up, tick "missed previous" on the next one. The stretch containing the gap is skipped, because its litres are unknown, and counting restarts from that fill if it is a full one.
- The first full fill is the baseline and has no figure.
- Odometer readings must fit between the readings before and after them in date order.

The overall average is total litres over total km across all complete stretches; the Overview compares the latest stretch against it ("4% better than usual").

## Project structure

The app is deliberately **one self-contained `index.html`** with inline CSS and JavaScript: no frameworks, no build step, no libraries (charts are drawn as inline SVG by the app's own code), no web fonts. It works offline (`sw.js`).

Inside `index.html`:
- `<style>`: tokens (colours as CSS variables, with the dark "night edition" swapped in), base, layout, components, utilities, responsive and motion, and view styles.
- `<script id="model">`: the `Model`, pure calculations with no DOM and no storage, plus the constants `DEFAULT_SCHEDULE` (maintenance intervals) and `SG_RULES` (Singapore rule figures). An API reference sits in the comment at the top.
- `<script id="app">`: the shell: DOM helper, formatters, tab router (URL hash), theme toggle, masthead, toasts with undo, dialogs and forms, the SVG charts, the Dropbox client and the install/offline/update code.
- `<script id="views">`: the `Store` (load, save, the single update path, two-tab sync), `Sync` (Dropbox merge) and one view per tab.

Other files:
- `manifest.webmanifest`, `sw.js` and `icons/`: what makes it installable and work offline.
- `tests.html`: the model test page described above.
- `PLAN.md`: the specification: data model, calculations, rules, default schedule with the reasoning and spread behind each interval, and sources.

## Sources

Singapore rules (LTA OneMotoring, read Dec 2026):
- [Inspection](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/inspection.html)
- [COE renewal](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/coe-renewal.html)
- [Road tax](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/road-tax.html)
- [PARF and COE rebates](https://onemotoring.lta.gov.sg/content/onemotoring/home/buying/rebates/parf-coe-rebate.html)
- [LTA: revised PARF schedule (Feb 2026)](https://www.lta.gov.sg/content/ltagov/en/newsroom/2026/2/news-releases/revision-parf-rebate-schedule-cap.html)

Maintenance intervals (checked Dec 2026; see the table in `PLAN.md` for the figures and spread):
- Engine oil, spark plugs, coolant, severe use: [O'Reilly schedule](https://www.oreillyauto.com/automotive-maintenance-schedule), [Kia owner's manual: scheduled maintenance](https://ownersmanual.kia.com/full_webhelp/YBC/2023/en_RG/topics/chapter7_4_6.html), [Mazda3 owner's manual](https://owners-manual.mazda.com/gen/en/mazda3/mazda3_8gd7ee17h/contents/07020106.html), [Hyundai severe usage](https://ownersmanual.hyundai.com/full_webhelp/LX2/2025/en_GN/idf828f760b7b.html), [CarGurus](https://cargurus.com/Cars/articles/the-car-maintenance-schedule-you-should-follow)
- Brake fluid: [Cars.com](https://www.cars.com/articles/how-often-do-i-need-to-change-my-brake-fluid-1420680336417/), [Haynes](https://us.haynes.com/blogs/tips-tutorials/how-change-your-brake-fluid), [Motor1 (Honda)](https://www.motor1.com/news/780499/honda-brake-fluid-change/), [Audi](https://www.audiusa.com/us/web/en/service/parts/fluids/layer/brake-fluid.html)
- Tyres: [Michelin: rotation](https://www.michelinman.com/auto/tips-and-advice/advice-auto/tire-maintenance/tire-rotation-how-to-rotate-tires), [Michelin: when to replace](https://www.michelin.ca/en/auto/learn/tire-buying-guide/when-to-replace-tires), [Discount Tire](https://www.discounttire.com/learn/when-to-replace-tires), [Tire Rack](https://www.tirerack.com/upgrade-garage/when-should-tires-be-replaced)
- Suspension: [KYB](https://kyb.com/resources/shock-strut-basics/reasons-to-replace-shocks/), [Cars.com](https://www.cars.com/articles/how-often-should-i-replace-my-struts-or-shock-absorbers-1420683869648), [YourMechanic](https://www.yourmechanic.com/article/how-often-does-the-suspension-system-require-routine-maintenance)
- Filters, transmission, alignment: [Tesla service intervals](https://www.tesla.com/en_CA/support/vehicle-maintenance), [AAA checklist](https://www.aaa.com/autorepair/articles/time-stamped-car-maintenance-checklist), [The Drive](https://www.thedrive.com/cars-101/36019/car-maintenance-schedule), [Yelp](https://www.yelp.com/article/car-maintenance-checklist-how-to-keep-your-car-in-top-condition)
- Battery, timing belt: [AAA: timing belts](https://cluballiance.aaa.com/the-extra-mile/advice/car/when-should-timing-belts-be-replaced), [carwow](https://www.carwow.co.uk/editorial/owning-a-car/maintenance-repair-and-care/how-often-should-you-replace-your-timing-belt), [AAA Exchange](https://exchange.aaa.com/adulting-with-aaa/car-care/the-what-when-and-why-of-car-maintenance/)
- Brake pads, discs, wipers: [Peddle](https://peddle.com/blog/maintenance-and-repair/maintenance-intervals-for-all-the-little-things-fluid-wipers-tires-brakes-etc), [TRW](https://www.trwaftermarket.com/globalassets/na/articles/when-to-do-what.pdf), [KBB](https://www.kbb.com/car-advice/car-maintenance-service-intervals/)
