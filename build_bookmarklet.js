// Builds bookmarklet.min.js (the javascript: URL you paste into a bookmark) from bookmarklet.js,
// then fills install.template.html with it to produce install.html.
// Usage: node build_bookmarklet.js      (needs: npx terser, fetched automatically)
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, 'bookmarklet.js');
const min = execSync(`npx --yes terser "${src}" --compress --mangle --format ascii_only=true,quote_style=1`, { encoding: 'utf8' }).trim();
// A bookmark URL must be one line. Percent-encode the two characters that break javascript: URLs.
const url = 'javascript:' + min.replace(/%/g, '%25').replace(/\n/g, ' ');
fs.writeFileSync(path.join(__dirname, 'bookmarklet.min.js'), url + '\n');
console.log(`bookmarklet.min.js: ${url.length} characters`);
const escaped = url.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const tpl = fs.readFileSync(path.join(__dirname, 'install.template.html'), 'utf8');
fs.writeFileSync(path.join(__dirname, 'install.html'), tpl.split('__CODE__').join(escaped));
console.log('install.html regenerated');
// Standalone version for GitHub Pages: a full document with preview metadata.
// The fragment is "<title>…<link>…<style>…</style>\n<main>…</main>\n<script>…</script>";
// everything up to </style> belongs in <head>, the rest in <body>.
const fragment = tpl.split('__CODE__').join(escaped);
const cut = fragment.indexOf('</style>') + '</style>'.length;
const headPart = fragment.slice(0, cut).replace(/<title>[^<]*<\/title>/, '<title>Sort any Substack by likes</title>'), bodyPart = fragment.slice(cut);
const desc = 'One bookmark that ranks any Substack by likes and turns the top posts into an ebook. Works on computers and phones. Nothing to install.';
const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${desc}">
<meta property="og:title" content="Sort any Substack by likes">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://ea247.github.io/substack-likes/">
<meta name="twitter:card" content="summary">
<link rel="canonical" href="https://ea247.github.io/substack-likes/">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%9D%A4%3C/text%3E%3C/svg%3E">
<style>body{margin:0;color-scheme:light dark}</style>
${headPart}
</head>
<body>${bodyPart}
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname, 'site.index.html'), doc);
console.log('site.index.html regenerated (this is the standalone page for the public substack-likes repo)');
