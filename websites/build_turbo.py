# Builds the TURBO site (turbocore.com.ng) in the same design language as the new Riseroom site.
import os, html

OUT = '/home/claude/turbo-site'
WA = 'https://wa.me/2347240517341'
WA_NUM = '+234 724 051 7341'
X_URL = 'https://x.com/turbocore00'
IG_URL = 'https://www.instagram.com/turbocore.ng/'
TG_URL = 'https://t.me/riseroom'

MARK = open(os.path.join(OUT, 'assets/turbo-mark.svg'), encoding='utf8').read()
MARK = MARK.replace('<?xml version="1.0" encoding="UTF-8"?>', '').strip()

def mark(uid, size=None):
    s = MARK.replace('id="b"', 'id="b%s"' % uid).replace('url(#b)', 'url(#b%s)' % uid)
    s = s.replace('id="g"', 'id="g%s"' % uid).replace('url(#g)', 'url(#g%s)' % uid)
    s = s.replace('role="img" aria-label="TURBO"', 'aria-hidden="true"')
    if size:
        s = s.replace('<svg ', '<svg width="%d" height="%d" ' % (size, size), 1)
    return s

def ic(path, w=24):
    return ('<svg viewBox="0 0 24 24" width="%d" height="%d" fill="none" stroke="currentColor" stroke-width="1.9" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>') % (w, w, path)

WA_IC = ('<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>')
SHIELD = ic('<path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z"/><path d="M9 12l2 2 4-4"/>', 18)

ICONS = {
    'bank': '<path d="M3 10h18M5 10v8M9 10v8M15 10v8M19 10v8M2 21h20M12 3l9 5H3z"/>',
    'card': '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 14h4"/>',
    'bolt': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    'link': '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    'eye': '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'lock': '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'radar': '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/>',
    'shield': '<path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z"/>',
    'wallet': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 11h18M8 3h8"/>',
    'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'refresh': '<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 1 0 1 6"/>',
    'signal': '<path d="M2 20h2M6 20V14M10 20V10M14 20V7M18 20V4"/>',
    'list': '<path d="M4 6h16M4 12h16M4 18h10"/>',
    'bell': '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    'chat': '<path d="M4 4h16v12H5l-1 4z"/>',
    'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'spark': '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    'pen': '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    'upload': '<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
    'music': '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    'mega': '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
    'star': '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    'image': '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    'talk': '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    'ticket': '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/>',
    'gift': '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z"/>',
    'phone': '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    'grid': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    'bag': '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
}

def feats(items, cls=''):
    out = '<div class="feats %s">' % cls
    for key, h, t in items:
        out += '<article class="feat"><span class="fi">%s</span><h3>%s</h3><p>%s</p></article>' % (ic(ICONS[key], 22), h, t)
    return out + '</div>'

def steps(items):
    out = '<ol class="steps">'
    for h, t in items:
        out += '<li><h3>%s</h3><p>%s</p></li>' % (h, t)
    return out + '</ol>'

def phone(src, alt, cls='', lazy=True):
    return ('<div class="phone %s"><img src="assets/screens/%s.webp" alt="%s" width="1170" height="2532"%s></div>'
            % (cls, src, alt, ' loading="lazy"' if lazy else ''))

PRODUCTS = [
    # slug, name, status, status_cls, logo_html, one-liner, page, external
    ('riseroom', 'Riseroom', 'Live', 'live', '<img src="assets/riseroom.webp" alt="" width="48" height="48">',
     'The music app where listeners earn ₦10 for every new song they play for 60 seconds, and artists get real listeners.',
     'riseroom.html', 'https://riseroom.com.ng'),
    ('dee', 'DEE RECORDS', 'Live since 2020', 'live', '<img src="assets/dee-records.webp" alt="" width="48" height="48" style="object-fit:contain">',
     'Our record label: song review, distribution, playlist pitching, promotion and artist services for independent artists.',
     'dee-records.html', 'https://deerecords.com.ng'),
    ('pay', 'TURBO Pay', 'Live', 'live', '<span class="ptile" style="background:rgba(226,192,107,.16);color:#f3dc9a">' + ic(ICONS['wallet'], 26) + '</span>',
     'Payments in and payouts out. Bank transfer or card, instant withdrawals to any Nigerian bank, processed securely by Flutterwave.',
     'turbo-pay.html', ''),
    ('os', 'TURBO OS', 'Live', 'live', '<span class="ptile" style="background:rgba(43,108,255,.2);color:#59d1ff">' + ic(ICONS['grid'], 26) + '</span>',
     'The engine every TURBO product runs on. Accounts, listens, fraud checks, alerts and payments, shared by every app.',
     'turbo-os.html', ''),
    ('ai', 'TURBO AI', 'Helper live', 'live', '<span class="ptile" style="background:rgba(89,209,255,.16);color:#9fe6ff">' + ic(ICONS['spark'], 26) + '</span>',
     'The TURBO AI helper answers questions about songs, earnings and payments straight away. More is being built.',
     'turbo-ai.html', ''),
    ('store', 'TURBO Store', 'Coming soon', 'soon', '<span class="ptile" style="background:rgba(226,192,107,.16);color:#f3dc9a">' + ic(ICONS['bag'], 26) + '</span>',
     'One place to find every TURBO app and service, from Riseroom to DEE RECORDS, with TURBO Pay built in.',
     'turbo-store.html', ''),
]

NAV = [('riseroom.html', 'Riseroom'), ('dee-records.html', 'DEE RECORDS'), ('turbo-pay.html', 'TURBO Pay'),
       ('turbo-os.html', 'TURBO OS'), ('turbo-ai.html', 'TURBO AI'), ('turbo-store.html', 'TURBO Store')]

def head(title, desc, path, og_title=None):
    canon = 'https://turbocore.com.ng/' + path
    return '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>%s</title>
<meta name="description" content="%s">
<meta name="theme-color" content="#071226">
<link rel="canonical" href="%s">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TURBO TECHNOLOGIES">
<meta property="og:title" content="%s">
<meta property="og:description" content="%s">
<meta property="og:url" content="%s">
<meta property="og:image" content="https://turbocore.com.ng/assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@turbocore00">
<link rel="icon" href="assets/favicon-32.png" sizes="32x32">
<link rel="icon" href="assets/turbo-mark.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/site.css?v=1">
</head>
<body>
''' % (html.escape(title), html.escape(desc), canon, html.escape(og_title or title), html.escape(desc), canon)

def header(active=''):
    links = ''.join('<a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if h == active else '', n) for h, n in NAV)
    return '''<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
  <a class="brand" href="./" aria-label="TURBO TECHNOLOGIES home">%s<span>TURBO<small>TECHNOLOGIES</small></span></a>
  <nav class="nav" aria-label="Main">%s</nav>
  <a class="btn blue sm" href="#contact">Contact us</a>
