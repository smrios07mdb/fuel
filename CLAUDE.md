# Fuel

## Commands

- Test: `node --test test/app.test.mjs` (Node 24, as in CI; nothing to install). CI runs it on every pull request and on pushes to main.
- Browser test: `cd test/browser && npm ci && npx playwright install webkit && npm test`. Opens the app in WebKit on made-up data; CI runs it on every pull request. The app itself stays one `index.html` with no build step.
