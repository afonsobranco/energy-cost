# Energy Cost

What one use of an appliance costs on your Portuguese electricity tariff, which time period you are in right now, and the cheapest time to run the washing machine.

**Live:** https://afonsobranco.github.io/energy-cost/

A small, installable, offline-first web app (no dependencies, no account, no tracking). Part of [Tuna's Utility Tools](https://afonsobranco.github.io/).

## Features

- **My tariff**: simple, bi-horário (two periods) or tri-horário (three periods); daily or weekly cycle; €/kWh for each period with or without VAT; optional daily power charge (potência contratada). Until you enter your own prices the app uses clearly labelled example prices.
- **Right now**: the current period and price, when the next cheaper period starts (with a countdown), and a 24-hour timeline for today or tomorrow.
- **Appliances**: editable presets (oven, washing machine, tumble dryer, dishwasher, A/C or heat pump, oil heater, kettle, microwave, water heater, EV charging, PC or console) with typical values marked as estimates, plus your own. Each takes power × time or kWh per cycle. Shows the cost of one use in each period, the saving versus now and versus the dearest period, and a monthly figure from uses per week.
- **Best time to run**: the cheapest start in the next 24 hours for a run of any length. Runs that cross a period boundary pay each minute at its own price; ranges of start times with the same cost are shown, with a cost-by-start-time chart.
- **Compare tariffs**: your monthly kWh and vazio/ponta shares on simple vs two-period vs three-period offers.
- **Backup**: export/import the tariff and appliances as JSON.
- **Drive sync** (optional, Tuna Sync, the chip in the header): the appliances, tariff and comparison are kept in the app's hidden folder in your own Drive.

Numbers use pt-PT format (`0,1543 €/kWh`); inputs accept comma or dot decimals. Light and dark mode follow the system, with a toggle.

## Time periods (mainland Portugal, BTN)

All times are Europe/Lisbon. "Winter" and "summer" follow the legal clock change (last Sunday of March and of October, at 01:00 UTC), and the app handles the 23- and 25-hour days. Fora de vazio (two-period tariffs) is cheias plus ponta.

**Current periods**

| Cycle | Days | Winter | Summer |
|---|---|---|---|
| Daily | every day | Vazio 22:00–08:00 · Ponta 09:00–10:30, 18:00–20:30 · Cheias the rest | Vazio 22:00–08:00 · Ponta 10:30–13:00, 19:30–21:00 · Cheias the rest |
| Weekly | Mon–Fri | Vazio 00:00–07:00 · Ponta 09:30–12:00, 18:30–21:00 · Cheias the rest | Vazio 00:00–07:00 · Ponta 09:15–12:15 · Cheias the rest |
| Weekly | Saturday | Cheias 09:30–13:00, 18:30–22:00 · Vazio the rest | Cheias 09:00–14:00, 20:00–22:00 · Vazio the rest |
| Weekly | Sunday | Vazio all day | Vazio all day |

**New periods (Diretiva n.º 3/2026)**, applied to two- and three-period home meters between 1 July and 31 December 2027 (the network operator tells each customer the date; set it in *My tariff*):

| Cycle | Days | Hours |
|---|---|---|
| Daily | all year | Vazio 22:30–08:30 · Cheias 08:30–17:30, 21:30–22:30 · Ponta 17:30–21:30 |
| Weekly | Mon–Fri, winter | Cheias 00:00–00:30 · Vazio 00:30–07:30 · Cheias 07:30–17:00 · Ponta 17:00–22:00 · Cheias 22:00–24:00 |
| Weekly | Mon–Fri, summer | Cheias 00:00–00:30 · Vazio 00:30–07:30 · Cheias 07:30–19:30 · Ponta 19:30–22:30 · Cheias 22:30–24:00 |
| Weekly | Saturday | Vazio 00:00–17:00 · Cheias 17:00–24:00 |
| Weekly | Sunday | Vazio all day |

Notes:
- In ERSE's current-periods PDF the winter daily-cycle chart labels the morning ponta start as "8:30", but the slice itself starts at 09:00 (ponta then lasts 4 h in both seasons, as in summer); the app uses 09:00.
- The same PDF draws the weekly bi-horário Saturday with the summer hours for both seasons; the app follows the regulation's definition (fora de vazio = cheias + ponta), which gives the winter Saturday hours above.
- Holidays use the normal hours for that weekday (ERSE treats holidays as Sundays only for MAT/AT/MT).
- Free-market suppliers may bill the energy part on their own hours; check your contract. The Azores and Madeira have different hours and are not covered.

### Sources

- ERSE, *Períodos horários na energia elétrica em Portugal* (PDF): https://www.erse.pt/media/s0wh5zf0/periodoshorariosele.pdf
- ERSE, Diretiva n.º 3/2026, Diário da República, 2.ª série, n.º 160, 19 August 2026: https://diariodarepublica.pt/dr/detalhe/diretiva/3-2026-1159784501
- ERSE, *12 perguntas & 12 respostas* on the new periods (PDF): https://www.erse.pt/media/3eec14ln/cp137_fecho_ersexplica_pr_horarios.pdf

## Maths

- Energy per use: `W ÷ 1000 × hours`, or the kWh per cycle you enter.
- Cost of one use in a period: `kWh × price` (VAT added at your rate if prices exclude it).
- Monthly: `cost × uses per week × 52 ÷ 12`; power charge `€/day × 365 ÷ 12`.
- Best time: the energy is spread evenly over the run; every start minute in the next 24 h is priced minute by minute (prefix sums), so boundary-crossing runs are exact.

## Development

No build step. Serve the folder and open it:

```bash
PORT=8110 node ../afonsobranco.github.io/scripts/serve.mjs .
```

Tests for the period lookup (both cycles, both seasons, weekdays, Saturdays, Sundays and the DST change days), cost maths, best-time search, tariff comparison and the setup format:

```bash
node test/core.test.mjs
```

Files: `core.js` (pure logic), `app.js` (UI), `index.html` (markup and styles), `sw.js` (offline cache, scoped to `/energy-cost/`), `manifest.webmanifest`, `icons/`.

Storage: `localStorage` keys prefixed `energy-cost-` (`-setup`, `-compare`, `-ui`, `-theme`), because the origin is shared with other tools.
