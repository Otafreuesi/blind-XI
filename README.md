# Blind XI

A football blind auction for 2–4 managers. Build a 4-3-3 from 90 players rated 81–99. Reveal up to three clues, bid in millions and compare your final XIs. Play head-to-head with up to four managers, or let a third person act as auctioneer for two managers.

## Run the multiplayer version

Use Node.js 24. No npm install is needed for the game or its tests. From the repository root run

```sh
node site-build.mjs
node site-test.mjs --serve
```

After the tests pass, open http://127.0.0.1:8348/ and choose **Host / invite**. Select 2, 3 or 4 total players (including the host) and a starting budget of €11M–€9,999M per team, then select Save & invite. Share the same invitation with the remaining managers. Open it in separate browser profiles to test the guest seats. The test server runs on this computer only and uses an in-memory database. Stop it with Ctrl+C.

## Standalone and local network play

Run `node make.mjs` and open `dist/BlindXI.html` for shared-screen play. For devices on the same Wi-Fi, run `node dist/host.mjs` and follow the terminal instructions. See Guide.txt for game controls. Run `node test.mjs`, `node multiplayer-test.mjs` and `node lan-test.mjs` after the standalone build. A 2-, 3- or 4-manager room sells 22, 33 or 44 players respectively. Every manager builds a full XI. The host can resize an unstarted room before any guests join; release reserved seats and start a new auction to change an existing room.

## Editing and deployment

- Edit arena.html, style.css, draw.js and controls.js for the interface.
- Edit game.js for auction rules and lib/ for player ratings and hints.
- online.js and site-worker.js handle hosted multiplayer. room.js and host.mjs handle local play.
- For online hosting run `node site-build.mjs` last because both builds write dist/server/index.js. Deploy this ES module as a Worker with a D1 binding named DB and apply drizzle/0000_auction_rooms.sql to a fresh database. Replace the project placeholder in .openai/hosting.json when using Sites. GitHub Pages alone cannot run this backend.

This is a source snapshot of the published game. Changes pushed here do not automatically update the original website. No live rooms, credentials or player sessions are included.
