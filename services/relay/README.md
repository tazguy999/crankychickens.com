# Cranky Chickens room relay

A tiny Cloudflare Worker that passes messages between two devices sharing a 4-letter room code.
It is what makes "play a friend" work on any network, including between two different houses.
Rooms store nothing. See the comment at the top of `worker.js` for the protocol.

It also keeps **family leagues** for X's and Bawks (`games/xbawks.html`): a small document store, one
Durable Object per five-letter league code, reached over plain HTTPS at `/league/...`. A league holds the
shared game state (teams, made-up players, scores), each coach's game plan, and a nickname and short PIN
per claimed team. The PIN is stored as typed; it only guards a team in a family game, and the game tells
people not to reuse a real password. No real names are asked for and there is no chat. A league nobody
touches for 180 days deletes itself. The relay does not know any game rules: it stores versioned
documents (`core`, `film`, one `seat` per team) and the game does the rest, so new ways to play need no
change here. Each league request counts 2 against the daily budget below; a whole family season is a few
hundred. See the FAMILY LEAGUES comment in `worker.js`.

It also runs **parties** for Bump, Set, Bawk! (`games/bumpsetbawk.html`): the same kind of room, but for up to
four devices, at `/party/...`. Every message a device sends goes to all the others with the sender's number in
front. Parties store nothing. A four-player match sends about 50 small messages a second in total, which is about
150 budget requests a minute, so the daily budget covers roughly forty ten-minute matches. See the PARTIES comment
in `worker.js`.

It runs on a free Cloudflare account at https://crankychickens-com.nweber6.workers.dev, which is the
`relayUrl` default in `js/cc-room.js`. If the relay cannot be reached, the games fall back to a direct
device-to-device link (WebRTC), which works on some home networks and not others.

Cloudflare is connected to this GitHub repo and redeploys the relay whenever this folder changes on main
(Worker `crankychickens-com`, root directory `services/relay`). A redeploy drops any rooms in use.

## Deploy (once, and again after any change to worker.js)

From this folder, on a machine with Node:

    npx wrangler login      # opens Cloudflare in the browser; pick the account that has crankychickens.com
    npx wrangler deploy

The deploy prints the address, like `https://cranky-rooms.<your-subdomain>.workers.dev`.

Check it: open that address in a browser. It should say `Cranky Chickens room relay.`

No terminal? In the Cloudflare dashboard, under Workers & Pages, create a Worker by importing this GitHub
repo with the root directory set to `services/relay`. Cloudflare then deploys it on every push.

## Cost and the daily budget

Runs on the Workers Free plan, which allows 100,000 Durable Object requests a day and counts every
20 relayed messages as one request. Past that, Cloudflare fails requests until 00:00 UTC; nothing is
charged. The relay does not wait for that. It keeps its own running estimate and enforces a budget:

| When the estimate reaches | What happens |
|---|---|
| `DAILY_BUDGET` (60,000) | No new rooms open. Players see "Friend play is resting for today." Matches already running may finish. |
| `HARD_STOP` (85,000) | Running rooms are closed too. |
| 50%, 80%, 100% of the budget | One line of text is POSTed to `ALERT_URL`, once each per day, if that is set. |

Each room is also bounded on its own: a device sending more than 90 messages a second gets the room
closed, a room nobody joins closes after 30 minutes, and a room in use closes after 3 hours.

For scale: a ten-minute Mortal Squawkbat match is roughly 2,150 requests, so the budget is about 28
of those a day. Building together in the block world uses far less.

**See today's usage:** add `/status` to the relay's address (cached for a minute).

**Get an alert on your phone:** any URL that accepts a text POST works. With the free ntfy app,
pick a hard-to-guess topic name, subscribe to it in the app, then:

    npx wrangler secret put ALERT_URL      # paste https://ntfy.sh/<your-topic>

**Change the numbers:** edit `DAILY_BUDGET` and `HARD_STOP` in `wrangler.toml` and deploy again.

The estimate is deliberately a little high (it counts each connection as 4 requests), and Cloudflare's
own dashboard is the true count: Workers & Pages, then Durable Objects, then Metrics.

What this does not stop: someone hammering the address from outside a browser still uses up plain
Worker requests (a separate 100,000 a day). Cloudflare's rate-limiting rules are the tool for
that, but they need the relay on a domain Cloudflare manages.

## Who can use it

Only pages on crankychickens.com (and its subdomains) may connect. To allow another origin, such as a
Netlify preview URL, set a comma-separated `ALLOW_ORIGINS` variable on the Worker.

## Run it locally

    npx wrangler dev --local --port 8787 --var ALLOW_LOCAL:1

Then set `window.CC_RELAY = 'ws://127.0.0.1:8787'` in the page before starting a room.
