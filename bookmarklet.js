/* Substack Likes Sorter — bookmarklet source.
 *
 * Runs ON a Substack page, so it can call the publication's own archive API
 * without any server. Shows every post ranked by likes in an overlay, and can
 * bundle the top N posts into an EPUB built right in the browser.
 *
 * Build the bookmark with:  node build_bookmarklet.js
 */
(function () {
  'use strict';
  if (document.getElementById('sls-root')) { document.getElementById('sls-root').remove(); return; }

  const BASE = location.origin;
  const PAGE = 25, MAX = 3000;   // Substack caps limit at 25 now
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => (n || 0).toLocaleString('en-US');
  const state = { posts: [], sort: 'likes', q: '', free: false };

  /* ---------- UI shell ---------- */
  const root = document.createElement('div');
  root.id = 'sls-root';
  root.innerHTML = `
<style>
#sls-root{position:fixed;inset:0;z-index:2147483647;background:#faf9f6;color:#1d1d1b;font:15px/1.45 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;overflow:auto;-webkit-overflow-scrolling:touch}
#sls-root *{box-sizing:border-box}
#sls-root .w{max-width:880px;margin:0 auto;padding:16px 14px 60px}
#sls-root h1{font-size:20px;margin:0;letter-spacing:-.01em}
#sls-root h1 b{color:#d63b4a}
#sls-root .top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}
#sls-root .x{border:0;background:#ecebe6;color:#1d1d1b;font-size:15px;font-weight:600;padding:8px 14px;border-radius:8px;cursor:pointer}
#sls-root .st{color:#6b6a66;font-size:13px;min-height:18px;margin-bottom:10px}
#sls-root .ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
#sls-root .seg{display:inline-flex;border:1px solid #dedcd5;border-radius:8px;overflow:hidden}
#sls-root .seg button{font:inherit;font-size:13px;font-weight:600;padding:7px 10px;border:0;background:#fff;color:#6b6a66;cursor:pointer}
#sls-root .seg button+button{border-left:1px solid #dedcd5}
#sls-root .seg button[aria-pressed=true]{background:#d63b4a;color:#fff}
#sls-root input[type=search]{font:inherit;padding:7px 10px;border:1px solid #dedcd5;border-radius:8px;background:#fff;color:#1d1d1b;flex:1 1 140px;min-width:120px}
#sls-root label{display:inline-flex;gap:5px;align-items:center;font-size:13px;color:#6b6a66;white-space:nowrap}
#sls-root .book{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid #dedcd5;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:14px}
#sls-root .book input[type=number]{font:inherit;width:60px;padding:6px 8px;border:1px solid #dedcd5;border-radius:8px}
#sls-root .book button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:8px 12px;cursor:pointer;background:#d63b4a;color:#fff}
#sls-root .book button:disabled{opacity:.5}
#sls-root .book .msg{flex-basis:100%;font-size:13px;color:#6b6a66}
#sls-root .book .msg a{color:#d63b4a;font-weight:600}
#sls-root ol{list-style:none;margin:0;padding:0}
#sls-root li{display:grid;grid-template-columns:28px 1fr 62px;gap:2px 10px;padding:10px 4px;border-bottom:1px solid #e6e3dc;align-items:start}
#sls-root .rk{color:#9a9993;text-align:right;font-variant-numeric:tabular-nums;padding-top:2px}
#sls-root a.t{color:#1d1d1b;font-weight:600;text-decoration:none;font-size:16px;line-height:1.3}
#sls-root a.t:hover{color:#d63b4a;text-decoration:underline}
#sls-root .sb{color:#6b6a66;font-size:13px;margin-top:2px}
#sls-root .mt{color:#6b6a66;font-size:12px;margin-top:4px;font-variant-numeric:tabular-nums}
#sls-root .pd{display:inline-block;font-size:10px;font-weight:700;letter-spacing:.04em;padding:1px 6px;border-radius:999px;background:#e6e9fa;color:#4c5fd8;margin-left:4px;vertical-align:middle}
#sls-root .bar{grid-column:2;height:3px;background:#ecebe6;border-radius:2px;margin-top:4px;overflow:hidden}
#sls-root .bar i{display:block;height:100%;background:#d63b4a}
#sls-root .lk{text-align:right;font-weight:700;font-size:18px;font-variant-numeric:tabular-nums;line-height:1.1}
#sls-root .lk small{display:block;font-size:10px;font-weight:600;color:#6b6a66;letter-spacing:.06em;text-transform:uppercase}
@media (prefers-color-scheme:dark){#sls-root{background:#16161a;color:#ecebe7}#sls-root a.t{color:#ecebe7}#sls-root .x,#sls-root .bar{background:#2b2b31;color:#ecebe7}#sls-root .seg button,#sls-root input,#sls-root .book{background:#1f1f25;color:#ecebe7;border-color:#2b2b31}#sls-root li{border-color:#2b2b31}}
</style>
<div class="w">
  <div class="top"><h1>Posts by <b>likes</b></h1><button class="x" type="button">Close</button></div>
  <div class="st" id="sls-st">Reading the archive…</div>
  <div class="ctl">
    <span class="seg"><button data-s="likes" aria-pressed="true">Likes</button><button data-s="comments" aria-pressed="false">Comments</button><button data-s="restacks" aria-pressed="false">Restacks</button><button data-s="date" aria-pressed="false">Newest</button></span>
    <input id="sls-q" type="search" placeholder="Search titles">
    <label><input id="sls-free" type="checkbox"> free only</label>
  </div>
  <div class="book">Ebook of the top <input id="sls-n" type="number" value="10" min="1" max="100"> posts
    <button id="sls-dl" type="button">Download EPUB</button>
    <div class="msg" id="sls-msg">Saves a file you can open in any ebook app or upload to ElevenReader. Paid posts include only their free preview.</div>
  </div>
  <ol id="sls-list"></ol>
</div>`;
  document.documentElement.appendChild(root);
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  const close = () => { root.remove(); document.documentElement.style.overflow = prevOverflow; };
  $('.x', root).addEventListener('click', close);
  root.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => {
    state.sort = b.dataset.s;
    root.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));
  $('#sls-q', root).addEventListener('input', e => { state.q = e.target.value.trim().toLowerCase(); render(); });
  $('#sls-free', root).addEventListener('change', e => { state.free = e.target.checked; render(); });
  $('#sls-dl', root).addEventListener('click', downloadEpub);

  const status = (msg) => { $('#sls-st', root).textContent = msg; };

  /* ---------- data ---------- */
  async function getJSON(url) {
    const r = await fetch(url, { credentials: 'include', headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('Substack answered ' + r.status + ' for ' + url);
    return r.json();
  }
  function slim(p) {
    return {
      slug: p.slug, title: p.title || '(untitled)', subtitle: p.subtitle || '', url: p.canonical_url || '',
      date: (p.post_date || '').slice(0, 10), likes: p.reaction_count || 0, comments: p.comment_count || 0,
      restacks: p.restacks || 0, words: p.wordcount || 0, audience: p.audience || 'everyone',
      authors: (p.publishedBylines || []).map(b => b.name).filter(Boolean),
    };
  }
  async function loadAll() {
    // Substack changed this endpoint in late 2026: it now returns {posts, nextCursor}
    // and rejects offset= and limit>25. Handle both the old array shape and the new one.
    let cursor = null, offset = 0, legacy = false;
    const seen = new Set();
    while (state.posts.length < MAX) {
      const url = legacy
        ? `${BASE}/api/v1/archive?sort=new&offset=${offset}&limit=${PAGE}`
        : `${BASE}/api/v1/archive?sort=new&limit=${PAGE}` + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
      const data = await getJSON(url);
      const page = Array.isArray(data) ? data : (data && data.posts) || [];
      if (Array.isArray(data)) legacy = true;
      const fresh = page.filter(p => !seen.has(p.id));
      fresh.forEach(p => seen.add(p.id));
      if (!fresh.length) break;   // only an empty page means the end
      state.posts.push(...fresh.map(slim));
      offset += page.length;
      cursor = Array.isArray(data) ? null : data.nextCursor;
      status(`Reading the archive… ${state.posts.length} posts so far`);
      render();
      if (!legacy && !cursor) break;
    }
    const total = state.posts.reduce((s, p) => s + p.likes, 0);
    status(`${state.posts.length} posts, ${fmt(total)} likes in total`);
    render();
  }
  function ranked() {
    let rows = state.posts.filter(p => (!state.q || p.title.toLowerCase().includes(state.q) || p.subtitle.toLowerCase().includes(state.q)) && (!state.free || p.audience === 'everyone'));
    const k = state.sort;
    rows.sort((a, b) => k === 'date' ? b.date.localeCompare(a.date) || b.likes - a.likes : (b[k] - a[k]) || b.likes - a.likes);
    return rows;
  }
  function render() {
    const rows = ranked();
    const max = Math.max(1, ...state.posts.map(p => p.likes));
    $('#sls-list', root).innerHTML = rows.map((p, i) => `<li>
<span class="rk">${i + 1}</span>
<div><a class="t" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>${p.audience !== 'everyone' ? '<span class="pd">PAID</span>' : ''}
${p.subtitle ? `<div class="sb">${esc(p.subtitle)}</div>` : ''}
<div class="mt">${esc(p.date)} · ${fmt(p.comments)} comments · ${fmt(p.restacks)} restacks${p.words ? ' · ' + fmt(p.words) + ' words' : ''}</div></div>
<div class="lk">${fmt(p.likes)}<small>likes</small></div>
<div class="bar"><i style="width:${(100 * p.likes / max).toFixed(1)}%"></i></div></li>`).join('') || '<li style="display:block;color:#6b6a66">No posts match.</li>';
  }

  /* ---------- EPUB ---------- */
  const STRIP = 'script,style,svg,button,form,input,picture,img,iframe,video,audio,select,textarea,.subscription-widget-wrap,.subscription-widget-wrap-editor,.button-wrapper,.image-link-expand,.pencraft,.share-dialog,.poll-embed';
  function cleanBody(html) {
    const doc = new DOMParser().parseFromString('<!doctype html><body>' + (html || ''), 'text/html');
    doc.querySelectorAll(STRIP).forEach(el => el.remove());
    doc.querySelectorAll('a').forEach(a => {
      if (!a.textContent.trim()) { a.remove(); return; }
      const href = a.getAttribute('href') || '';
      [...a.attributes].forEach(at => a.removeAttribute(at.name));
      if (/^https?:/.test(href)) a.setAttribute('href', href);
    });
    doc.querySelectorAll('h1').forEach(h => { const h2 = doc.createElement('h2'); h2.innerHTML = h.innerHTML; h.replaceWith(h2); });
    doc.querySelectorAll('*').forEach(el => { [...el.attributes].forEach(at => { if (at.name !== 'href') el.removeAttribute(at.name); }); });
    doc.querySelectorAll('p').forEach(p => { if (!p.textContent.trim() && !p.children.length) p.remove(); });
    const x = new XMLSerializer().serializeToString(doc.body);
    return x.replace(/^<body[^>]*>/, '').replace(/<\/body>$/, '');
  }
  const words = s => s.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  const X = s => esc(s);

  function epubFiles(title, author, posts, sortLabel) {
    const uid = 'urn:uuid:' + ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const css = 'body{font-family:Georgia,serif;line-height:1.5;margin:1em}h1{font-size:1.6em;line-height:1.2;margin-bottom:.2em}h2{font-size:1.25em;margin-top:1.4em}.sub{color:#555;font-style:italic;margin-top:0}.meta{color:#666;font-size:.85em;margin-bottom:1.5em}blockquote{margin:1em 1.5em;border-left:3px solid #ccc;padding-left:.8em}figcaption{font-size:.85em;color:#666;text-align:center}.note{background:#f4f1ea;border:1px solid #e0d9c8;padding:.7em 1em;font-size:.9em}table.toc td{padding:.25em .6em .25em 0;vertical-align:top}table.toc td.n{text-align:right;color:#666}';
    const head = t => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en"><head><title>${X(t)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>`;
    const chapters = posts.map((p, i) => {
      const body = p.bodyX, got = words(body), exp = p.words || 0;
      const trunc = p.audience !== 'everyone' && exp && got < 0.8 * exp;
      const note = trunc ? `<p class="note">This post is behind Substack's paywall. Only the free preview is included (${fmt(got)} of about ${fmt(exp)} words). <a href="${X(p.url)}">Read the full post on Substack.</a></p>`
        : (!body ? `<p class="note">Substack did not return any text for this post. <a href="${X(p.url)}">Read it on Substack.</a></p>` : '');
      const n = i + 1, file = `ch${String(n).padStart(3, '0')}.xhtml`;
      return { id: 'ch' + n, file, title: p.title, trunc, xhtml: head(p.title) + `<h1>${X(p.title)}</h1>${p.subtitle ? `<p class="sub">${X(p.subtitle)}</p>` : ''}<p class="meta">#${n} by ${sortLabel} · ${fmt(p.likes)} likes · ${fmt(p.comments)} comments · ${X(p.date)} · <a href="${X(p.url)}">original</a></p>${note}${body}</body></html>` };
    });
    const toc = chapters.map((c, i) => `<tr><td class="n">${i + 1}</td><td><a href="${c.file}">${X(c.title)}</a>${c.trunc ? ' (preview only)' : ''}</td><td class="n">${fmt(posts[i].likes)}</td></tr>`).join('');
    const titlePage = head(title) + `<h1>${X(title)}</h1><p class="sub">${X(author)}</p><p class="meta">The ${posts.length} top posts by ${sortLabel} on <a href="${X(BASE)}">${X(BASE)}</a>, compiled ${now.slice(0, 10)}.</p><table class="toc"><tr><th></th><th>Post</th><th>Likes</th></tr>${toc}</table></body></html>`;
    const nav = `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en"><head><title>Contents</title></head><body><nav epub:type="toc" id="toc"><h1>Contents</h1><ol><li><a href="title.xhtml">Title page</a></li>${chapters.map(c => `<li><a href="${c.file}">${X(c.title)}</a></li>`).join('')}</ol></nav></body></html>`;
    const ncx = `<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${uid}"/><meta name="dtb:depth" content="1"/></head><docTitle><text>${X(title)}</text></docTitle><navMap><navPoint id="np0" playOrder="1"><navLabel><text>Title page</text></navLabel><content src="title.xhtml"/></navPoint>${chapters.map((c, i) => `<navPoint id="np${i + 1}" playOrder="${i + 2}"><navLabel><text>${X(c.title)}</text></navLabel><content src="${c.file}"/></navPoint>`).join('')}</navMap></ncx>`;
    const opf = `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${uid}</dc:identifier><dc:title>${X(title)}</dc:title><dc:creator>${X(author)}</dc:creator><dc:language>en</dc:language><dc:source>${X(BASE)}</dc:source><meta property="dcterms:modified">${now}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/><item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>${chapters.map(c => `<item id="${c.id}" href="${c.file}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine toc="ncx"><itemref idref="title"/>${chapters.map(c => `<itemref idref="${c.id}"/>`).join('')}</spine></package>`;
    const container = `<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
    const files = [['mimetype', 'application/epub+zip'], ['META-INF/container.xml', container], ['OEBPS/content.opf', opf], ['OEBPS/nav.xhtml', nav], ['OEBPS/toc.ncx', ncx], ['OEBPS/style.css', css], ['OEBPS/title.xhtml', titlePage]];
    chapters.forEach(c => files.push(['OEBPS/' + c.file, c.xhtml]));
    return files;
  }

  /* Minimal ZIP writer: every entry stored (no compression), which EPUB permits. */
  const CRC = (() => { const t = new Int32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })();
  const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const d = new Date(), dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    for (const [name, text] of files) {
      const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x800), ...u16(0), ...u16(dosTime), ...u16(dosDate), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0), ...nm]);
      parts.push(local, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x800), ...u16(0), ...u16(dosTime), ...u16(dosDate), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...nm]));
      offset += local.length + data.length;
    }
    const cdSize = central.reduce((s, c) => s + c.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: 'application/epub+zip' });
  }

  async function downloadEpub() {
    const btn = $('#sls-dl', root), msg = $('#sls-msg', root);
    const n = Math.max(1, Math.min(100, parseInt($('#sls-n', root).value, 10) || 10));
    const chosen = ranked().slice(0, n);
    if (!chosen.length) { msg.textContent = 'Nothing to put in a book yet.'; return; }
    btn.disabled = true;
    try {
      const filled = [];
      for (let i = 0; i < chosen.length; i += 4) {
        const batch = chosen.slice(i, i + 4);
        const got = await Promise.all(batch.map(async p => {
          let html = '';
          try { html = (await getJSON(`${BASE}/api/v1/posts/${encodeURIComponent(p.slug)}`)).body_html || ''; } catch (e) { /* one bad post must not sink the book */ }
          return { ...p, bodyX: cleanBody(html) };
        }));
        filled.push(...got);
        msg.textContent = `Fetching full text… ${filled.length} of ${chosen.length}`;
      }
      const pub = location.hostname.replace(/^www\./, '');
      const authors = [...new Set(filled.flatMap(p => p.authors))];
      const sortLabel = { likes: 'likes', comments: 'comments', restacks: 'restacks', date: 'date' }[state.sort];
      const title = `${pub}: top ${filled.length} by ${sortLabel}`;
      const blob = zip(epubFiles(title, authors.join(', ') || pub, filled, sortLabel));
      const fname = `${pub}-top${filled.length}-by-${sortLabel}.epub`.replace(/[^A-Za-z0-9._-]+/g, '-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      msg.innerHTML = `Saved <b>${esc(fname)}</b> (${Math.round(blob.size / 1024)} KB). To listen: open <a href="https://elevenreader.io" target="_blank" rel="noopener">ElevenReader</a> and choose Upload a file (on a phone, open the file and share it to ElevenReader).`;
    } catch (e) {
      msg.textContent = 'Could not build the ebook: ' + e.message;
    } finally {
      btn.disabled = false;
    }
  }

  loadAll().catch(e => status('This does not look like a Substack page, or Substack refused: ' + e.message));
})();
