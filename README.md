# 글감 · Geulgam

A Korean take on Bananagrams. Combine jamo into syllable blocks, build a connected crossword of real words, and empty the basket. Play at **[geulgame.com](https://geulgame.com)**.

글감 means *material for writing*, and 감 is a persimmon.

## Features

- Type words jamo by jamo; syllables form as you go.
- Use syllables already on the board anywhere in a new word.
- Chains (끝말잇기) and line-end particles count as valid lines.
- Hints with English meanings, a best move, merge, compost and undo.
- A daily puzzle that is the same for everyone, plus random games.
- The game state lives in the URL, so any board in progress or finished can be shared as a link.

## Layout

The site is static, with no build step needed to deploy. GitHub Pages serves the repo root.

| File | What it is |
|---|---|
| `index.html` | The whole game (built from `dev/`) |
| `data.json` | Word list, glosses and frequency scores |
| `glosses.json` | Extra definitions, loaded in the background |
| `favicon.svg`, `apple-touch-icon.png` | Persimmon icon |
| `og.png` | Link preview image for Messages and social apps |
| `dev/src.html`, `dev/hangul.js` | Source; run `python3 rebuild.py` from `dev/` to regenerate `index.html` (`--dev` keeps test hooks) |
| `dev/build_data.py` | Builds the data files from KEngDic and FrequencyWords (expects the raw downloads in `dev/raw/`, or set `GEULGAM_RAW`) |
| `dev/sim.js` | Bot simulator used to balance the tile mix and rules |

## License

Code and artwork: [MIT](LICENSE) © 2026 Brian Schiffer.

The word data in `data.json` and `glosses.json` is **not** MIT. It is derived from:

- [KEngDic](https://github.com/garfieldnate/kengdic) (words and English glosses), under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/)
- [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (Korean frequency ranks), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

These files are distributed under those licenses. If you modify them, share your changes under the same terms. See [DATA-LICENSE.md](DATA-LICENSE.md).
