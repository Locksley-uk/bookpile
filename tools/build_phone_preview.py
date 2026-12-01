"""Build preview/phone.html: the whole prototype in one file, shown in a
phone-sized frame. Styles, scripts and pictures are inlined, so it runs
anywhere a single HTML file can be opened (for example a preview panel).

Run from the repository root:  python3 tools/build_phone_preview.py
"""
import base64, html, json, mimetypes, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
page = (ROOT / 'index.html').read_text()

# styles and scripts, inline
page = re.sub(r'<link rel="stylesheet" href="css/styles\.css[^"]*">', lambda m: '<style>\n' + (ROOT / 'css/styles.css').read_text() + '\n</style>', page)
for tag, src in re.findall(r'(<script src="(js/[^"?]+)[^"]*"></script>)', page):
    code = (ROOT / src).read_text().replace('</script', '<\\/script')
    page = page.replace(tag, f'<script>\n{code}\n</script>')
page = re.sub(r'<link rel="(manifest|apple-touch-icon)"[^>]*>\n?', '', page)

# pictures: a path -> data: URL table, swapped in as the app draws them
pics = {}
for folder in ['covers', 'avatars', 'badges', 'groups']:
    for f in sorted((ROOT / 'img' / folder).glob('*')):
        if f.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp', '.svg'):
            continue
        mime = mimetypes.guess_type(f.name)[0] or 'image/webp'
        pics[f'img/{folder}/{f.name}'] = f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode()
swap = """<script>
(function () {
  var PICS = %s;
  function fix(el) {
    var s = el.getAttribute && el.getAttribute('src');
    var k = s && s.split('?')[0];
    if (k && PICS[k]) el.setAttribute('src', PICS[k]);
  }
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'attributes') return fix(m.target);
      m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { fix(n); n.querySelectorAll && n.querySelectorAll('img[src^="img/"]').forEach(fix); } });
    });
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
})();
</script>""" % json.dumps(pics).replace('</', '<\\/')
page = page.replace('<body>', '<body>\n' + swap, 1)
# inside the frame there is no Claude runtime of its own: borrow the outer page's
page = page.replace('<head>', '<head>\n  <script>try { if (!window.claude && window.parent !== window && window.parent.claude) window.claude = window.parent.claude; } catch (e) {}</script>', 1)
# links like #/library must stay inside the frame, not resolve against the wrapper page
page = page.replace('<head>', '<head>\n  <base href="about:srcdoc">', 1)

wrapper = f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bookpile phone preview</title>
<style>
  :root {{ --bg: #1b1e33; --ink: #f4f0e6; --muted: #aeadc9; }}
  html, body {{ margin: 0; height: 100%; background: var(--bg); color: var(--ink); font: 14px/1.4 system-ui, sans-serif; }}
  body {{ display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 16px; box-sizing: border-box; }}
  .phone {{ width: 390px; height: min(844px, calc(100vh - 70px)); border: 10px solid #0d0f1c; border-radius: 44px; overflow: hidden; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55); background: #262a45; }}
  .phone iframe {{ width: 100%; height: 100%; border: 0; display: block; }}
  p {{ margin: 0; color: var(--muted); text-align: center; max-width: 390px; }}
  @media (max-width: 420px) {{ body {{ padding: 0; }} .phone {{ width: 100%; height: 100vh; border: 0; border-radius: 0; }} p {{ display: none; }} }}
</style>
</head>
<body>
  <div class="phone"><iframe title="Bookpile on a phone" srcdoc="{html.escape(page, quote=True)}"></iframe></div>
  <p>Bookpile at phone size. Tap a demo account to sign in; data is kept in this preview only.</p>
</body>
</html>
"""
out = ROOT / 'preview' / 'phone.html'
out.write_text(wrapper)
print(out, f'{out.stat().st_size / 1e6:.1f} MB', len(pics), 'pictures')
