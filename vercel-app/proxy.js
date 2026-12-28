import { NextResponse } from "next/server";

// Reimplementasi ../server/pin-gate.js untuk Next.js Edge Middleware (Vercel) -- logic keamanan
// (HMAC session, hash PIN, rate limit percobaan, cek same-origin) DIPERTAHANKAN SAMA PERSIS, cuma
// dipindah dari bentuk {fetch(request,env)} gaya Worker ke middleware.js Next.js supaya bisa
// menggerbangi file statis di public/ (dibangun dari web/ + src/app.jsx, lihat scripts/build-assets.mjs)
// SEBELUM sampai ke CDN Vercel -- perilaku "belum login = tidak bisa lihat apa pun" tetap sama
// seperti paket desktop asli.
const COOKIE = "__Host-wms_session";
const TTL = 8 * 60 * 60;
const WINDOW = 10 * 60 * 1000;
const encoder = new TextEncoder();
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (s) => Uint8Array.from(s.match(/.{2}/g) || [], (b) => parseInt(b, 16));
const secureHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

// Browser bisa mengirim Origin buram pada form POST dari halaman login sebelumnya (no-referrer).
// Fetch Metadata dikontrol browser; hanya nilai same-origin persis yang boleh menutupi Origin yang
// kosong/buram -- sama persis alasan & logika di server/pin-gate.js versi Worker.
function isSameOriginPost(request) {
  const origin = request.headers.get("Origin");
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  if (origin && origin !== "null") return origin === new URL(request.url).origin;
  return site === "same-origin";
}

function respond(body, status = 200, headers = {}) {
  return new NextResponse(body, { status, headers: { ...secureHeaders, ...headers } });
}
function redirectTo(request, to) {
  return NextResponse.redirect(new URL(to, request.url), 303);
}

