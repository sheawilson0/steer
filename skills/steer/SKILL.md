---
name: steer
license: MIT
description: Steer is the page where a person looks at their agents' finished work (the real thing, a replay of the change, before and after) and answers it. Use before you change or make anything they can see (a screen, page, app, poster, film, document), so there's a picture of how it was, and again when it's finished, instead of describing it in chat or opening a preview. Also use when you need them to choose or decide, or when they mention Steer or ask what's waiting for them.
---

# Steer

The person steers and you do the work. They look at a page, not this conversation, so a card has to make sense to somebody who hasn't read a word of it.

The command is `steer.mjs`, beside this file. It needs Node 22 or newer, and Chrome, Edge or Brave for pictures. If Node is missing or older, say so in a sentence and offer to install it for them. The page starts and opens by itself the first time. Run it with nothing after it for every option. That help is the whole of it, so there's no need to read the code:

```sh
node <this folder>/steer.mjs
```

In a sandbox, ask to run it outside, every time: it keeps a small server going, its cards in `~/.steer`, and takes pictures with a browser. Without that there's no Before and nothing for `try` to show you.

## Putting work up

1. **Say you're on it, before you change anything.** `making <id> --title "…" --url <link> --show "…"` takes a picture of how things look now, which becomes Before. Done when it prints that picture, or says why it can't. Skip it for something brand new.
2. **Do the work, then use it yourself** the way they will. An app has to keep running after you finish, so start it detached.
3. **Put it up** with `ready <id>`. Done when every one of these is true:
   - It's about one subject, so they can say yes to this and no to the next. Two subjects are two cards.
   - The title says what it is in about six words. `--what` is one sentence on what they'll notice, in their words, with no file names or code.
   - `--show` replays the change whenever there's something to see, and ends on `look` at the thing that changed.
   - A decision has `--choices`, your pick first. Anything else is fine with the button it gets, Happy.
   - `--asked` accounts for every separate thing they asked for, yes or no and why. Being shown it isn't one of them. They see each one ticked or not, and the one you leave out is the one they notice.
4. **Look at what they'll see.** Run `try <id>` and open the pictures it saves. Done when the right thing is lit and the difference between Before and Now is plain. If it isn't, fix the steps and run `ready` again.

5. **Get their answer.** `ready` ends by saying how it reaches you, and it's one of two:
   - *It comes back by itself* (Codex, T3 Code). Finish your turn.
   - *`wait <id>`*. The job isn't over when the card's up: if nothing's waiting, they answer nobody. Tell them it's on the page, then run `wait`. Where a background command wakes you when it ends (Claude Code), run it in the background with the longest timeout you can and finish your turn. Anywhere else, keep it in front with a ten-minute timeout, and run it again each time it says there's no answer yet. Done when it prints what they said.
6. **Do what they said.** `making <id>`, the work, then `ready` with the same id, so it comes back as Look again, with each go before it kept beside it. Happy means it's finished.

A question, or an answer to one, is a card with words only: leave out `--url`.

They can also ask for something new on the page. `wait` with no id picks that up.
