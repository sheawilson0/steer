# Steer

Your agents do the work. You look at it on one page, a card at a time, and say what you think.

![A change plays by itself, somebody presses a button to say that's the bit they mean, asks for it in the colour of the sea, and it comes back changed](docs/steer.webp)

Agents report back in chat, so you end up reading about work instead of looking at it. Steer is a skill that teaches them to put the real thing in front of you instead:

- **It plays the change for you.** A pointer does the steps on your actual app, then lights up what's different. Press Replay to see it again, or take over and use it yourself.
- **Before and after**, side by side, close up on the part that changed. If it's been round a few times, the arrow beside Before has the older ones.
- **Point at the exact bit.** Press the pointer, then press the thing you mean, and say what you think of it. Your agent's told which part of the app that is, so "make this rounder" is enough.
- **You answer underneath.** Press Happy, pick one, or type, talk or paste a picture. The agent does it and the card comes back saying which of the things you asked for it did.
- **Ask for something new** and it turns up as a card when it's ready.

There's no app and nothing to sign up for. It opens in your browser, and Steer itself sends nothing anywhere.

## Get it

Tell your agent:

> Install the skill at https://github.com/sheawilson0/steer/tree/main/skills/steer

Or `npx skills add sheawilson0/steer`. Then add this line to your `AGENTS.md` or `CLAUDE.md`, so everything you can look at goes there:

> Show me finished work on Steer (the steer skill), not in chat.

Carry on as normal. The page opens by itself the first time there's something to look at, at http://localhost:7833.

It needs [Node](https://nodejs.org) 22 or newer, a free program that runs the page on your computer. If you haven't got it, your agent can install it. It also needs Chrome, Edge or Brave for the pictures.

## What gets installed

One small folder, in the place your agent keeps its skills. It holds two things: instructions your agent reads, so it knows to put finished work on the page, and a little program that makes the page.

The first time there's something to look at, your agent starts that program and your browser opens the page. Only your computer can open it. After a restart, it comes back the next time an agent puts something up.

Your cards are kept in a folder of their own, `~/.steer`. For a newer version, ask your agent to delete its `steer` skill folder and install it again, and your cards stay. To get rid of Steer, delete both.

## Which agents

Any that can run a command. Once its card is up the agent finishes, and your answer wakes it in the conversation that did the work:

| | How your answer gets back |
| --- | --- |
| [T3 Code](https://github.com/pingdotgg/t3code) | Straight to the thread |
| Codex | Straight into the conversation. If you've closed it, it's there when you open it again |
| Claude Code | It listens in the background, as long as its window is open |
| Anything else | The agent stays and waits for you |

## What it can show

Anything running on your computer (`localhost`) and any file: a page, a picture, a film, a PDF. Your app doesn't need to change. Other websites open if they allow it, without Replay or pointing.

## Keys

R replays, B is before and after, P points, 1 to 4 press an answer, N asks for something new, and the arrows move through the list. Each one shows when you point at its button.

## Try it first

The demo is the real page with a made-up travel site on it and nobody behind it. Download this repo, then:

```sh
node demo/build.mjs --serve 7900
```

and open http://localhost:7900.

## Make it yours

Everything that can be changed is in [settings.mjs](skills/steer/lib/settings.mjs). Put yours in `~/.steer/settings.mjs`:

```js
export default { port: 7900 };
```

## Licence

[MIT](LICENSE): use it, change it and share it, for free, as long as the licence stays with it. The typeface is DM Sans, under the [Open Font License](skills/steer/public/OFL-DMSans.txt). The demo's photos and type are in [its credits](demo/CREDITS.md).