async function sessionKey(env) {
  return crypto.subtle.importKey("raw", encoder.encode(env.WMS_SESSION_SECRET + ":" + env.WMS_TEST_PIN_HASH), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function validSession(request, env, now) {
  const token = request.cookies.get(COOKIE)?.value || "";
  const match = /^(\d{10,13})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(token);
  if (!match || Number(match[1]) <= now || Number(match[1]) > now + TTL * 1000) return false;
  return crypto.subtle.verify("HMAC", await sessionKey(env), unhex(match[3]), encoder.encode(`${match[1]}.${match[2]}`));
}

function loginPage(message = "") {
  return `<!doctype html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0a1530"><title>Masuk · WMS 38</title><style>*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;font:16px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:#0f172a;background:radial-gradient(ellipse at 100% 100%,#2563eb 0,transparent 45%),radial-gradient(ellipse at 0 0,#12306a 0,transparent 40%),#050814}.card{width:100%;max-width:1000px;min-height:560px;background:#fff;border-radius:28px;padding:16px;display:grid;grid-template-columns:1fr 1.1fr;gap:16px}.hero{border-radius:18px;padding:32px;color:#fff;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;background:radial-gradient(circle at 25% 12%,#2f5b8c 0,transparent 42%),radial-gradient(circle at 80% 100%,#4f46e5 0,transparent 55%),linear-gradient(160deg,#0a1530,#173e8f)}.logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px}.hero small{display:block;font-size:16px;opacity:.9}.hero h2{font-size:38px;line-height:1.15;margin:6px 0 12px;letter-spacing:-1px}.hero p{margin:0;font-size:15px;opacity:.85;max-width:420px}.panel{display:flex;flex-direction:column;justify-content:center;padding:32px 40px}h1{font-size:34px;line-height:1.2;margin:0 0 24px;letter-spacing:-1px}label{display:block;font-weight:600;font-size:15px;margin-bottom:8px}.field{position:relative}input{width:100%;height:52px;border:1px solid #d5dbe5;border-radius:14px;padding:0 52px 0 18px;font-size:20px;letter-spacing:6px;color:#0f172a;background:#fff}input::placeholder{letter-spacing:1px;font-size:15px;color:#94a3b8}input:focus{outline:3px solid #2563eb33;border-color:#2563eb}.eye{position:absolute;right:6px;top:6px;width:40px;height:40px;border:0;border-radius:10px;background:none;color:#64748b;cursor:pointer;display:grid;place-items:center;padding:0}.eye:hover{background:#f1f5f9}.help{color:#64748b;font-size:13px;margin:8px 0 0}.submit{width:100%;height:52px;margin-top:20px;border:0;border-radius:14px;background:#2563eb;color:#fff;font:700 16px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;box-shadow:0 10px 24px #2563eb40}.submit:hover{background:#1d4ed8}.hint{text-align:center;color:#64748b;font-size:14px;margin:16px 0 0}.error{padding:12px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:12px;color:#b91c1c;font-size:14px;margin:0 0 16px}@media(max-width:820px){.card{grid-template-columns:1fr;min-height:0}.hero{min-height:190px;padding:24px;gap:28px}.hero h2{font-size:28px}.hero p{display:none}.panel{padding:24px 12px}h1{font-size:28px}}</style></head><body><main class="card"><section class="hero" aria-hidden="false"><div class="logo"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>Tigalapan Indonesia</div><div><small>Selamat datang di</small><h2>WMS 38 Tigalapan</h2><p>Satu sistem untuk operasional gudang: receiving, putaway, alokasi, picking, packing, hingga shipping.</p></div></section><section class="panel"><h1>Login</h1>${message?`<p class="error" role="alert">${message}</p>`:''}<form method="post" action="/login"><label for="pin">PIN testing</label><div class="field"><input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{8}" minlength="8" maxlength="8" autocomplete="current-password" placeholder="8 digit" required autofocus aria-describedby="pin-help"><button type="button" id="eye" class="eye" aria-label="Tampilkan PIN" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div><p class="help" id="pin-help">Gunakan PIN yang dibagikan administrator.</p><button type="submit" class="submit"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Masuk</button></form><p class="hint">Sesi berlaku 8 jam. Data uji tersimpan di browser ini.</p></section></main><script>var i=document.getElementById('pin'),b=document.getElementById('eye');b.addEventListener('click',function(){var s=i.type==='password';i.type=s?'text':'password';b.setAttribute('aria-pressed',String(s));b.setAttribute('aria-label',s?'Sembunyikan PIN':'Tampilkan PIN')});if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(function(){});</script></body></html>`;
}

// Best-effort per-IP, per-instance Edge -- bukan kuota global durable, sama seperti komentar asli
// di server/pin-gate.js (Worker/Node isolate juga tidak menjamin satu proses tunggal).
const attempts = new Map();

export async function proxy(request) {
  const env = process.env;
  const url = new URL(request.url);
  const path = url.pathname;
  const now = Date.now();

  if (!/^[a-f0-9]{64}$/.test(env.WMS_TEST_PIN_HASH || "") || !env.WMS_SESSION_SECRET || env.WMS_SESSION_SECRET.length < 32) {
    return respond("Login testing belum dikonfigurasi. Hubungi administrator.", 503);
  }

  if (path === "/login" && request.method === "GET") {
    return respond(loginPage(), 200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    });
  }

  if ((path === "/login" || path === "/logout") && request.method === "POST") {
    if (!isSameOriginPost(request)) return respond("Permintaan tidak diizinkan. Buka kembali halaman login WMS lalu coba lagi.", 403);

    if (path === "/logout") {
      const res = redirectTo(request, "/login");
      res.cookies.set(COOKIE, "", { path: "/", maxAge: 0, httpOnly: true, secure: true, sameSite: "strict" });
      return res;
    }

    for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
    const entry = attempts.get(ip) || { count: 0, until: now + WINDOW };
    if (entry.count >= 5 || (!attempts.has(ip) && attempts.size >= 10000)) {
      return respond(loginPage("Terlalu banyak percobaan. Coba kembali dalam 10 menit."), 429, {
        "Content-Type": "text/html; charset=utf-8",
        "Retry-After": String(Math.max(1, Math.ceil((entry.until - now) / 1000))),
      });
    }
    entry.count++;
    attempts.set(ip, entry);

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 1024) return respond("Permintaan terlalu besar.", 413);
    const bodyText = await request.text();
    if (bodyText.length > 1024) return respond("Permintaan terlalu besar.", 413);
    const pin = new URLSearchParams(bodyText).get("pin") || "";

    const digest = hex(await crypto.subtle.digest("SHA-256", encoder.encode(pin)));
    let different = 0;
    for (let i = 0; i < 64; i++) different |= digest.charCodeAt(i) ^ env.WMS_TEST_PIN_HASH.charCodeAt(i);
    if (!/^\d{8}$/.test(pin) || different) {
      return respond(loginPage("PIN tidak sesuai. Silakan coba lagi."), 401, { "Content-Type": "text/html; charset=utf-8" });
    }
    attempts.delete(ip);

    const payload = `${now + TTL * 1000}.${hex(crypto.getRandomValues(new Uint8Array(16)))}`;
    const signature = hex(await crypto.subtle.sign("HMAC", await sessionKey(env), encoder.encode(payload)));
    const res = redirectTo(request, "/");
    res.cookies.set(COOKIE, `${payload}.${signature}`, { path: "/", maxAge: TTL, httpOnly: true, secure: true, sameSite: "strict" });
    return res;
  }

  const authenticated = await validSession(request, env, now);

  if (path === "/auth/session") {
    return respond(JSON.stringify({ authenticated }), authenticated ? 200 : 401, { "Content-Type": "application/json" });
  }
  if (!authenticated) {
    if (path === "/" || path === "/index.html") return redirectTo(request, "/login");
    return respond("Silakan masuk dengan PIN testing.", 401);
  }
  if (path.startsWith("/api/integrations/") && !["GET", "HEAD"].includes(request.method) && !isSameOriginPost(request)) {
    return respond("Permintaan tidak diizinkan.", 403);
  }
  return NextResponse.next();
}

// /sw.js SENGAJA tidak digerbangi (sama seperti versi Worker) -- registrasi service worker harus
// bisa jalan walau belum login. _next/* murni infrastruktur Next.js, bukan bagian aplikasi WMS.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js).*)"],
};
