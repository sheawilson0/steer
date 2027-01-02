# Steer

One page in the browser where somebody looks at what their agents have finished, a card at a time, and answers it.

- **It's a skill, not an app.** Everything is in `skills/steer/`, which is what gets installed. Nothing to build, nothing to download, no packages: Node and a browser. Keep it that way.
- **Nothing in it belongs to one person or project.** What differs is in `lib/settings.mjs`, and anyone's own goes in `~/.steer/settings.mjs`.
- **How the answer gets back is the only thing that differs between agents** (`lib/work.mjs`). T3 Code wakes the thread that made the thing. Codex takes a message into an open conversation (`codex queue`); one that hasn't started on it after a minute shows Open Codex, because the command can't say whether anybody was there. Claude Code runs `wait` in the background, which wakes it when it ends. Anything else runs `wait` in front.
- **Any app replays without being changed.** `lib/live.mjs` shows it through a port of its own and adds `public/player.js` on the way past. Only apps and files on this computer; other sites are shown as they are.
- **Before is a picture**, taken by `making` after the same steps, the first time only. A link given as `--before` is used instead. Each go gets one too once it's put up (`goes` on the card, `<id>.g<when>.webp`), and the last six are kept. The page shows Before and Now and nothing else; older ones are behind the arrow on Before, only when there are some.
- **Pointing** (`public/player.js`, `lib/spots.mjs`). What's pressed is found again by a selector, and the agent gets that with its name, size and page. The app never hears the press. It works wherever the player does, so a picture or a film gets a small page to sit in.
- **Writing is for somebody who isn't technical.** The page, the card and the help say "they", never "the user".
- **Shortcuts** show only when a button's pointed at, in the place its icon was, so nothing moves: R, B, P, N, and 1 to 4 for the answers. Arrows move through the list, Esc leaves the box.
- **On a laptop, everything they read and press is on the left**, straight on the page, and the work gets the rest at full height. It's one grid (`#stage` is `display:contents`), so nothing's moved about and the box never loses what's being typed. On a phone it's one line under the work, with the answer in the box. A long list shrinks its pictures (`tight`), by how many there are and how tall the window is, never by which card's open.
- `?empty` and `?new` show the page with nothing waiting and on a first day.
- **Only this computer can use it.** Every server here listens on loopback, checks the Host it's asked as, and answers are only taken from the page itself, because they start agents that can change things.
- **The demo** (`demo/`) is the real page and player with `demo.js` standing in for the server, on three made-up apps. `node demo/build.mjs` copies them into `demo/site`, so build it again after changing any, and `--publish` puts it at https://sheawilson0.github.io/steer/. After changing how it looks, retake its pictures (`demo/pics.mjs`) and the README's film (`demo/film.mjs`).

Before handing back: `npm test`, then use the page at laptop and phone width, light and dark. The tests make their own pretend page, T3 and camera, and one plays a change in a real Chrome. To try it by hand without touching real cards, set `STEER_HOME` to an empty folder, `STEER_PORT` to a free port and `STEER_T3=none`.
