# Sort any Substack by likes

A bookmark that ranks every post on a Substack by likes and turns the top ones
into an ebook you can read, or listen to in ElevenReader. Works on computers
and phones. Nothing to install.

**Get it here: https://ea247.github.io/substack-likes/**

## How it works

A bookmarklet is a bookmark that runs a small program instead of opening a
page. Because it runs while you are on the Substack, it can use the site's own
public archive feed (`/api/v1/archive`) to list every post with its like count,
and `/api/v1/posts/{slug}` for full text. The EPUB is assembled in your browser.
Nothing leaves your browser except requests to the Substack you are reading.

Paid posts include only the free preview Substack shows to non-subscribers.

## Files

- `index.html` (branch `gh-pages`): the install page people visit.
- `bookmarklet.js`: readable source. `build_bookmarklet.js` minifies it into
  `bookmarklet.min.js` and fills `install.template.html`.
