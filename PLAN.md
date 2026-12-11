# Vehicle Logbook: Plan

A personal web app for tracking what a car costs to run in **Singapore**: fuel fill-ups, servicing, COE, road tax and insurance. It works out fuel efficiency and cost per kilometre, warns when a service, renewal or inspection is coming due, and gives a yearly cost summary. It looks like a motoring magazine, with section tabs down the side.

**Status:** all seven tabs built: shell, Model, Store, Overview, Fuel, Trends, Service, Ownership, Year in Review and Garage. v4.0 (installable, offline, Dropbox sync) and v4.1 (quick logging) are built; v4.2 (photos, claims, closing the books) is planned. See "Version 4 plan".

## Technology

**One self-contained `index.html` (inline CSS and JS). Data is kept in the browser's localStorage.** Since v4.0 it is joined by `manifest.webmanifest`, `sw.js` (offline support) and `icons/`, so it can be installed, and it can sync through each person's own Dropbox.

- No frameworks, build tools or dependencies. Open the file in a browser, or serve the folder with `python -m http.server`.
- Charts are drawn as inline SVG by the app's own code, with no chart library.
- No web fonts. A system serif stack (Georgia / "Times New Roman") for headlines and a system sans-serif for body text, so the page works offline.
- The working copy lives in one browser on one machine. Connecting Dropbox (v4.0) keeps it on every device; JSON backup export/import (Feature 7) still keeps a copy or moves it by hand.

## Units and settings

- Distance in **km**, fuel in **litres**, efficiency shown as **L/100 km** (default) or **km/L**, which you can switch in Settings.
- **Defaults are for Singapore:** currency `S$`, dates shown as `10 Dec 2026` (`en-SG`), engine size in cc, and Singapore's rules for COE, road tax and inspection (see "Ownership: COE, road tax, insurance and car info"). The currency symbol is still a setting. Amounts are stored as plain numbers, so changing the symbol never changes the data.
- Dates are stored as local `"YYYY-MM-DD"` strings, so they sort correctly as text.

## Data model

