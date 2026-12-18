# RC Racing Dashboard

A responsive, static racing leaderboard for Youth College (International). It uses the supplied Excel workbook as its data source and requires no server-side code.

## Features

- **Live Leaderboard:** rotates through visible races every 12 seconds, with previous/next and pause/resume controls.
- **All Races:** expandable race cards with ranked driver results.
- **Manage data:** password-gated editor for adding/deleting games, editing titles/descriptions/start times/result sources, toggling **Show**, and adding/editing/deleting result rows.
- **Excel workflow:** upload a compatible `.xlsx`, export the active dataset as `data.xlsx`, or restore the bundled workbook.
- **Browser persistence:** edits save automatically to `localStorage` in the current browser.
- **Static deployment:** hash-based navigation and relative assets work on GitHub Pages without a backend.
- **GitHub workbook source:** checks `garyprojects/racingCar` for `data.xlsx`, preferring the repository root and then `public/`; falls back to the bundled workbook when unavailable.

Team standings, 新秀組／挑戰組 categories, and location UI are intentionally excluded.

## Run locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
npm run preview
```

## Manager access

**Manage data** requires the administrator password. Successful access is remembered only for the current browser tab; use **Lock manager** to end access manually.

The gate is implemented entirely in the published client using a SHA-256 password hash. It discourages casual access but is not a substitute for server-side authentication, because static-site code and data are publicly downloadable.

## Workbook format

The bundled fallback file is `public/data.xlsx`. At startup, the dashboard first checks the public GitHub repository `garyprojects/racingCar`. If the repository contains a workbook, the loader prefers `data.xlsx` at the root, then `public/data.xlsx`, then another matching path. If the repository is empty, has no workbook, or cannot be reached, the bundled fallback is used. Browser-local edits take precedence until **Reset** is used.

An uploaded or bundled workbook must contain these sheets:

| Sheet | Purpose |
| --- | --- |
| `metadata` | Game title, description, racing time, and Show flag |
| `drivers` | Driver names, English names, schools, qualifying groups, and final groups |
| `First Round Result` | Overall first-round results |
| `Final Race Result` | Overall final results |
| `Qualify` | Qualifying rows keyed by `Q01`, `Q02`, etc. |
| `Final` | Final rows keyed by group `A`, `B`, etc. |

Metadata mapping follows the supplied workbook:

- `Final Race` and `First Round Result` use their corresponding summary sheets.
- Descriptions such as `Q1 First Round` link to `Qualify` key `Q01`.
- Descriptions such as `Group A - Final` link to `Final` group `A`.

When a result driver matches a name in `drivers`, the school is resolved from that sheet. This also avoids displaying incorrect cached VLOOKUP values from the source workbook.

## Publish changes

Edits on the published site are deliberately browser-local. To make them permanent for everyone:

1. Open **Manage data**.
2. Click **Export Excel**.
3. Replace `public/data.xlsx` with the exported file.
4. Commit and push the change.

Uploading an Excel file updates only the current browser until that file is exported and committed.

## GitHub Pages deployment

The repository includes `.github/workflows/deploy.yml`.

1. Put this project at the root of a GitHub repository.
2. Push to the `main` branch.
3. In **Settings → Pages**, select **GitHub Actions** as the source.
4. Run the deployment workflow if it does not start automatically.

No repository name or base-path edit is needed; Vite uses relative asset URLs.

## Verification

```bash
npx playwright install chromium
npm run test:e2e
```

The test command builds the app, starts a temporary preview server, and checks public views, local editing, persistence, Excel upload/export, console/network errors, and 375 px mobile layouts.

## Main libraries

React, TypeScript, Vite, SheetJS, Lucide icons, Playwright, and Barlow fonts (SIL Open Font License). Fonts and workbook parsing are bundled locally. Runtime GitHub API/raw requests are used only to locate and load the remote workbook; the bundled copy remains available as a fallback.