</div>
<nav class="subnav" aria-label="Products">%s</nav>
</header>
<main id="main">
''' % (mark('hd', 34), links, links)

def contact_block():
    return '''<section class="s contact" id="contact"><div class="wrap">
  <div class="cbox">
    <div>
      <h2>Talk to TURBO</h2>
      <p class="intro">Partnerships, investment, press or a product idea. Send us a message and the TURBO team will get back to you.</p>
    </div>
    <div class="cactions">
      <a class="wabig" href="%s?text=%s" target="_blank" rel="noopener">%s<span><b>Chat on WhatsApp</b><small>%s</small></span></a>
      <div class="socials" style="margin-top:14px"><a href="%s" target="_blank" rel="noopener">X @turbocore00</a><a href="%s" target="_blank" rel="noopener">Instagram @turbocore.ng</a><a href="%s" target="_blank" rel="noopener">Telegram</a></div>
    </div>
  </div>
</div></section>
''' % (WA, html.escape('Hello TURBO, I would like to talk about'), WA_IC, WA_NUM, X_URL, IG_URL, TG_URL)

def footer():
    return '''</main>
<footer><div class="wrap">
  <div class="fgrid">
    <div class="fbrand"><a class="brand" href="./" aria-label="TURBO TECHNOLOGIES home">%s<span>TURBO<small>TECHNOLOGIES</small></span></a>
      <p>A Nigerian technology group building Riseroom, DEE RECORDS, TURBO Pay, TURBO OS, TURBO AI and the coming TURBO Store. Lagos, Nigeria.</p>
      <p class="fw">%sAll payments are processed securely by Flutterwave.</p></div>
    <div><h4>Companies</h4><a href="riseroom.html">Riseroom</a><a href="dee-records.html">DEE RECORDS</a><a href="https://riseroom.com.ng" rel="noopener">riseroom.com.ng</a><a href="https://deerecords.com.ng" rel="noopener">deerecords.com.ng</a></div>
    <div><h4>Products</h4><a href="turbo-pay.html">TURBO Pay</a><a href="turbo-os.html">TURBO OS</a><a href="turbo-ai.html">TURBO AI</a><a href="turbo-store.html">TURBO Store</a></div>
    <div><h4>Contact</h4><a class="fwa" href="%s" target="_blank" rel="noopener"><b>WhatsApp %s</b></a><a href="%s" target="_blank" rel="noopener">X @turbocore00</a><a href="%s" target="_blank" rel="noopener">Instagram @turbocore.ng</a></div>
  </div>
  <p class="copy">© 2026 TURBO TECHNOLOGIES. All rights reserved.</p>
</div></footer>
</body>
</html>
''' % (mark('ft', 34), SHIELD, WA, WA_NUM, X_URL, IG_URL)

def page(fn, title, desc, path, body, active=''):
    open(os.path.join(OUT, fn), 'w', encoding='utf8').write(head(title, desc, path) + header(active) + body + footer())

def more_from(exclude):
    cards = ''
    for slug, name, st, scls, logo, line, href, ext in PRODUCTS:
        if href == exclude: continue
        cards += '<a class="mcard" href="%s"><span class="plogo">%s</span><span><b>%s</b><small>%s</small></span></a>' % (href, logo, name, st)
    return '<section class="s more"><div class="wrap"><h2>More from TURBO</h2><div class="mgrid">%s</div></div></section>' % cards

def phero(name, kicker_status, scls, h1, lede, ctas, visual, logo_html=''):
    return '''<section class="hero phero"><div class="wrap">
  <div>
    <p class="crumb"><a href="./">TURBO</a> <span aria-hidden="true">/</span> %s</p>
    <h1>%s</h1>
    <p class="lede">%s</p>
    <p class="status %s">%s</p>
    <div class="ctas">%s</div>
  </div>
  <div class="art">%s</div>