Everything is stored as one JSON object under the localStorage key `vlog-data`. Other keys:
- `vlog-theme` (`light` / `dark`, absent = follow the system) and `vlog-data-unreadable` (a copy of saved data that could not be parsed, kept so the next save doesn't destroy it).
- Sync (v4.0), all per device and never synced: `vlog-dropbox` (Dropbox tokens and account name), `vlog-dropbox-pending` (the PKCE verifier while connecting), `vlog-sync` (`{rev, lastSync, dirty, firstDone}`), `vlog-presync` (this device's copy from just before its first merge, for "Undo merge"), `vlog-ios-hint` (the iPhone "Add to Home Screen" note was dismissed). Quick logging (v4.1), per device: `vlog-nudge-dismissed` (`{vehicleId: id of the latest fill-up when its "Forgot one?" note was dismissed}`). `vlog-dropbox-key` is a local-testing aid read only on localhost.

```
{
  version: 1,
  settings: { currency, efficiencyUnit: "l100" | "kml", warnDays, warnKm, activeVehicleId, updatedAt },
  tombstones: { [id]: deletedAtMs },                      // v4.0 sync: remembered deletions (kept 400 days)
  vehicles: [ { id, name, startOdometer, purchaseDate, purchasePrice,
                engine: "petrol" | "diesel" | "hybrid" | "ev",
                timingDrive: "belt" | "chain" | "unknown",
                usage: "normal" | "severe",
                info: {                                   // "car info", mirrors OneMotoring vehicle details
                  vehicleNo, make, model, manufactureYear, engineCc, powerKw, colour,
                  originalRegDate, regDate, omv, arfPaid, parfEligible,
                  coeCategory: "A" | "B" | "C" | "D" | "E", coeQpPaid, coeStartDate, coeExpiryDate,
                  coeTermYears: 10 | 5, coeRenewals, parfTier: "pre2023" | "2023" | "2026",
                  parfTierAuto,                           // true: parfTier is worked out from the COE start date
                  inspectionDueDate,                      // optional: the date on LTA's notice (overrides the estimate)
                  pqp, pqpDate                            // the PQP last typed in the COE panel, and when
                } } ],
  fuel:     [ { id, vehicleId, date, odometer, litres, cost, fullTank, missedPrevious, station, note } ],
  services: [ { id, vehicleId, templateId | null, name, kind: "replace" | "inspect",
                intervalKm, intervalMonths, source: "default" | "manual" | "custom",
                lastDoneDate, lastDoneKm, lastDoneEstimated, enabled, note,
                lifeFromDate, lifeFromKm } ],             // optional: when a part with an expected life was fitted
  serviceLog: [ { id, vehicleId, serviceIds: [ … ], serviceId (= serviceIds[0] | null), date, odometer, cost, garage, note,
                  before: { [serviceId]: { lastDoneDate, lastDoneKm, lastDoneEstimated } } } ],
  expenses: [ { id, vehicleId, type: "insurance" | "roadtax" | "coe" | "inspection" | "parking" | "other",
                date, amount, coversFrom, coversTo, note,
                details: { … per type, see Ownership section } } ]
}
```

- **Multiple vehicles** are supported from the start. Every record carries a `vehicleId`, and a vehicle picker in the masthead switches between cars. Most people will only ever have one, so with a single vehicle the picker just shows its name.
- `services` holds the **schedule**: what is due and how often, e.g. "Engine oil, every 10,000 km or 12 months". `serviceLog` holds **what was done**. Logging a service against a schedule item moves that item's `lastDoneDate` / `lastDoneKm` forward.
- A service visit can cover several schedule items (`serviceIds`). `before` keeps each ticked item's last-done state from just before the visit, so editing or deleting the visit can put the items back (to the latest other visit that covers them, or else to `before`). Items moved on by something later are left alone.
- **Expense `details` per type:** road tax `{ months, lateFee }` (amount includes the late fee); insurance `{ insurer, policyNo, ncd, excess, cover: "comprehensive" | "tpft" | "tp" }` (`date` = date paid, `coversFrom/To` = the policy period); inspection `{ centre, result: "pass" | "fail" }`; COE renewal `{ termYears, pqp, lateFee, previous: { coeStartDate, coeExpiryDate, coeTermYears, coeRenewals, coeQpPaid } }` (amount = PQP + late fee; `coversFrom/To` = the new COE); other `{ category }` with the description in `note`.
- **Sync stamps (v4.0):** every record may carry `updatedAt`, the millisecond time of its last change (missing = never stamped, as in older data and backups), and `settings.updatedAt` covers the synced settings (`currency`, `efficiencyUnit`, `warnDays`, `warnKm`). `activeVehicleId` and the theme stay per device.
- `load()` passes saved data through `normalize()`. It fills in missing fields, drops records without the required numbers, removes duplicate ids and upgrades older `version`s, so saved data keeps loading when the format changes.

## Calculations (pure functions, no DOM)

**Current odometer** is the highest reading from any fuel or service record (or the vehicle's `startOdometer`).

**Fuel efficiency (full-tank method).** The amount of fuel used over a stretch is only known between two **full** fills:
- For each full fill, the distance is its odometer minus the previous full fill's odometer, and the litres are everything bought after that previous full fill, up to and including this one (so partial top-ups in between are counted).
- L/100 km = litres ÷ distance × 100, and km/L = distance ÷ litres.
- If a fill is marked **missed previous** (you forgot to log one), the stretch ending there is skipped. Its distance and litres are unknown. Ticked on a partial fill, it breaks the stretch that ends at the next full fill.
- The first fill is the baseline and has no efficiency figure.
- Odometer readings that go backwards, or are equal to the previous one, are rejected when you enter them.

**Cost per km:**
- **Fuel cost per km** = fuel cost ÷ km over the same full-to-full stretches.
- **Running cost per km** (overall and per year) = all costs (fuel, service, insurance, road tax, other) ÷ km driven in that period.

**Trend.** Efficiency per stretch, plus a rolling average over the last 5 stretches to smooth out noise. The summary shows the latest figure against the long-run average ("4% better than usual").

**Service due:**
- By km: `lastDoneKm + intervalKm`. By date: `lastDoneDate + intervalMonths`. Whichever comes first wins.
- **Estimated date for km-based items:** the remaining km ÷ average km per day, taken from the fuel and service odometer readings of the last 90 days (all readings when there are fewer than 3 in that window; no estimate with fewer than 2). That way "due in 1,200 km" can also say "about 3 weeks".
- **Status:** **OK**, **Due soon** (within `warnDays`, default 30, or `warnKm`, default 1,000), or **Overdue**.

**Yearly summary.** For each calendar year: totals for fuel, servicing (cost in `serviceLog`), insurance, road tax, COE (renewal payments), inspection fees, season parking and other, plus the grand total, km driven, litres, average efficiency and running cost per km. Payments count in the year they were **paid**, which is simple and matches what you actually spent. Their `coversFrom` / `coversTo` are used for renewal reminders. **COE depreciation** (see Ownership) is shown as a separate line beside the total rather than added in, because no cash is spent.

**Renewal reminders.** COE expiry, road tax expiry, insurance expiry and the LTA inspection due date all appear next to the service warnings. Each one's lead time is set in the Ownership section.

## Features

1. **Overview (the "cover").** A large headline figure for the latest efficiency, cost per km this year and spend this year, with a COE countdown strip ("COE: 4 yrs 2 mths left"). A **"Coming up" panel** lists services, COE, road tax, insurance, inspection and season parking dates that are due soon or overdue (amber / red), each linking to its entry. It shows the six most urgent and a "Show all N" link for the rest (it stays open across redraws). Below that, a small efficiency trend chart and the last 3 fill-ups. The efficiency delta ("4% better than usual") is worked out in the unit on show.
2. **Fuel log.** A form with date (defaults to today), odometer, litres, total cost, full tank (on by default), missed previous, and optional station and note. The price per litre is worked out and shown as you type. The table lists entries newest first, showing efficiency and cost per km for each full-to-full stretch. You can edit and delete entries, and deleting can be undone.
3. **Fuel trends.** An SVG line chart of efficiency over time with the rolling average, plus a second chart of price per litre. Range buttons: 6 months, 1 year (default), all. The rolling average is worked out over the whole history and then cut to the range. Needs at least two full fills; until then it shows an empty state. Hovering or focusing a point shows its date and value.
4. **Service schedule and log.**
   - The schedule is a list of items, each with an interval in km and/or months, its last-done date and km, and its next-due status chip. A new vehicle starts with the **default maintenance schedule** (see that section). Each item shows a small source tag: "Default" for the general guideline or "Manual" once you have entered your owner's manual figure. You can switch items off and add your own.
   - "Log service" records the date, odometer, cost, garage and which schedule items were done, all in one visit, and moves those items forward. A visit needs at least one ticked item or a cost (a repair off the schedule).
   - The service history lists every logged service, newest first, with edit and delete (both undoable; see the data model for how items are moved back).
   - The schedule is sorted by urgency (overdue, due soon, OK, then by due date). Each row shows the interval in use (and whether it is the normal or severe guideline, your manual figure or your own item), last done, next due by km and date, an estimated date for km-based items, the "not logged yet, confirm" prompt and any expected-life hint. Switched-off items sit in a collapsed "Switched off" group. Defaults can't be deleted, only switched off; custom items can. Editing a manual item offers "go back to the general guideline". "Log done" on a row opens the log form with that item ticked.
   - A "Next garage visit" box shows the first two grouped visits (`groupVisits`); everything already past due is merged into one "as soon as you can" visit.
   - An odometer reading for a visit must fit between the readings before and after it, and not be below the logbook's starting reading.
5. **Ownership (car info, COE, road tax, insurance, season parking, other costs).** See "Ownership: COE, road tax, insurance and car info" below. It has a car-info card, a COE panel, a road tax panel, an insurance panel, an inspection panel, a season parking panel, and a list of other costs (ERP top-ups, car wash, accessories) entered with type, date and amount.
6. **Yearly summary.** A year picker (this year plus every year with records, defaulting to this year). A stacked bar chart of spending per month, split into fuel, service, insurance, road tax, COE, inspection, season parking and other. A table of category totals and the share of each. Key figures: km driven, litres, average efficiency and running cost per km (without COE renewals, and with them). Shows the change against the previous year where there is one: the total's change as a percentage, but as an amount ("+S$3,293 on 2025") when the previous year is the part year the logbook started in (its first spending is after January) or the change is beyond ±200%, so a tiny first year doesn't give "+47,780%"; per category, the previous year's amount in its own column. COE depreciation is a separate non-cash note under the table. A year with no records shows an empty state.
7. **Vehicles and settings.** Add, edit or remove a vehicle (removing asks first, takes its records with it, and can be undone). Editing the engine or timing drive adds default schedule items that now apply and drops untouched defaults that no longer do; changing "short trips / heavy traffic" switches default items between the normal and severe intervals (manual and custom items are kept); changing the start odometer or purchase date moves items not yet logged with it. Choose the currency symbol, efficiency unit and warning thresholds. **Backup:** export downloads `vehicle-logbook-YYYY-MM-DD.json`. Import checks the file, asks before replacing your data, and can be undone. A CSV export of the fuel log (active vehicle, with both L/100 km and km/L per stretch) is on the Fuel tab and in the Garage.
8. **Two-tab sync.** The `storage` event reloads the data and redraws, so two open tabs don't overwrite each other.
9. **Input checks.** Numbers must be positive. An odometer reading has to fit between the readings before and after it in date order. Fill-up and purchase dates can't be in the future, and a vehicle's starting odometer can't be above its lowest logged reading. Clear inline messages explain what is wrong, and nothing is saved until the form is valid.
10. **First run.** Until a vehicle exists, every tab shows a short "Every logbook starts with a car" page that links to the Garage. Adding the first car opens the Overview.

## Default maintenance schedule

These are the general guidelines that service predictions start from. They come from published guidance (see Sources), converted from miles and rounded to whole numbers of km. Each one is a **starting point**, not advice for a specific car: the owner's manual always wins, and the Service tab says so in its intro. Where sources disagreed, I picked a middle-of-the-range value and noted the spread.

**How the defaults are used:**
- When a vehicle is added, the app creates one schedule item per row below that applies to its `engine` (and `timingDrive` for the timing belt). Each item is marked `source: "default"`.
- **Last done unknown:** the item counts from the vehicle's `purchaseDate` / `startOdometer` and is flagged `lastDoneEstimated`. The row then shows "Not logged yet, confirm when this was last done", which keeps the first predictions from being overconfident.
- **Singapore and severe use:** city driving in Singapore is mostly short trips in stop-and-go traffic and heat, which matches the manufacturers' severe-use description. So when a vehicle is added, the app asks "Mostly short trips / heavy traffic?", pre-ticked. The user can untick it.
- **Severe use:** a vehicle with `usage: "severe"` (mostly short trips, stop-and-go traffic, towing, dusty roads, or extreme heat or cold) uses the **Severe** column. Manufacturers (e.g. Hyundai, Kia) publish separate, shorter severe-use schedules. Where no source figure was found, the app halves the normal interval, as a rule of thumb.
- **Your own figures win:** editing an interval changes `source` to `"manual"`, and later updates to the defaults never overwrite it.
- **Replace vs inspect:** "Inspect" items stand for a check, not a part swap. Logging them moves the item forward just the same. Parts that are replaced by condition (brake pads, shocks, tyres) get an inspect item plus an "expected life" hint that is shown in the row but not used for warnings.

| Item | Kind | Normal: km / months | Severe: km / months | Applies to | Notes and spread in sources |
|---|---|---|---|---|---|
| Engine oil and filter | replace | 10,000 / 12 | 5,000 / 6 | petrol, diesel, hybrid | Synthetic oil is 5,000–10,000 mi (8,000–16,000 km). Conventional oil is 3,000–5,000 mi (5,000–8,000 km). One Kia manual says 7,500 km / 6 months. |
| Tyre rotation | inspect | 10,000 / 6 | 8,000 / 6 | all | Sources range from 5,000 to 10,000 mi (8,000–16,000 km). All-wheel-drive cars need it more often. Check tread depth at the same time. |
| Tyre replacement (age) | replace | — / 72 | — / 72 | all | Discount Tire says replace at 6 years. Michelin says have them inspected from 5 years and replace by 10. **Tread** is usually the real limit: the legal minimum is 1.6 mm, and 3 mm is advisable for wet roads. |
| Wheel alignment check | inspect | 20,000 / 12 | 20,000 / 12 | all | No fixed standard interval; sources say to check it "as needed". This default is the app's own. Also check after new tyres, a pothole hit, or uneven tyre wear. |
| Brake fluid | replace | 50,000 / 24 | 50,000 / 24 | all | Most say every 2–3 years or 30,000 mi (≈ 50,000 km). Honda says 3 years, Mercedes 2 years / 20,000 mi, and some Chevrolets up to 10 years. |
| Brake pads and discs | inspect | 20,000 / 12 | 10,000 / 6 | all | Pads typically last 30,000–70,000 mi (50,000–110,000 km) and discs 40,000–70,000 mi. Stop-and-go driving and towing wear them faster. **Expected life:** pads about 60,000 km. |
| Engine air filter | replace | 30,000 / 24 | 15,000 / 12 | petrol, diesel, hybrid | Sources range from 15,000 to 40,000 mi (24,000–64,000 km). Dusty or polluted areas need it sooner. |
| Cabin air filter | replace | 20,000 / 12 | 10,000 / 12 | all | 15,000–30,000 mi (24,000–48,000 km), or once a year (AAA). Tesla says every 2–3 years. |
| Coolant | replace | 100,000 / 60 | 100,000 / 60 | all | The spread is wide: a general flush around 60,000 mi (≈ 100,000 km), while a Kia manual says first at 210,000 km / 10 years, then every 30,000 km / 2 years. |
| Spark plugs | replace | 100,000 / — | 60,000 / — | petrol, hybrid | Mazda says 120,000 km, a Kia manual 165,000 km. 100,000 km is a cautious default that also covers older plug types. |
| Transmission fluid | replace | 60,000 / 48 | 40,000 / 36 | petrol, diesel, hybrid | 30,000–60,000 mi (48,000–96,000 km) in parts-store schedules, and up to 100,000 mi elsewhere. Mazda suggests checking it every 2 years. The manual matters most here. |
| Timing belt | replace | 100,000 / 84 | 100,000 / 84 | belt-driven engines only | Sources range from 60,000 to 100,000 mi (96,000–160,000 km). Replace belts older than 7–10 years whatever the km. Chain engines skip this item. If `timingDrive` is unknown, the item is added but switched off, with a prompt to check. |
| Suspension (shocks / struts) | inspect | 20,000 / 12 | 20,000 / 12 | all | KYB says inspect every year or 20,000 km. Replacement is by condition: typically 50,000–100,000 mi (80,000–160,000 km). Bouncing, leaks or uneven tyre wear mean it's time. **Expected life:** about 100,000 km. |
| 12 V battery | inspect | — / 12 | — / 12 | all | Usually lasts 3–5 years. Hot climates shorten it, so testing should start from year 2. Singapore counts as hot, so the default is **test yearly from year 2, expected life 36 months**. |
| Wiper blades | replace | — / 12 | — / 6 | all | Every 6–12 months, or sooner if they streak or chatter. No manufacturer interval. |
| LTA periodic inspection | inspect | by car age | by car age | all | A legal requirement, handled by its own rule rather than a fixed interval (see Ownership). |

**Predicting the due date ("predictive maintenance"):**
- For each item, the due km is `lastDoneKm + intervalKm`, and the due date is `lastDoneDate + intervalMonths`. Whichever comes first wins, as in Calculations.
- **Km-based due dates are estimated** from your driving rate: the average km per day over the last 90 days of fuel and service records, falling back to all records when there are fewer than 3. With fewer than 2 records, no estimate is shown.
- The Overview "Coming up" panel lists the next items in due order, and **groups items due within `warnKm` or `warnDays` of each other** (the warning settings, default 1,000 km / 30 days) into one suggested garage visit ("Next visit around 14 Feb: oil and filter, cabin filter, tyre rotation"). This saves extra trips. As on the Service tab, everything already past due is one "as soon as you can" visit.
- **Expected-life hints** (pads, shocks, battery, tyres) appear as a soft "approaching typical life" note once 80% of that life is used. They never turn red, because the only real test is an inspection.

**Sources** (checked December 2026):
- Engine oil, spark plugs, coolant, severe use: [O'Reilly schedule](https://www.oreillyauto.com/automotive-maintenance-schedule), [Kia owner's manual: scheduled maintenance](https://ownersmanual.kia.com/full_webhelp/YBC/2023/en_RG/topics/chapter7_4_6.html), [Mazda3 owner's manual](https://owners-manual.mazda.com/gen/en/mazda3/mazda3_8gd7ee17h/contents/07020106.html), [Hyundai severe usage](https://ownersmanual.hyundai.com/full_webhelp/LX2/2025/en_GN/idf828f760b7b.html), [CarGurus](https://cargurus.com/Cars/articles/the-car-maintenance-schedule-you-should-follow)
- Brake fluid: [Cars.com](https://www.cars.com/articles/how-often-do-i-need-to-change-my-brake-fluid-1420680336417/), [Haynes](https://us.haynes.com/blogs/tips-tutorials/how-change-your-brake-fluid), [Motor1 (Honda)](https://www.motor1.com/news/780499/honda-brake-fluid-change/), [Audi](https://www.audiusa.com/us/web/en/service/parts/fluids/layer/brake-fluid.html)
- Tyres: [Michelin: rotation](https://www.michelinman.com/auto/tips-and-advice/advice-auto/tire-maintenance/tire-rotation-how-to-rotate-tires), [Michelin: when to replace](https://www.michelin.ca/en/auto/learn/tire-buying-guide/when-to-replace-tires), [Discount Tire](https://www.discounttire.com/learn/when-to-replace-tires), [Tire Rack](https://www.tirerack.com/upgrade-garage/when-should-tires-be-replaced)
- Suspension: [KYB](https://kyb.com/resources/shock-strut-basics/reasons-to-replace-shocks/), [Cars.com](https://www.cars.com/articles/how-often-should-i-replace-my-struts-or-shock-absorbers-1420683869648), [YourMechanic](https://www.yourmechanic.com/article/how-often-does-the-suspension-system-require-routine-maintenance)
- Filters, transmission, alignment: [Tesla service intervals](https://www.tesla.com/en_CA/support/vehicle-maintenance), [AAA checklist](https://www.aaa.com/autorepair/articles/time-stamped-car-maintenance-checklist), [The Drive](https://www.thedrive.com/cars-101/36019/car-maintenance-schedule), [Yelp](https://www.yelp.com/article/car-maintenance-checklist-how-to-keep-your-car-in-top-condition)
- Battery, timing belt: [AAA: timing belts](https://cluballiance.aaa.com/the-extra-mile/advice/car/when-should-timing-belts-be-replaced), [carwow](https://www.carwow.co.uk/editorial/owning-a-car/maintenance-repair-and-care/how-often-should-you-replace-your-timing-belt), [AAA Exchange](https://exchange.aaa.com/adulting-with-aaa/car-care/the-what-when-and-why-of-car-maintenance/)
- Brake pads, discs, wipers: [Peddle](https://peddle.com/blog/maintenance-and-repair/maintenance-intervals-for-all-the-little-things-fluid-wipers-tires-brakes-etc), [TRW](https://www.trwaftermarket.com/globalassets/na/articles/when-to-do-what.pdf), [KBB](https://www.kbb.com/car-advice/car-maintenance-service-intervals/)

In the app, the defaults live in one constant, `DEFAULT_SCHEDULE`, with one object per row (`templateId`, name, kind, normal and severe intervals, `appliesTo`, `expectedLifeKm` / `expectedLifeMonths`, short note). Updating a figure is then a one-line change. The Service tab has an "About these intervals" note giving this summary and the reminder to follow the owner's manual.

## Ownership: COE, road tax, insurance and car info

A tab, **"05 Ownership"**, for the paperwork side of owning a car in Singapore. The rules below come from LTA's OneMotoring pages (see Sources). They change from time to time, so every rule figure lives in one constant, `SG_RULES`, and the tab footer says "Rules as of <date>, check OneMotoring".

**Getting the data in:** OneMotoring has no public API, and its vehicle details sit behind Singpass. So the app **does not connect to OneMotoring or scrape it**. Instead, the car-info form uses the same field names and order as OneMotoring's vehicle details, so you can copy them across in a couple of minutes. Each field has a hint saying where to find it ("OneMotoring → Vehicle details").

### Car info card

Shown like a magazine "spec sheet" box:
- **Identity:** vehicle no., make, model, manufacture year, colour, engine capacity (cc) or power (kW for EVs), fuel type.
- **Registration:** original registration date, registration date, **car age** (computed from the original registration date, e.g. "6 yrs 3 mths").
- **Upfront costs:** OMV, ARF paid, purchase price (optional), PARF eligibility (yes / no).
- **COE:** category (A–E), QP paid, start date, expiry date, term (10 or 5 years), number of renewals.
- **Status chips** above the card: COE expiry, road tax expiry, insurance expiry and inspection due, each coloured OK / Due soon / Overdue (insurance shows "Gap" when cover has a gap). Each jumps to its panel.
- The PARF rebate schedule can be set by hand or left on "work it out from the COE start date" (`parfTierAuto`). Purchase price can also be edited here (it is stored on the vehicle).

### COE

- **Countdown:** months and days left until `coeExpiryDate`, with a progress bar of the COE term used.
- **Reminders:** 12, 6 and 3 months before expiry. This gives time to decide between renewing and deregistering.
- **Renewal options**, based on a **PQP** you type in (the Prevailing Quota Premium, the moving average of COE prices over the last 3 months; it's published on OneMotoring after each month's 2nd bidding exercise):
  - **10-year renewal:** the full PQP.
  - **5-year renewal:** 50% of the PQP, rounded up to the nearest dollar.
  - **For categories A, B and D, a 5-year renewal can happen only once**, after which the car must be deregistered. The app shows this warning when `coeTermYears` is 5 and `coeRenewals ≥ 1`. Category C can keep renewing for 5 years at a time.
  - **Early renewal:** the new period starts on the 1st of the month after renewing, and any unused part of the old COE is lost. The app shows how many months would be lost, once renewal is on the cards: within the 12-month reminder window, or after a PQP has been entered.
  - **Late renewal:** allowed within 1 month after expiry, with a late fee of S$50–250 by engine size. After that the car must be disposed of. The app shows that fee when the date has passed.
- **Paper value ("if deregistered today"):**
  - **COE rebate** = QP (or PQP) paid × unused months ÷ COE term in months (120 for 10 years).
  - **PARF rebate:** only if PARF-eligible and the car is not more than 10 years old. It is a percentage of the ARF paid that depends on age at deregistration. The percentage band depends on when the COE was obtained (`parfTier`):
    - COE from the 2nd bidding exercise in Feb 2026 onwards: 30% (≤ 5 yrs), 25%, 20%, 15%, 10%, 5% (9–10 yrs), with a cap of **S$30,000**.
    - From the 2nd bidding exercise in Feb 2023 to the 1st in Feb 2026: 75%, 70%, 65%, 60%, 55%, 50% over the same age bands, with a cap of **S$60,000**.
    - Before Feb 2023: 75% down to 50%, with no cap.
  - **Paper value** = COE rebate + PARF rebate. After renewal, the PARF rebate is nil.
  - It is shown as a small chart of paper value falling over the COE term, with "today" marked (a `markers` option on `Charts.line`).
- **PQP** is typed into the COE panel and kept on the car info (`pqp`, `pqpDate`), so the renewal costs stay on show until a newer PQP is entered.
- **Recording a renewal** (date, 10 or 5 years, PQP paid pre-filled from the PQP, late fee if after expiry, new start pre-filled with the 1st of the next month, or the day after expiry for a late renewal, and new expiry) adds a `coe` expense and moves the car info on: new start, expiry and term, renewals + 1, and QP paid = the PQP paid (so the COE rebate uses it). Deleting that renewal puts the old COE dates back if it is still the current one. The button is disabled when the car must be deregistered or disposed of.
- **COE depreciation:** (purchase price − paper value at the end of the term) ÷ years. This shows in the yearly summary as "COE depreciation (non-cash)". It needs `purchasePrice`; without it, the line is hidden.

### Road tax

- **Payment record:** date paid, amount, period (**6 or 12 months**), from / to dates and any late fee. Saved as an expense with `type: "roadtax"` and `details: { months, lateFee }`.
- **Next expiry** = the latest `coversTo`. The first one can be typed in from OneMotoring's "Enquire road tax expiry date".
- **Reminder** 30 days before expiry (`warnDays`). Shows the **readiness checklist** LTA requires, done at least 1 working day before renewing (always shown in the panel):
  - ☐ **Insurance** covers the whole new road tax period (checked for the next 12 months, and for 6 months if 12 fails). A gap in the *current* road tax period also shows as a warning in the road tax and insurance panels. The app checks this against the insurance records and warns: "Your policy ends 3 Mar, before the road tax period ends."
  - ☐ **Inspection passed**, if one is due (see Inspection): due now, or falling due on or before the day the new road tax period starts (typical for cars over 10 years, whose inspection lines up with the road tax expiry).
  - ☐ No outstanding fines (a manual tick, kept only until the page is reloaded and never saved).
- **Payment form:** from defaults to the day after the last expiry, to follows from + period until edited, and the late fee is pre-filled from the late-fee table when the payment date is after the last expiry.
- **Expected amount:** the last 12-month amount paid, adjusted by the **age surcharge** for cars over 10 years (10% at more than 10 years, 20% at 11, 30% at 12, 40% at 13, 50% at 14 and over). For a 6-month period it's half. Shown as an estimate, e.g. "≈ S$1,068 (incl. 20% age surcharge)".
- **Late renewal fees** (if the expiry date has passed): S$10–50 within 1 month, S$60–100 within 1–2.5 months, S$80–120 beyond 2.5 months, and S$230–270 beyond 3 months, by engine size. Also a reminder that using a car with expired road tax can bring a fine of up to S$2,000.

### Insurance

- **Policy record:** insurer, policy no., start and end dates, premium paid, **NCD %**, excess, and cover type (comprehensive / third party fire & theft / third party). Saved as an expense with `type: "insurance"`, `details: { insurer, policyNo, ncd, excess, cover }`.
- **Reminder** 30 days before the end date. Shows the premium history (a table row per policy) with premium and NCD sparklines once there are two policies, so a renewal quote can be compared at a glance. A new policy is pre-filled from the last one (insurer, cover, NCD, excess, starting the day after it ended).
- **Gap check:** a warning if the policies leave a gap or don't cover the current road tax period.

### Inspection (LTA periodic inspection)

- **Rule by car age** (from the original registration date): under 3 years, none; 3 to 10 years, **every 2 years**; over 10 years, **every year**.
- **Next due date** is worked out from the original registration date and the last logged inspection. It can be overwritten with the date on LTA's notice, because LTA's own date always wins.
- **Reminder** 3 months before it's due, when LTA sends its notice. The app also warns that an inspection done more than 3 months before the due date doesn't count for road tax renewal.
- **Logging an inspection** (date, centre, fee, pass / fail) saves it as an expense with `type: "inspection"` and moves the due date forward (a fail does not).

### Season parking

- **A pass per car park:** each paid period is an expense with `type: "parking"`, `coversFrom` / `coversTo` and `details: { carpark, operator: "HDB" | "URA" | "Condo" | "Office" | "Private" | "Other", months: 1 | 3 | 6 | 12, giro, ended }`. Periods are grouped into passes by car park name, ignoring case (`Model.parkingPasses`), so a home and an office pass are tracked side by side.
- **Each pass shows** the car park, operator, how often it's paid, the cost per month, and "Paid until <date>" with a status chip. The panel heads with the total per month across all live passes.
- **Reminder:** "Due soon" 14 days before the period ends (`SG_RULES.reminders.parkingDays`), shown in the Overview "Coming up" panel and the Ownership status row. A pass **paid by GIRO** renews by itself, so it only shows up once it has lapsed (the reader logs each deduction).
- **Renew** opens the form pre-filled with the same car park, operator, period, amount and GIRO setting, starting the day after the last period ended. **Stop tracking** marks the latest period `ended` (undoable), which switches the pass "off" so it stops reminding; **Resume** undoes that.
- Payments table, newest first, with edit and delete (undoable). It shows the latest 12 payments and a "Show all N payments" link (a deep link to an older payment shows them all). Season parking is its own **Season parking** category in Year in Review.
- Costs saved before this panel existed under Other costs → "Parking season" keep that label and stay in Other.

### Other costs

- Type (ERP top-up, one-off parking, car wash, accessories, repairs, tyres, fines, other), date, amount and a description, listed by year with a yearly subtotal. Saved as `type: "other"`, `details: { category }`.
- The tab ends with "Rules as of <date>, check OneMotoring" and links to the LTA pages in Sources (opening in a new tab).
- Overview "Coming up" links for ownership items go to `#ownership/<kind>/<id>` (COE and inspection both carry the vehicle id); the panel, and the record's row where there is one, is highlighted and scrolled into view. Service links go to `#service/<serviceId>`. Keyboard focus moves to the highlighted entry (or to the tab's panel when a link switches tabs without one), so it never stays on a control in a hidden tab.

**Sources (LTA OneMotoring, read Dec 2026):** [Inspection](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/inspection.html), [COE renewal](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/coe-renewal.html), [Road tax](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/road-tax.html), [PARF and COE rebates](https://onemotoring.lta.gov.sg/content/onemotoring/home/buying/rebates/parf-coe-rebate.html), [LTA: revised PARF schedule (Feb 2026)](https://www.lta.gov.sg/content/ltagov/en/newsroom/2026/2/news-releases/revision-parf-rebate-schedule-cap.html).

## Look: magazine style

- **Layout:** a full-height **side tab rail on the right**, like the index tabs on a book's fore-edge. Each tab is a section of the "magazine": **01 Overview, 02 Fuel, 03 Trends, 04 Service, 05 Ownership** (car info, COE, road tax, insurance, inspection, season parking, other costs), **06 Year in Review, 07 Garage** (vehicles and settings). The open tab sits flush with the page, like a printed index tab. Each tab has a number and a short title ("02 Fuel"), set vertically or as a compact label.
- **Page flip:** changing tabs turns the page like a book, with the spine on the left. The turning sheet bends like paper: it is drawn as a row of narrow strips hinged edge to edge, so the free edge leads, the spine side follows, and a slight ripple runs across it. Each strip is shaded by its angle, the back of the page is a slightly darker paper, and the sheet throws a soft shadow on the page beneath. Going to a later tab, the old page lifts from the right and turns away over the spine, revealing the new one; going to an earlier tab, the new page swings in from the spine and settles flat over the old one. Only the part of the turn that is on screen is played (about 0.8 s), since past upright the sheet lies off the left edge. Only the part of the page on screen turns (the flip is clipped below the masthead). The sheet is made of inert, id-free copies of the pages, so the real page underneath is live straight away and focus and deep links are unaffected; the new page's own fade-in is skipped so nothing moves when the flip ends, and a new click during a flip finishes it at once. No flip on first load, in a background tab, or with `prefers-reduced-motion` (the plain fade is used instead).
- **Masthead** across the top of the content: the magazine-style title "THE LOGBOOK", an issue line ("Issue · December 2026 · Toyota Corolla"), and the vehicle picker.
- **Typography:** big serif headlines, small-caps section kickers ("FUEL ECONOMY"), a drop cap on each section's opening line, thin rules between columns, and big "pull-quote" numbers for the key stats (e.g. **6.4** L/100 km).
- **Grid:** content in 2 or 3 columns on wide screens, so cards and tables read like magazine columns. Tables are set in tabular figures.
- **Palette:** an off-white paper background (`#F6F2EA`), near-black ink (`#1C1A17`), one strong accent (deep red `#B3261E`) for headlines and overdue items, amber for "due soon", and muted grey for secondary text. Chart categories use 5 distinct, colour-blind-safe colours. There is a dark theme ("night edition") with the same structure. All colours are CSS variables on `:root`, swapped under `[data-theme="dark"]`.
- **Narrow screens (≤ 720px):** the side rail becomes a horizontal, scrollable tab strip under the masthead, and columns stack.
- **Columns follow the page column's own width** (a CSS container query on `.main`), not the window's, because the tab rail takes its share: below about 60rem of page width, side-by-side cards stack and 3- and 4-up grids go to 2-up. Tables also respond to their own width: below 32rem cells tighten and Edit / Delete stack. Date ranges break only after the dash. Wide logs (the fuel log, service visits) scroll sideways inside their own box on narrow screens; the page itself never does.
- **Accessibility:** the tabs are an ARIA `tablist` set vertically (`aria-orientation="vertical"`), with arrow-key navigation. Charts have a text summary and a "show as table" toggle. Animations respect `prefers-reduced-motion`.

## Architecture (inside `index.html`)

```
<head>   theme script (applies the saved theme before paint), <style> (tokens → layout → components → views)
<body>   masthead · side tab rail · one <section role="tabpanel"> per tab · toast · dialogs
<script id="model">  global `Model`: pure calculations, no DOM, no localStorage, "today" passed in as an argument.
                     normalize(), efficiencyStretches(), fuelSummary(), kmPerDay(), serviceStatus(), groupVisits(),
                     carAge(), coeStatus(), coeRenewalCost(), coeRenewalNotes(), coeRebate(), parfRebate(), paperValue(),
                     roadTaxEstimate(), inspectionDue(), insuranceGaps(), renewals(), yearSummary() …
                     constants: DEFAULT_SCHEDULE, SG_RULES (PARF tiers, surcharges, late fees, inspection ages).
                     API reference in the comment at its top; tests.html runs this script on its own.
<script id="app">    the shell, which knows nothing about the data format: h() and formatters, App (tabs, hash router,
                     theme, toast with Undo, confirm and form dialogs), Charts.line() / stackedBars() /
                     sparkline() / progress() / toggleTable() (data in, SVG out, with a "show as table" toggle),
                     Dropbox (OAuth with PKCE, download / upload / metadata of one file) and Pwa (service worker,
                     "new version" note, install button, iPhone hint).
<script id="views">  Store (load / save / update / replace, storage-event sync; API in the comment at its top), Sync
                     (merges with the Dropbox copy; see v4.0 below), the masthead sync indicator, and
                     one view per tab: Overview, Fuel, Trends, Service, Ownership, Year in Review, Garage, plus
                     their forms and actions.
```

- **One-way flow:** an action changes the data only through `Store.update(fn)` (or `Store.replace` for a backup import), which normalizes, stamps the change for sync (`Model.stamp`), saves and redraws the open tab. The rendering code never changes data. Sync puts merged data in with `Store.applyRemote`, which waits to redraw while a dialog is open or focus is in a form.
- Calculated figures are **never stored**. They are recomputed from the raw records on every render, so editing an old fill-up fixes every figure after it.
- Only the visible tab is rendered. The others render when opened.

## Build order

1. Shell: masthead, side tabs, hash routing, theme tokens, the empty sections.
2. Store and data model with `normalize()`, plus the vehicle setup in Garage (a car is needed before anything else).
3. Fuel log form and table, then efficiency and cost-per-km calculations.
4. Trends charts.
5. Service schedule, service log and due status, plus the Overview "Coming up" panel.
6. Ownership: car info card, COE panel (countdown, renewal cost, paper value), road tax with its checklist, insurance, inspection, season parking, other costs, and all their reminders.
7. Yearly summary with the stacked chart.
8. Backup export/import, two-tab sync, dark theme, narrow-screen layout and accessibility polish.

## Testing (manual, in the browser)

- Efficiency: enter full / partial / full fills and check the litres are added up correctly. A "missed previous" fill skips its stretch. A backwards odometer reading is rejected.
- Defaults: a petrol car with a timing belt gets all the default items. An EV gets no oil, air filter, spark plugs, transmission fluid or timing belt. "Severe" switches to the shorter intervals. An edited interval stays when the defaults change.
- Service: an item past its km or its date shows Overdue. Within the thresholds it shows Due soon. Logging it moves it to OK.
- Ownership: work through one car by hand and compare with the app: COE rebate, PARF rebate in each `parfTier` (including the cap), and 5- and 10-year renewal costs. Road tax with the surcharge at 10, 11 and 14+ years. Inspection due for a 2-year-old, 5-year-old and 11-year-old car. Insurance ending before the road tax period shows the warning. A category A car on a 5-year COE that has already been renewed shows the "must deregister" note.
- The yearly totals match the sum of the records. A year with no data shows an empty state.
- Data survives a reload. A backup can be exported, imported and undone. Changes show up in a second tab.
- Sync (with a test Dropbox app, or the in-page fake used during the v4.0 build): a change uploads by itself; another device's add, edit and delete arrive; an upload racing another device's retries and keeps both; offline shows "Offline, will sync" and catches up; a rejected connection shows "Sync problem" with Connect again; disconnect deletes nothing; reconnecting merges both sides and "Undo merge" restores this device; an import while connected replaces the logbook everywhere.
- Install and offline: needs a real browser over https (or localhost). The Claude desktop app's built-in browser pane refuses service workers, so check it in Chrome: install, go offline, reload.
- **Model tests:** serve the folder (`python -m http.server 8770`) and open `http://localhost:8770/tests.html`. It reads the Model from `index.html` (so it can't run from `file://`; it says so) and must show 0 failed (page title `PASS`). Add a test there for every Model change.
- Both themes look right, and so does a narrow window.

## Version 4 plan (agreed Dec 2026; v4.0 and v4.1 built, v4.2 not built yet)

v4 makes the logbook safe and available on every device you use, then quicker to fill in, then fills the gaps. It ships in three stages, each usable on its own and tagged (`v4.0`, `v4.1`, `v4.2`).

### Who it's for and where it runs

- **You, plus a few people you hand it to**, each keeping their own data. Nobody, including you, can see anyone else's logbook.
- **Phone for capture, desktop for reading.** Your phone is Android; friends may use iPhones, so iPhone is supported too (the stricter case).
- **Hosting:** Vercel at `https://hwvehapp.vercel.app/`, deployed automatically from `main` on GitHub. The site holds only code, never data. Only this production address can connect to Dropbox (Vercel preview addresses can't).
- **The "one file" rule bends a little:** still one `index.html`, plus a web app manifest and a service worker (the two small files that make it installable and offline). No server of our own, no account with the app.
- **Offline-first, sign-in optional.** The copy on each device is the main copy and the app works fully with no signal. Someone who never connects Dropbox keeps today's on-device app with manual backups.

### Problems v4 solves, in order

1. **(b) Losing the data, or not having it on the other device.** Today the app lives in one browser's storage, isn't hosted for the phone, can't be installed, and the only safety net is a manual backup. → v4.0
2. **(a) Logging is too slow, or gets forgotten.** → v4.1
3. **(d) Missing features:** photos of receipts and documents, accidents and claims, closing a car's books. → v4.2

### v4.0: data safe and on every device

- **Installable and offline:** a web app manifest and a service worker. iPhone users get an "Add to Home Screen" prompt (Safari can clear a website's data after about 7 days unused unless it's on the home screen).
- **Updates:** a newly pushed version downloads in the background; a note says "A new version is ready" with a Reload button. It never reloads by itself, so it can't interrupt a form.
- **Sync through each person's own Dropbox:**
  - "Connect Dropbox" once per device (OAuth with PKCE, no secret; the app key in the page is public by design). After that, sync runs by itself when the app opens and after each change.
  - Access is limited to the app's own folder in that person's Dropbox. The Dropbox app is registered by you in the Dropbox developer console and stays in development status (up to 500 people; no review needed below 50).
  - Why Dropbox: free, nothing to run, nothing that pauses, photos fit, and each person's data stays in their own account. Rejected: Supabase (free projects pause after 7 idle days, and you would hold everyone's data), Firebase (free plan no longer stores files), Google Drive app folder (re-consent every 7 days unless the app is published), and a synced-folder file with no API (manual on iPhone, awkward for photos).
- **What syncs:** vehicles, all records and settings (currency, efficiency unit, warning thresholds). **Per device:** the theme and which car is selected.
- **Merging:**
  - Record by record, never the whole file over the other. Each record carries when it was last changed; the newer change wins.
  - Deletions are remembered, so a deleted record doesn't come back. If one device edits a record another deleted, the later action wins.
  - **First connect** merges what's on the device with what's in Dropbox (neither side is wiped). The app saves a local snapshot first and offers a one-tap undo. Dropbox's own version history is a further safety net.
- **Status:** a quiet indicator in the masthead ("Synced 2 min ago", "Offline, will sync", "Sync problem" in red; tapping it opens the Garage). The Garage gets a Sync panel: Connect, Disconnect, Sync now, last sync time.
- **Disconnect never deletes:** the data stays on the device and the file stays in Dropbox.
- **Backups:** export and import stay. Importing while connected replaces the logbook on every connected device, and the confirmation says so; Undo stays available straight after.
- **Sharing a car** (for example a couple driving the same car): both connect the same Dropbox account. True sharing between separate accounts is out of scope.
- **Data compatibility:** `Model.normalize` gains the sync fields (last-changed time, deletion markers) and fills them for older data and backups, with `normalize` tests for the old shape. The merge is a pure Model function with its own tests.

**v4.0 as built:**
- **Model:** `stamp(before, after, now, {all})`, `merge(local, remote)`, `sameSyncData(a, b)` and `syncPayload(data)` (see the API comment). A stamp is always later than the record's previous stamp and any tombstone, so an undo of a delete wins even with a slow clock. Ties (same stamp) pick the same record on every device. Tombstones older than 400 days are dropped, so a device left offline longer than that could bring a long-deleted record back.
- **Store:** every `update` is stamped; Undo is stamped as a new change; `replace` (backup import) stamps every record, so the import wins everywhere.
- **Sync:** one file, `/logbook.json` in the app folder (Dropbox shows it as `Apps/The Logbook/logbook.json`), holding `syncPayload` (the data without `activeVehicleId`). A sync first asks for the file's revision and stops there when it's unchanged and nothing changed here; otherwise it downloads, merges, puts the result in here, and uploads with "replace revision X" so a racing upload fails and the sync starts over (up to 5 tries). It runs on opening the app, 1.5 s after each change, on coming back online, on returning to the app after 30 s, every 5 minutes while visible, and from "Sync now". A damaged Dropbox file is never overwritten; the Garage says how to restore an earlier version.
- **Connecting:** "Connect Dropbox" goes to Dropbox and back (redirect). "Connect with a code" opens Dropbox in a new page and takes the code it shows; an iPhone home-screen app uses this route automatically, because a redirect would land in Safari instead. The first sync after connecting saves `vlog-presync`, merges, and (when both sides had data) offers "Undo merge", which restores this device and disconnects; the Dropbox copy keeps the merge.
- **Status:** the masthead indicator is hidden until connected, shows only its dot on narrow screens while all is well, and opens `#garage/sync`. The Garage's "Sync with Dropbox" card has Connect / Connect with a code, or Sync now (Connect again after a rejected connection) and Disconnect, plus "Install as an app" when the browser offers it.
- **Offline and updates:** `sw.js` serves the page network-first (the saved copy after 4 s or when offline) and the icons and manifest from its cache; it touches nothing else. The page compares the server's copy of itself with the one it started from (on returning to the app and every 30 minutes) and shows "A new version of The Logbook is ready" with Reload / Later.
- **Setting up Dropbox (once, by you):** in the Dropbox App Console create an app with **Scoped access** and **App folder** access named "The Logbook"; under Permissions tick `files.content.read` and `files.content.write` (`files.metadata.read` and `account_info.read` are on by default); under OAuth 2 add the redirect URI `https://hwvehapp.vercel.app/` (and `http://localhost:8770/` for testing); leave it in development status. Put its App key in `DROPBOX_APP_KEY` in `index.html`. Until then the Garage says sync isn't switched on and nothing else changes.

### v4.1: quick logging on the phone

- **One tap to the form:** a "Log fill-up" app shortcut (long-press the icon; Android and desktop) opening `#fuel/log`, and a "Log a fill-up" button at the top of the Overview at phone widths (iPhone home-screen apps don't support shortcuts).
- **Four fields on a phone:** date, odometer, litres, total cost. Station, note, full tank and "missed previous" sit under "More". The form opens full screen on a phone, with the number keypad for numbers.
- **Pre-fills:** today's date, your usual station, the last price per litre (for the readout) and "full tank" ticked. **The odometer is never filled in:** it shows a hint ("about 93,250 km") from your usual driving, because a wrong saved reading spoils every efficiency figure after it.
- **Nudge:** when it's been more than 1.5 times your usual gap since the last fill-up, the Overview shows a dismissible "No fill-up logged since 12 Nov. Forgot one?" until you log one.
- Not included: receipt scanning (heavy, often a paid service) and push notifications (need a server; limited on iPhone).

**v4.1 as built:**
- **Model:** `usualStation` (most used of the last 10 named stations, ignoring case; ties go to the most recent), `lastPricePerLitre`, `usualFillGap` (median of the last 10 gaps between fill-ups, same-day gaps ignored; needs 2), `odometerEstimate` (latest reading plus `kmPerDay` times the days since, to the nearest 50 km and never below that reading) and `fillupNudge` (more than 1.5 times the usual gap since the last fill-up), each with tests.
- **Shortcut:** the manifest's "Log a fill-up" shortcut opens `#fuel/log`, which shows the Fuel tab with the form open and swaps the address to `#fuel`, so a reload or Back doesn't reopen it.
- **Form:** date, odometer, litres and total cost come first; full tank, missed previous, station and note sit under a "More" fold, closed at phone widths (its summary shows "Full tank · Esso Pasir Ris") and open on wider screens or when an edited fill-up has something unusual there. An error inside the fold opens it. At phone widths (720 px and below) the form fills the screen with Cancel / Save pinned to the bottom. A new fill-up focuses the odometer (number keypad). The readout shows last time's price per litre, an estimate of the cost (or litres) once one of them is typed, and the new price against last time's once both are.
- **Overview:** at phone widths a full-width "+ Log a fill-up" button sits above the standfirst. The nudge ("No fill-up logged since 11 Dec. Forgot one? You usually fill up every 11 days.") sits there too, at all widths, with Log a fill-up (wide screens only, as the big button does it on a phone) and Dismiss. Dismissing it is remembered on this device (`vlog-nudge-dismissed`) until the next fill-up is logged.

### v4.2: photos, claims and closing the books

- **Photos** on any fill-up, service, cost or claim, and a **Documents** area per car (log card, insurance certificate and so on).
  - Shrunk on the phone to about 1600 px on the longest side (JPEG, roughly 200–300 KB), stored on the device and in the app's Dropbox folder.
  - Other devices get a small thumbnail at once and download the full photo only when it's opened (saves storage and data; unopened photos can't be shown offline).
  - Exported backups leave photos out unless "Include photos" is ticked (with photos a backup can be hundreds of MB).
- **Accidents and claims log:** date, what happened, who was at fault, claim amount, insurer payout, insurer, claim reference, status (open / settled), linked to the policy it was made under.
  - The no-claim discount for the next renewal is entered by hand from the renewal notice; the app doesn't model how claims cut it (it varies by insurer and NCD protector).
  - Only money out of your own pocket counts as a cost, under a new **Accidents** category in Year in Review, split into **Excess paid** and **Repairs paid yourself**.
  - **Excess is always visible:** each claim shows "Excess paid: S$500 (policy excess S$500)" and flags a difference (for example a young or unnamed driver excess); the insurance panel shows "Excess paid this policy: S$500 across 1 claim" next to the premium.
  - Open claims show in "Coming up" until settled.
- **Closing a car's books** when it's sold, scrapped or exported: the date, how it ended, and the sale price or the PARF and COE rebate actually received.
  - A final page shows the total cost of owning it (purchase price, minus the sale price or rebate, plus every running cost), cost per year and per km, and the rebate the app predicted against what you got.
  - The car becomes read-only with no reminders, moves to a "Past cars" group in the vehicle picker, and stays in Year in Review. **Reopen** undoes it.
- **Rule age warning:** if `SG_RULES.asOf` is more than 12 months old, the Ownership tab says "These rules are from <month year> and may be out of date — check OneMotoring". Rules are still updated by hand.

### Out of scope for v4

Sharing one logbook between separate accounts, receipt scanning (OCR), push notifications, automatic rule updates, a backend or accounts of our own.

## Open questions

- **Road tax amount:** the plan estimates it from the last amount paid. LTA also publishes a formula based on engine cc (or kW for EVs), which could fill in the first estimate. I haven't verified that formula yet.
- **COE depreciation:** include it in the yearly summary (as a separate non-cash line, as planned), or leave it out entirely?
- **Default intervals:** they're middle-of-the-range general figures. If the car's make and model is known, its owner's manual figures could replace them from the start.
- **Insurance across years:** count it when paid (planned) or spread over the cover period?
- **Multiple vehicles:** planned in. Drop it if only one car will ever be tracked, which would make the UI a little simpler.
