![scroll-keeper](banner.jpg)

# scroll-keeper

**Never lose your place.**

scroll-keeper is a tiny zero-dependency JavaScript library that remembers where you stopped scrolling on each page and takes you back there when you return. One file, one global, about 8.5 KB.

## What it does

- Saves your scroll position while you read, throttled so it never hammers storage
- Saves one last time the moment you leave the page
- Restores your exact position when you come back, after a short delay so the layout can settle
- Checks once more after images and fonts load, and finishes the trip if the page grew
- Every page keeps its own position, keyed by its path
- Anchor links (`#section`) always win over a saved position
- Positions near the top are not saved, so a fresh visit starts at the top
- Saved positions expire after 7 days by default
- Sets `history.scrollRestoration` to `manual` while active, so the browser never fights it

## Install

```html
<script src="scroll-keeper.js"></script>
```

A minified build is included too: `scroll-keeper.min.js` (about 4.1 KB).

Or from a CDN, once the repository is public:

```html
<script src="https://cdn.jsdelivr.net/gh/D1YAK0/scroll-keeper@main/scroll-keeper.min.js"></script>
```

No build step, no dependencies, no package to install.

## Usage

```html
<script>ScrollKeeper.init();</script>
```

That is all. From now on, every visitor who leaves a page halfway comes back to the exact same spot.

```js
ScrollKeeper.init({
  delay: 150,        // ms to wait before restoring
  smooth: false,     // smooth-scroll back to the saved position
  maxAge: 7 * 24 * 60 * 60 * 1000,  // ignore positions older than 7 days
  threshold: 40,     // positions below 40px are not saved
  throttle: 200      // ms between saves while scrolling
});
```

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `key` | page path + query | Custom storage key suffix for this page |
| `delay` | `150` | Milliseconds to wait before restoring, so the layout can settle |
| `smooth` | `false` | Smooth-scroll to the saved position instead of jumping |
| `maxAge` | `7 days` | Ignore saved positions older than this. `null` keeps them forever |
| `threshold` | `40` | Positions below this many pixels are not saved |
| `throttle` | `200` | Milliseconds between saves while scrolling |
| `restore` | `true` | Restore the saved position on init |
| `track` | `true` | Keep saving while scrolling |

## API

| Method | What it does |
| --- | --- |
| `ScrollKeeper.init(options)` | Start tracking and restore the saved position |
| `ScrollKeeper.save()` | Save the current position right now |
| `ScrollKeeper.restore()` | Go back to the saved position. Returns `true` if it restored |
| `ScrollKeeper.get()` | Returns `{ y, at }` for this page, or `null` |
| `ScrollKeeper.clear()` | Forget the saved position of this page |
| `ScrollKeeper.clearAll()` | Forget the saved position of every page |
| `ScrollKeeper.key()` | The storage key used for this page |
| `ScrollKeeper.destroy()` | Stop tracking and give scroll control back to the browser |
| `ScrollKeeper.version` | `"0.1.0"` |

## Events

```js
window.addEventListener('scrollkeeper:save', e => console.log(e.detail.y));
window.addEventListener('scrollkeeper:restore', e => console.log(e.detail.y));
window.addEventListener('scrollkeeper:clear', () => console.log('cleared'));
```

## How it works

Positions are stored in `localStorage` as a plain number and a timestamp, one key per page (`scroll-keeper:` + path + query). Nothing personal, nothing leaves the device. If storage is unavailable (private mode), the library falls back to memory for the session and fails silently.

## Demo

Try it live: https://d1yak0.github.io/scroll-keeper/

Scroll down, reload the page, and watch it bring you back. The long article on the demo keeps its own position, separate from the demo page.

## Browser support

Every modern browser. `scrollTo` with `behavior: 'smooth'` needs a browser from the last few years; everything else works everywhere.

## License

MIT. See [LICENSE](LICENSE).