</div></section>
''' % (name, h1, lede, scls, kicker_status, ctas, visual)

# ------------------------------------------------------------------ CSS
CSS = r''':root{--disp:"Bricolage Grotesque",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--body:Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--night:#071226;--deep:#0c1d3a;--panel:#10264a;--panel2:#132b52;--line:rgba(140,185,255,.14);--paper:#f3f0e8;--mute:#a7b3c7;--soft:#c3cddc;--blue:#2b6cff;--blue2:#4d86ff;--ion:#59d1ff;--gold:#e2c06b;--gold2:#f3dc9a;--green:#25d366}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
html,body{margin:0;background:var(--night);color:var(--paper);font:400 17px/1.6 var(--body);-webkit-text-size-adjust:100%}
img,svg{display:block;max-width:100%}
a{color:var(--ion)}
a:focus-visible,button:focus-visible{outline:3px solid var(--ion);outline-offset:3px;border-radius:10px}
h1,h2,h3,h4{font-family:var(--disp);margin:0;letter-spacing:-.025em;line-height:1.04;text-wrap:balance}
p{margin:0}
.wrap{width:min(1140px,100% - 40px);margin:0 auto}
.skip{position:absolute;left:-999px;top:8px;z-index:100;background:var(--paper);color:var(--night);padding:10px 14px;border-radius:10px}
.skip:focus{left:12px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 22px;border-radius:999px;font:700 15.5px var(--body);text-decoration:none;border:0;cursor:pointer;white-space:nowrap;color:var(--paper)}
.btn svg{width:20px;height:20px}
.btn.blue{background:var(--blue);color:#fff;box-shadow:0 14px 30px -14px rgba(43,108,255,.8)}
.btn.blue:hover{background:var(--blue2)}
.btn.line{box-shadow:inset 0 0 0 1.5px rgba(243,240,232,.28)}
.btn.line:hover{box-shadow:inset 0 0 0 1.5px var(--paper)}
.btn.wa{background:var(--green);color:#05210f}
.btn.wa:hover{background:#3ee07a}
.btn.sm{min-height:42px;padding:0 16px;font-size:14.5px}

/* header */
.top{position:sticky;top:0;z-index:30;background:rgba(7,18,38,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:18px;height:68px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--paper)}
.brand svg{width:34px;height:34px}
.brand span{display:flex;flex-direction:column;font:800 19px/1 var(--disp);letter-spacing:-.01em}
.brand small{font:700 9.5px/1.4 var(--body);letter-spacing:.22em;color:var(--mute);margin-top:3px}
.nav{display:flex;gap:22px}
.nav a,.subnav a{color:var(--mute);text-decoration:none;font-weight:600;font-size:14.5px}
.nav a:hover,.nav a[aria-current],.subnav a[aria-current]{color:var(--paper)}
.subnav{display:none}

/* hero */
.hero{position:relative;padding:64px 0 40px;overflow:hidden}
.hero::before{content:"";position:absolute;right:-12%;top:-30%;width:820px;height:820px;background:radial-gradient(closest-side,rgba(43,108,255,.26),transparent 70%);pointer-events:none}
.hero::after{content:"";position:absolute;left:-14%;bottom:-40%;width:620px;height:620px;background:radial-gradient(closest-side,rgba(89,209,255,.08),transparent 70%);pointer-events:none}
.hero .wrap{position:relative;z-index:1;display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center}
.hero h1{font-size:clamp(38px,5vw,64px);font-weight:800;letter-spacing:-.03em}
.lede{margin-top:18px;font-size:clamp(17px,1.35vw,19px);color:#cfd8e6;max-width:34em}
.ctas{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}
.crumb{font-size:14px;color:var(--mute);margin-bottom:14px}
.crumb a{color:var(--mute);text-decoration:none}
.crumb a:hover{color:var(--paper)}
.status{display:inline-flex;align-items:center;gap:8px;margin-top:22px;padding:6px 12px;border-radius:999px;font-size:13.5px;font-weight:700}
.status::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.status.live{color:#7fe0a8;background:rgba(37,211,102,.1);box-shadow:inset 0 0 0 1px rgba(127,224,168,.3)}
.status.soon{color:var(--gold2);background:rgba(226,192,107,.1);box-shadow:inset 0 0 0 1px rgba(226,192,107,.35)}

/* hero art */
.stack{position:relative;height:clamp(420px,44vw,540px)}
.stack .phone{position:absolute;width:clamp(180px,18vw,236px)}
.stack .p1{left:6%;top:4%;transform:rotate(-6deg)}
.stack .p2{right:6%;bottom:0;transform:rotate(5deg)}
.stack .badge{position:absolute;left:50%;top:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:28px;box-shadow:0 30px 60px -20px rgba(0,0,0,.9),0 0 0 6px rgba(7,18,38,.9);z-index:3}
.stack .badge svg{width:96px;height:96px}
.phone{aspect-ratio:1170/2532;border-radius:38px;padding:8px;background:linear-gradient(160deg,#2a3c5e,#0b1529 60%);box-shadow:0 40px 80px -36px rgba(0,0,0,.95),inset 0 0 0 1px rgba(255,255,255,.08),0 0 60px -12px rgba(43,108,255,.35)}
.phone img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:31px}
.solo .phone{width:min(290px,72vw);margin:0 auto}
.bigmark{width:min(300px,64vw);margin:0 auto;filter:drop-shadow(0 30px 60px rgba(43,108,255,.45))}
.bigmark svg,.bigmark img{width:100%;height:auto}
.bigmark img{border-radius:24%}

/* sections */
section.s{padding:80px 0}
.alt{background:var(--deep);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.s h2{font-size:clamp(28px,3.3vw,42px);font-weight:800;max-width:18em}
.intro{margin-top:12px;color:var(--soft);font-size:17px;max-width:38em}

/* products */
.plist{margin-top:40px;display:grid;gap:0}
.prow{display:grid;grid-template-columns:56px 1fr auto;gap:18px 22px;align-items:center;padding:22px 0;border-top:1px solid var(--line)}
.prow:last-child{border-bottom:1px solid var(--line)}
.plogo{width:48px;height:48px;border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#0f2242}
.plogo img,.plogo > svg{width:48px;height:48px}
.ptile{width:48px;height:48px;display:flex;align-items:center;justify-content:center;border-radius:14px}
.prow h3{font-size:22px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.prow p{margin-top:6px;color:var(--soft);font-size:16px;max-width:44em}
.chip{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font:700 12.5px var(--body);letter-spacing:0}
.chip.live{color:#7fe0a8;background:rgba(37,211,102,.1)}
.chip.soon{color:var(--gold2);background:rgba(226,192,107,.12)}
.pacts{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.pacts a{font-weight:700;font-size:14.5px;text-decoration:none;padding:9px 14px;border-radius:999px;box-shadow:inset 0 0 0 1.5px rgba(89,209,255,.35)}
.pacts a:hover{box-shadow:inset 0 0 0 1.5px var(--ion)}

/* flow */
.flow{margin-top:44px;display:grid;grid-template-columns:repeat(5,1fr)}
.node{padding:20px 18px;border-radius:20px;background:var(--panel);box-shadow:inset 0 0 0 1px var(--line);position:relative}
.node + .node{margin-left:26px}
.node + .node::before{content:"";position:absolute;left:-26px;top:50%;width:26px;height:2px;background:linear-gradient(90deg,var(--line),var(--ion))}
.node b{display:block;font:800 17px var(--disp)}
.node p{margin-top:8px;font-size:14.5px;color:#b9c5d8;line-height:1.5}
.node.os{box-shadow:inset 0 0 0 1.5px rgba(89,209,255,.55)}
.node.pay{box-shadow:inset 0 0 0 1.5px rgba(226,192,107,.55)}

/* features */
.feats{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:40px}
.feat{padding:24px;border-radius:22px;background:linear-gradient(180deg,var(--panel2),var(--panel));box-shadow:inset 0 0 0 1px var(--line)}
.fi{display:inline-flex;width:42px;height:42px;border-radius:12px;align-items:center;justify-content:center;background:rgba(43,108,255,.16);color:var(--ion);margin-bottom:16px}
.feats.gold .fi{background:rgba(226,192,107,.14);color:var(--gold2)}
.feat h3{font-size:19px}
.feat p{margin-top:8px;color:var(--soft);font-size:15.5px;line-height:1.55}
.tag{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:999px;font:700 12px var(--body);vertical-align:middle}
.tag.live{color:#7fe0a8;background:rgba(37,211,102,.1)}
.tag.soon{color:var(--gold2);background:rgba(226,192,107,.12)}

/* steps (real sequences only) */
.steps{list-style:none;counter-reset:st;margin:40px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:0}
.steps li{counter-increment:st;position:relative;padding:0 24px 0 0}
.steps li + li{padding-left:24px;border-left:1px solid var(--line)}
.steps li::before{content:counter(st);display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:var(--blue);color:#fff;font:800 16px var(--disp);margin-bottom:16px}
.steps h3{font-size:19px}
.steps p{margin-top:8px;color:var(--soft);font-size:15.5px}
.steps.three{grid-template-columns:repeat(3,1fr)}

/* screens */
.screens{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(16px,3vw,40px);margin-top:44px;align-items:start}
.screens figure{margin:0}
.screens .phone{width:100%;max-width:260px}
.screens figure:nth-child(2){margin-top:44px}
.screens figcaption{margin-top:16px;max-width:260px}
.screens figcaption b{display:block;font-size:17px}
.screens figcaption span{display:block;margin-top:4px;color:var(--mute);font-size:14.5px;line-height:1.5}

/* notes */
.note{margin-top:32px;display:flex;gap:10px;align-items:flex-start;padding:16px 20px;border-radius:18px;background:rgba(37,211,102,.07);box-shadow:inset 0 0 0 1px rgba(127,224,168,.25);color:#cfe9d9;font-size:15.5px;max-width:54em}
.note svg{flex:0 0 18px;margin-top:3px;color:#7fe0a8}
.note.warn{background:rgba(226,192,107,.07);box-shadow:inset 0 0 0 1px rgba(226,192,107,.28);color:#e7dcc0}
.note.warn svg{color:var(--gold2)}

/* chat demo (TURBO AI) */
.chat{max-width:440px;margin:0 auto;padding:18px;border-radius:26px;background:var(--panel);box-shadow:inset 0 0 0 1px var(--line),0 40px 80px -40px rgba(0,0,0,.9)}
.chat .who{display:flex;align-items:center;gap:10px;font:800 15px var(--disp);padding-bottom:12px;border-bottom:1px solid var(--line);margin-bottom:14px}
.chat .who svg{width:28px;height:28px}
.msg{max-width:86%;padding:11px 14px;border-radius:16px;font-size:15px;line-height:1.5;margin-top:10px}
.msg.q{margin-left:auto;background:var(--blue);color:#fff;border-bottom-right-radius:6px}
.msg.a{background:#0b1d3b;color:#dbe4f3;border-bottom-left-radius:6px}
.chat small{display:block;margin-top:14px;color:var(--mute);font-size:12.5px;text-align:center}

/* roadmap */
.road{margin-top:40px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.road div{padding:22px;border-radius:20px;background:var(--panel);box-shadow:inset 0 0 0 1px var(--line)}
.road b{font:800 13px var(--body);letter-spacing:.04em;color:var(--ion)}
.road p{margin-top:8px;color:var(--soft);font-size:15.5px}

/* contact */
.contact{padding:72px 0}
.cbox{display:grid;grid-template-columns:1.1fr .9fr;gap:32px;align-items:center;padding:clamp(24px,4vw,44px);border-radius:28px;background:radial-gradient(120% 140% at 100% 0%,rgba(43,108,255,.22),transparent 60%),var(--panel);box-shadow:inset 0 0 0 1px var(--line)}
.wabig{display:flex;align-items:center;gap:14px;padding:18px 20px;border-radius:20px;background:var(--green);color:#05210f;text-decoration:none;box-shadow:0 18px 36px -18px rgba(37,211,102,.8)}
.wabig svg{width:32px;height:32px;flex:0 0 32px}
.wabig b{display:block;font:800 20px var(--disp)}
.wabig small{font-weight:700;font-size:15px}
.wabig:hover{background:#3ee07a}
.socials{display:flex;flex-wrap:wrap;gap:12px}
.socials a{color:var(--paper);font-weight:700;font-size:15px;text-decoration:none;padding:12px 18px;border-radius:999px;box-shadow:inset 0 0 0 1.5px rgba(89,209,255,.35)}
.socials a:hover{color:var(--paper)}

/* more */
.more h2{font-size:clamp(24px,2.6vw,32px)}
.mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:24px}
.mcard{display:flex;align-items:center;gap:14px;padding:16px;border-radius:18px;background:var(--panel);box-shadow:inset 0 0 0 1px var(--line);text-decoration:none;color:var(--paper)}
.mcard:hover{box-shadow:inset 0 0 0 1px rgba(89,209,255,.5)}
.mcard b{display:block;font-size:16px}
.mcard small{color:var(--mute);font-size:13.5px}

/* footer */
footer{padding:52px 0 40px;border-top:1px solid var(--line);color:var(--mute);font-size:14.5px}
.fgrid{display:grid;grid-template-columns:1.6fr 1fr 1fr 1.2fr;gap:32px}
.fbrand p{margin-top:14px;max-width:30em;line-height:1.6}
.fw{display:inline-flex;align-items:center;gap:8px;color:#a8d8b8!important;font-weight:600}
footer h4{font:700 14px var(--body);color:var(--paper);margin-bottom:12px;letter-spacing:0}
footer .fgrid > div:not(.fbrand) a{display:block;color:var(--soft);text-decoration:none;margin-top:8px}
footer a:hover{color:var(--paper)!important}
footer .fwa b{color:#7fe0a8}
.copy{margin-top:36px;padding-top:20px;border-top:1px solid var(--line);font-size:13.5px}

@media (max-width:1060px){
  .nav{display:none}
  .subnav{display:flex;gap:18px;overflow-x:auto;padding:10px 20px 12px;border-top:1px solid var(--line);scrollbar-width:none}
  .subnav::-webkit-scrollbar{display:none}
  .subnav a{flex:0 0 auto}
  .flow{grid-template-columns:1fr}
  .node + .node{margin:22px 0 0}
  .node + .node::before{left:50%;top:-22px;width:2px;height:22px;background:linear-gradient(180deg,var(--line),var(--ion))}
}
@media (max-width:900px){
  .hero .wrap,.cbox{grid-template-columns:1fr}
  .hero{padding-top:44px}
  .feats,.road{grid-template-columns:1fr 1fr}
  .steps,.steps.three{grid-template-columns:1fr;gap:28px}
  .steps li + li{padding-left:0;border-left:0;padding-top:28px;border-top:1px solid var(--line)}
  .fgrid{grid-template-columns:1fr 1fr}
  .fbrand{grid-column:1/-1}
  .prow{grid-template-columns:48px 1fr}
  .pacts{grid-column:1/-1;justify-content:flex-start}
}
/* iPad and open foldables: two columns where they fit */
@media (min-width:740px) and (max-width:900px){
  .hero .wrap{grid-template-columns:1.05fr .95fr;gap:24px}
  .stack{height:440px}
  .stack .phone{width:clamp(168px,22vw,198px)}
  .steps,.steps.three{grid-template-columns:repeat(2,1fr);gap:28px 0}
  .steps.three{grid-template-columns:repeat(3,1fr);gap:0}
  .steps li + li{padding:0 0 0 20px;border-top:0;border-left:1px solid var(--line)}
  .steps:not(.three) li:nth-child(3){padding-left:0;border-left:0}
}
@media (max-width:620px){
  body{font-size:16px}
  section.s{padding:64px 0}
  .feats,.road{grid-template-columns:1fr}
  .screens{grid-template-columns:1fr 1fr}
  .screens figure:nth-child(2){margin-top:0}
  .screens figure:nth-child(3){grid-column:1/-1;justify-self:center}
  .top .btn.wa span{display:none}
  .top .btn.wa{width:42px;padding:0}
  .ctas .btn{flex:1 1 100%}
  .stack{height:400px}
  .stack .phone{width:170px}
  .stack .p1{left:2%}
  .stack .p2{right:2%}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}html{scroll-behavior:auto}}
'''
open(os.path.join(OUT, 'assets/site.css'), 'w', encoding='utf8').write(CSS)

# ------------------------------------------------------------------ INDEX
rows = ''
for slug, name, st, scls, logo, line, href, ext in PRODUCTS:
    acts = '<a href="%s">Explore %s</a>' % (href, name)
    if ext: acts += '<a href="%s" rel="noopener">%s</a>' % (ext, ext.replace('https://', ''))
    rows += ('<div class="prow"><span class="plogo">%s</span><div><h3>%s<span class="chip %s">%s</span></h3><p>%s</p></div><div class="pacts">%s</div></div>'
             % (logo, name, scls, st, line, acts))

index_body = '''<section class="hero"><div class="wrap">
  <div>
    <h1>The technology behind Riseroom and DEE RECORDS.</h1>
    <p class="lede">TURBO TECHNOLOGIES is a Nigerian technology group. TURBO OS runs our apps, TURBO Pay moves the money, and TURBO AI answers questions. Everything we make works together, and the TURBO Store is coming next.</p>
    <div class="ctas"><a class="btn blue" href="#products">See what we make</a><a class="btn line" href="#contact">Talk to TURBO</a></div>
  </div>
  <div class="art"><div class="stack" aria-hidden="true">''' + phone('earn', '', 'p1', False) + phone('wallet', '', 'p2', False) + '<span class="badge">' + mark('hb') + '''</span></div></div>
</div></section>

<section class="s alt" id="products"><div class="wrap">
  <h2>What we make</h2>
  <p class="intro">Two companies, three products and a store on the way. Each one stands on its own, and each one shares the same engine, payments and support.</p>
  <div class="plist">''' + rows + '''</div>
</div></section>

<section class="s" id="how"><div class="wrap">
  <h2>How it all connects</h2>
  <p class="intro">When a Riseroom member withdraws or a DEE RECORDS artist pays for a service, the money moves through the same TURBO systems, in this order.</p>
  <div class="flow" aria-label="How money moves through TURBO">
    <div class="node"><b>Riseroom and DEE RECORDS</b><p>Where people listen, earn, submit songs and pay for services.</p></div>
    <div class="node os"><b>TURBO OS</b><p>Checks the account, counts real listens and stops bots.</p></div>
    <div class="node pay"><b>TURBO Pay</b><p>Takes the payment or checks the PIN for a withdrawal.</p></div>
    <div class="node"><b>Flutterwave</b><p>Processes every payment and transfer securely.</p></div>
    <div class="node"><b>Your bank</b><p>OPay, PalmPay, Moniepoint, GTBank or any Nigerian bank.</p></div>
  </div>
  <p class="note">''' + SHIELD + '''<span>All payments across Riseroom, DEE RECORDS and TURBO Pay are processed securely by Flutterwave. TURBO never sees your card details.</span></p>
</div></section>

<section class="s alt" id="live"><div class="wrap">
  <h2>See TURBO at work in Riseroom</h2>
  <p class="intro">Riseroom is where TURBO OS and TURBO Pay run every day. These are real screens from the app.</p>
  <div class="screens">
    <figure>''' + phone('earn', 'Listen and Earn in Riseroom') + '''<figcaption><b>TURBO OS counts the listen</b><span>A song pays ₦10 only after 60 real seconds of play.</span></figcaption></figure>
    <figure>''' + phone('wallet', 'Riseroom wallet powered by TURBO Pay') + '''<figcaption><b>TURBO Pay holds the balance</b><span>Earnings and added money, each with a receipt.</span></figcaption></figure>
    <figure>''' + phone('home', 'Riseroom home screen') + '''<figcaption><b>Withdraw in minutes</b><span>A 4-digit TURBO Pay PIN, then the money goes to the bank.</span></figcaption></figure>
  </div>
  <div class="ctas"><a class="btn blue" href="https://riseroom.com.ng" rel="noopener">Try Riseroom</a><a class="btn line" href="turbo-pay.html">How TURBO Pay works</a></div>
</div></section>
''' + contact_block()

page('index.html', 'TURBO TECHNOLOGIES: the technology behind Riseroom and DEE RECORDS',
     'TURBO TECHNOLOGIES is the Nigerian tech group behind Riseroom, DEE RECORDS, TURBO Pay, TURBO OS and TURBO AI. The TURBO Store is coming soon.',
     '', index_body)

# ------------------------------------------------------------------ TURBO PAY
pay_body = phero('TURBO Pay', 'Live on Riseroom and DEE RECORDS', 'live',
    'Pay in seconds. Get paid in minutes.',
    'TURBO Pay is the money system of the TURBO group. It takes every payment on Riseroom and DEE RECORDS, and it sends Riseroom members their earnings straight to their bank. Every payment is processed securely by Flutterwave.',
    '<a class="btn blue" href="https://riseroom.com.ng/pay" rel="noopener">Pay on Riseroom</a><a class="btn line" href="#contact">Talk to us</a>',
    '<div class="solo">' + phone('wallet', 'A Riseroom wallet powered by TURBO Pay', '', False) + '</div>') + '''
<section class="s alt"><div class="wrap">
  <h2>Paying with TURBO Pay</h2>
  <p class="intro">For songs, services, promotions, gift cards and pay links. No receipts to upload and nothing to screenshot.</p>
  ''' + feats([
    ('bank', 'One-time account number', 'Each payment gets its own account number. Send the exact amount by bank transfer and it confirms by itself.'),
    ('card', 'Card payments', 'Prefer a card? Pay on the secure Flutterwave page. TURBO never sees your card details.'),
    ('bolt', 'Confirms on its own', 'The page updates the moment your transfer lands. There is nothing to send us.'),
    ('link', 'Pay links for WhatsApp', 'Send someone a link and they pay any amount from their phone, with no account needed.'),
    ('mail', 'Receipts by email and in the wallet', 'Every confirmed payment sends a receipt with the right brand, Riseroom or DEE RECORDS.'),
    ('eye', 'Clear totals', 'The price and any service fee are shown before anyone pays.'),
  ]) + '''
</div></section>

<section class="s"><div class="wrap">
  <h2>Getting paid with TURBO Pay</h2>
  <p class="intro">When a Riseroom member withdraws, TURBO Pay checks the request, sends the transfer and confirms it with the bank, without anyone pressing a button.</p>
  ''' + feats([
    ('bolt', 'Instant bank withdrawals', 'Earnings go to OPay, PalmPay, Moniepoint, GTBank or any Nigerian bank, usually within minutes.'),
    ('lock', 'TURBO Pay PIN', 'Every withdrawal needs the member\'s own 4-digit PIN, typed on an in-app number pad.'),
    ('check', 'Account name check', 'TURBO Pay confirms the account name with the bank before any money leaves.'),
    ('radar', 'Confirmed with the bank', 'Every few minutes it checks each transfer arrived. A failed one goes back for review, and the member is told.'),
    ('shield', 'Safety holds', 'Flagged or shared accounts wait for a human check, and a daily limit caps instant payouts.'),
    ('wallet', 'Wallet, airtime and gift cards', 'Members add money, buy airtime and send gift cards, all from one wallet with a receipt for each.'),
  ], 'gold') + '''
  <p class="note">''' + SHIELD + '''<span>Every payment and every withdrawal is processed securely by Flutterwave.</span></p>
</div></section>

<section class="s alt"><div class="wrap">
  <h2>How paying works</h2>
  ''' + steps([
    ('Choose what you are paying for', 'A song submission, a service, a promotion, a gift card or a pay link.'),
    ('Pick transfer or card', 'Transfer shows a one-time account number. Card opens the secure Flutterwave page.'),
    ('Send the exact amount', 'Copy the number and amount into your bank app.'),
    ('Done', 'It confirms by itself and your receipt arrives by email.'),
  ]) + '''
  <p class="note warn">''' + ic(ICONS['eye'], 18) + '''<span>Always send the exact amount shown. A transfer for a different amount is sent back to you by the bank.</span></p>
</div></section>
''' + contact_block() + more_from('turbo-pay.html')
page('turbo-pay.html', 'TURBO Pay | TURBO TECHNOLOGIES',
     'TURBO Pay: pay by bank transfer or card, and get instant withdrawals to any Nigerian bank. Processed securely by Flutterwave.',
     'turbo-pay', pay_body, 'turbo-pay.html')

# ------------------------------------------------------------------ TURBO OS
os_body = phero('TURBO OS', 'Powering every TURBO product', 'live',
    'The engine under everything we make.',
    'TURBO OS is where all TURBO development happens. Riseroom, DEE RECORDS, TURBO Pay and TURBO AI are built and run on it, so every product shares the same accounts, payments, safety checks and alerts from day one.',
    '<a class="btn blue" href="#inside">See what it does</a><a class="btn line" href="#contact">Build with TURBO</a>',
    '<div class="bigmark">' + mark('om') + '</div>') + '''
<section class="s alt" id="inside"><div class="wrap">
  <h2>What TURBO OS does inside Riseroom</h2>
  <p class="intro">You can't see TURBO OS, but every Riseroom member uses it. These are the jobs it does all day.</p>
  ''' + feats([
    ('clock', 'Counts real listens', 'A song pays only after 60 seconds of real play, once per song per day.'),
    ('shield', 'Stops bots and farms', 'It spots repeat accounts, listen swapping and shared bank accounts before they can withdraw.'),
    ('refresh', 'Remembers where you stopped', 'Close the app or reload the page, and Riseroom opens on the same screen.'),
    ('signal', 'Light on data', 'Only the 60 seconds needed are downloaded, so Riseroom works on any network.'),
    ('list', 'Tasks and rewards', 'Daily and one-time tasks, referrals and the Song of the Day, checked and paid automatically.'),
    ('bell', 'Emails and alerts', 'Withdrawal day reminders, receipts and approvals, sent with the right brand.'),
  ]) + '''
</div></section>

<section class="s"><div class="wrap">
  <h2>Running today, and coming next</h2>
  <p class="intro">Every TURBO product starts with the same working parts. Some are live now, and some are being built.</p>
  ''' + feats([
    ('grid', 'One shared engine <span class="tag live">Live</span>', 'Riseroom and DEE RECORDS already run on one shared TURBO OS system.'),
    ('wallet', 'TURBO Pay built in <span class="tag live">Live</span>', 'Every TURBO product can take payments and send payouts with TURBO Pay from the start.'),
    ('chat', 'TURBO AI built in <span class="tag live">Live</span>', 'The TURBO AI helper can answer questions inside any TURBO product.'),
    ('wallet', 'One wallet <span class="tag live">Live on Riseroom</span>', 'Earnings and added money in one wallet. More TURBO products will join it.'),
    ('user', 'One TURBO account <span class="tag soon">Planned</span>', 'Sign in once and use every TURBO product.'),
    ('bag', 'TURBO Store <span class="tag soon">Coming soon</span>', 'Every TURBO app and service in one place, with TURBO Pay built in.'),
  ]) + '''
</div></section>

<section class="s alt"><div class="wrap">
  <h2>How a TURBO product is built</h2>
  ''' + steps([
    ('Build', 'It is developed on TURBO OS by the TURBO team.'),
    ('Connect', 'It gets accounts, TURBO Pay, TURBO AI, emails and alerts straight away.'),
    ('Launch', 'It goes live faster and works with every other TURBO product.'),
  ]).replace('class="steps"', 'class="steps three"') + '''
  <p class="note warn">''' + ic(ICONS['eye'], 18) + '''<span>Features marked Planned or Coming soon may change as we build them.</span></p>
</div></section>
''' + contact_block() + more_from('turbo-os.html')
page('turbo-os.html', 'TURBO OS | TURBO TECHNOLOGIES',
     'TURBO OS is the engine every TURBO product runs on: Riseroom, DEE RECORDS, TURBO Pay and TURBO AI share its accounts, payments, safety checks and alerts.',
     'turbo-os', os_body, 'turbo-os.html')

# ------------------------------------------------------------------ TURBO AI
chat = '''<div class="chat" aria-label="Example conversation with the TURBO AI helper">
  <div class="who">''' + mark('ac') + '''TURBO AI helper</div>
  <p class="msg q">How do I withdraw my earnings?</p>
  <p class="msg a">Open Wallet, tap Withdraw and enter your TURBO Pay PIN. TURBO Pay sends it to your bank, usually within minutes. It's free on Tuesday and Friday, apart from the ₦50 charge.</p>
  <p class="msg q">When does a listen count?</p>
  <p class="msg a">After 60 seconds of play with Riseroom open. Each counted song adds ₦10 to your wallet, up to 5 songs a day.</p>
  <small>Example conversation</small>
</div>'''
ai_body = phero('TURBO AI', 'AI helper live', 'live',
    'Answers, straight away.',
    'TURBO AI is the intelligence layer of the TURBO group. Its first piece, the TURBO AI helper, already answers questions for Riseroom and DEE RECORDS users. The rest is being built now.',
    '<a class="btn blue" href="https://riseroom.com.ng" rel="noopener">Ask on Riseroom</a><a class="btn line" href="#contact">Work with us</a>',
    chat) + '''
<section class="s alt"><div class="wrap">
  <h2>What TURBO AI does, and what's coming</h2>
  <p class="intro">It starts with help that answers any time of day, then grows into tools for artists, members and our own team.</p>
  ''' + feats([
    ('chat', 'TURBO AI helper <span class="tag live">Live</span>', 'Answers questions about submitting, Listen &amp; Earn, payments and withdrawals, any time, on Riseroom and Telegram.'),
    ('user', 'Help that knows your account <span class="tag soon">Planned</span>', 'With your permission, answers about your own songs, earnings and payments.'),
    ('pen', 'Tools for artists <span class="tag soon">Planned</span>', 'Ideas for release plans, captions and promotion, written for your music.'),
    ('shield', 'Safer platforms <span class="tag soon">Planned</span>', 'Spotting fake accounts and fake proof, so earnings stay fair for honest members.'),
    ('bolt', 'Faster for our team <span class="tag soon">Planned</span>', 'Quicker reviews and support, so the group can grow without slowing down.'),
    ('grid', 'Inside every TURBO product <span class="tag soon">Planned</span>', 'The same helper in Riseroom, DEE RECORDS and the TURBO Store.'),
  ]) + '''
</div></section>

<section class="s"><div class="wrap">
  <h2>Where TURBO AI is going</h2>
  <div class="road"><div><b>Now</b><p>The TURBO AI helper answers questions on Riseroom and Telegram.</p></div><div><b>Next</b><p>Help that understands your account, with your permission.</p></div><div><b>Then</b><p>AI inside every TURBO product, including the TURBO Store.</p></div></div>
  <p class="note warn">''' + ic(ICONS['eye'], 18) + '''<span>Planned features may change as we build them.</span></p>
</div></section>
''' + contact_block() + more_from('turbo-ai.html')
page('turbo-ai.html', 'TURBO AI | TURBO TECHNOLOGIES',
     'TURBO AI brings intelligence to every TURBO product, starting with the TURBO AI helper that answers questions on Riseroom, DEE RECORDS and Telegram.',
     'turbo-ai', ai_body, 'turbo-ai.html')

# ------------------------------------------------------------------ TURBO STORE
store_body = phero('TURBO Store', 'Coming soon', 'soon',
    'Every TURBO app and service, in one place.',
    'The TURBO Store is coming. It will bring Riseroom, DEE RECORDS services and future TURBO apps together in one home, with TURBO Pay built in, so you can find, pay for and use everything TURBO makes from one place.',
    '<a class="btn blue" href="https://t.me/riseroom" target="_blank" rel="noopener">Hear first on Telegram</a><a class="btn line" href="#contact">Talk to us</a>',
    '<div class="bigmark">' + mark('sm') + '</div>') + '''
<section class="s alt"><div class="wrap">
  <h2>What the TURBO Store is for</h2>
  <p class="intro">One place for everything TURBO makes. Here is what we are building it to do.</p>
  ''' + feats([
    ('grid', 'Every TURBO app together', 'Riseroom, DEE RECORDS and every new TURBO app, easy to find and open.'),
    ('ticket', 'DEE RECORDS services', 'Distribution, song review, playlist pitching and promotion, ready to order.'),
    ('wallet', 'TURBO Pay built in', 'Pay by bank transfer or card, processed securely by Flutterwave, with a receipt for every order.'),
    ('gift', 'Gift cards and credit', 'Send Riseroom credit to a friend, or spend your own, in a few taps.'),
    ('user', 'One TURBO account', 'Sign in once and use everything in the store.'),
    ('chat', 'Help from TURBO AI', 'Ask the TURBO AI helper about any app or service before you buy.'),
  ]) + '''
  <p class="note warn">''' + ic(ICONS['eye'], 18) + '''<span>The TURBO Store is coming soon. What it includes may change as we build it. Join us on Telegram to hear the moment it opens.</span></p>
</div></section>
''' + contact_block() + more_from('turbo-store.html')
page('turbo-store.html', 'TURBO Store (coming soon) | TURBO TECHNOLOGIES',
     'The TURBO Store is coming soon: every TURBO app and service in one place, with TURBO Pay built in and payments processed securely by Flutterwave.',
     'turbo-store', store_body, 'turbo-store.html')

# ------------------------------------------------------------------ RISEROOM
rr_body = phero('Riseroom', 'Live at riseroom.com.ng', 'live',
    'Play a new song for 60 seconds. Get paid ₦10.',
    'Riseroom is the TURBO music app. Nigerian artists find real listeners, and music lovers get paid to discover them. It runs on TURBO OS, and members withdraw to their bank in minutes with TURBO Pay.',
    '<a class="btn blue" href="https://riseroom.com.ng" rel="noopener">Open riseroom.com.ng</a><a class="btn line" href="https://riseroom.com.ng/promote" rel="noopener">Promote a song</a>',
    '<div class="solo">' + phone('earn', 'The Listen and Earn screen in Riseroom', '', False) + '</div>') + '''
<section class="s alt"><div class="wrap">
  <h2>What people do on Riseroom</h2>
  <p class="intro">One app for artists and the people who listen to them. Services are handled by DEE RECORDS.</p>
  ''' + feats([
    ('music', 'Listen &amp; Earn', '₦10 for every new song played for 60 seconds, up to 5 songs a day. Tasks and referrals pay extra.'),
    ('bolt', 'Withdraw in minutes', 'From ₦500 to any Nigerian bank with TURBO Pay. Free on Tuesday and Friday, apart from the ₦50 charge.'),
    ('upload', 'Submit a song', 'Artists submit for ₦1,550. DEE RECORDS reviews it before it goes into Listen &amp; Earn.'),
    ('mega', 'Promote a song', 'Members share songs on WhatsApp, X, Instagram, Facebook, Telegram and TikTok, from ₦500. Every share is checked.'),
    ('star', 'Release everywhere', 'Singles, EPs and albums sent to the major stores, from ₦5,000. Artists keep 100% of their rights.'),
    ('gift', 'Gift cards and airtime', 'Send Riseroom credit to a friend, or turn earnings into airtime.'),
  ]) + '''
</div></section>

<section class="s"><div class="wrap">
  <h2>Inside the app</h2>
  <div class="screens">
    <figure>''' + phone('home', 'Riseroom home screen') + '''<figcaption><b>Home</b><span>Balance, today's tasks and new songs at a glance.</span></figcaption></figure>
    <figure>''' + phone('tasks', 'Riseroom tasks') + '''<figcaption><b>Tasks</b><span>Quick jobs that pay extra, checked by the team.</span></figcaption></figure>
    <figure>''' + phone('promote', 'Promote a song in Riseroom') + '''<figcaption><b>Promote</b><span>Real people share your song, and every share is checked.</span></figcaption></figure>
  </div>
  <div class="ctas"><a class="btn blue" href="https://riseroom.com.ng" rel="noopener">Start earning on Riseroom</a></div>
</div></section>
''' + contact_block() + more_from('riseroom.html')
page('riseroom.html', 'Riseroom | TURBO TECHNOLOGIES',
     'Riseroom pays you ₦10 for every new song you play for 60 seconds, and gives artists real listeners. Withdraw in minutes with TURBO Pay.',
     'riseroom', rr_body, 'riseroom.html')

# ------------------------------------------------------------------ DEE RECORDS
dee_body = phero('DEE RECORDS', 'Live since 2020', 'live',
    'The TURBO record label for independent artists.',
    'DEE RECORDS is a CAC-registered record label in Nigeria and the music company of the TURBO group. A real team handles every request, from the first listen to the release, and approved songs reach real listeners on Riseroom.',
    '<a class="btn blue" href="https://deerecords.com.ng" rel="noopener">Visit deerecords.com.ng</a><a class="btn line" href="https://deerecords.com.ng/pricing.html" rel="noopener">See prices</a>',
    '<div class="bigmark"><img src="assets/dee-records.webp" alt="DEE RECORDS logo" width="640" height="833" style="border-radius:0"></div>') + '''
<section class="s alt"><div class="wrap">
  <h2>Everything an independent artist needs</h2>
  <p class="intro">Release, review, promotion and planning, handled by people who listen.</p>
  ''' + feats([
    ('upload', 'Music distribution', 'Release a single, EP or album to Spotify, Apple Music and other stores, with clear requirements and timelines.'),
    ('music', 'Song review', 'A person on the DEE RECORDS team listens to every song before anything goes out.'),
    ('list', 'Playlist pitching', 'Pitch your song to playlists, from one basic pitch to several submissions.'),
    ('mega', 'Music promotion', 'Basic and premium campaigns that introduce your music to more listeners.'),
    ('star', 'Featured artist placement', 'Put your profile and release in front of DEE RECORDS visitors for days or weeks.'),
    ('image', 'Artwork and press', 'Cover art, flyers, press kit (EPK) pages and press release writing.'),
    ('talk', 'Consultation and release planning', 'One-to-one help with releases, audience growth, branding and the music business.'),
    ('ticket', 'Artist passes', 'Monthly and annual passes that take 10% or 30% off DEE RECORDS services.'),
    ('wallet', 'Paid with TURBO Pay', 'Bank transfer or card, processed securely by Flutterwave, with a receipt for every order.'),
  ], 'gold') + '''
</div></section>

<section class="s"><div class="wrap">
  <h2>How a request works</h2>
  ''' + steps([
    ('Pick a service', 'Choose the service and package. The price is shown before checkout.'),
    ('Tell us what you need', 'Fill in a short brief so the team knows exactly what to do.'),
    ('Pay with TURBO Pay', 'Bank transfer that confirms by itself, or card, processed securely by Flutterwave.'),
    ('The team gets to work', 'Every request is tracked by DEE RECORDS until it is done.'),
  ]) + '''
  <p class="note warn">''' + ic(ICONS['eye'], 18) + '''<span>Streams, playlist placement and platform acceptance are never guaranteed. Prices and full terms are on deerecords.com.ng.</span></p>
</div></section>
''' + contact_block() + more_from('dee-records.html')
page('dee-records.html', 'DEE RECORDS | TURBO TECHNOLOGIES',
     'DEE RECORDS is the TURBO record label: distribution, song review, playlist pitching, promotion and artist services for independent artists since 2020.',
     'dee-records', dee_body, 'dee-records.html')

# ------------------------------------------------------------------ 404
nf = '''<section class="hero"><div class="wrap" style="grid-template-columns:1fr">
  <div><h1>This page isn't here.</h1><p class="lede">The link may be old or mistyped. Try the TURBO home page, or contact us and we'll help.</p>
  <div class="ctas"><a class="btn blue" href="./">Go to TURBO home</a><a class="btn line" href="./#contact">Contact us</a></div></div>
</div></section>
'''
h = head('Page not found | TURBO', 'This page could not be found on TURBO TECHNOLOGIES.', '404').replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"', 1).replace('<link rel="canonical" href="https://turbocore.com.ng/404">\n', '')
open(os.path.join(OUT, '404.html'), 'w', encoding='utf8').write(h + header() + nf + footer())

# sitemap
urls = ['', 'riseroom', 'dee-records', 'turbo-pay', 'turbo-os', 'turbo-ai', 'turbo-store']
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(
    '  <url><loc>https://turbocore.com.ng/%s</loc><lastmod>2026-12-05</lastmod></url>\n' % u for u in urls) + '</urlset>\n'
open(os.path.join(OUT, 'sitemap.xml'), 'w', encoding='utf8').write(sm)
print('built')
