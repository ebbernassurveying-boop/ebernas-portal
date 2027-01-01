/* Koneksyon sa portal (Firebase project: ebernas-portal). PAGBASA LANG: walang isinusulat sa database.
   Hindi sikreto ang web API key; ang login at Firestore Rules ang nagbabantay sa data. */
(function (root) {
  'use strict';
  const KEY = 'AIzaSyAm7_PuCdbArYjd0WpK-2G-XWiPmP8kD2w', PROJ = 'ebernas-portal';
  const FS = `https://firestore.googleapis.com/v1/projects/${PROJ}/databases/(default)/documents`;
  const MSG = { INVALID_LOGIN_CREDENTIALS: 'Mali ang email o password.', INVALID_PASSWORD: 'Mali ang email o password.', EMAIL_NOT_FOUND: 'Mali ang email o password.', INVALID_EMAIL: 'Mali ang porma ng email.', USER_DISABLED: 'Naka-disable ang account na ito.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Masyadong maraming subok. Maghintay ng ilang minuto.', OPERATION_NOT_ALLOWED: 'Hindi pa naka-on ang Email/Password sa Firebase Authentication.', PASSWORD_LOGIN_DISABLED: 'Hindi pa naka-on ang Email/Password sa Firebase Authentication.', CONFIGURATION_NOT_FOUND: 'Hindi pa nasisimulan ang Authentication sa Firebase ng portal.' };
  let ses = null, tok = null;
  const load = () => { try { ses = JSON.parse(localStorage.getItem('mapa.portal')); } catch { ses = null; } return ses; };
  const keep = s => { ses = s; try { s ? localStorage.setItem('mapa.portal', JSON.stringify(s)) : localStorage.removeItem('mapa.portal'); } catch {} };
  class PortalError extends Error { constructor(m, code) { super(m); this.code = code; } }
  async function call(url, opt = {}) {
    let r; try { r = await fetch(url, { ...opt, signal: AbortSignal.timeout(45000) }); } catch (e) { throw new PortalError(e.name === 'TimeoutError' ? 'Mabagal ang signal. Subukan ulit.' : 'Hindi maabot ang portal. Tingnan ang internet.', 'net'); }
    const j = await r.json().catch(() => null); if (r.ok && j) return j;
    const e = (Array.isArray(j) ? j[0] : j) || {}, m = String((e.error && e.error.message) || ''), k = m.split(/[\s:]/)[0];
    if (MSG[k]) throw new PortalError(MSG[k], k);
    if (/referer|referrer|API_KEY|blocked/i.test(m)) throw new PortalError('Hinaharangan ng API key ng portal ang app na ito. I-screenshot mo ito.', 'key');
    if (r.status === 403) throw new PortalError('Hindi pinapayagan ng Firestore Rules ang account na ito.', 'denied');
    if (r.status === 429) throw new PortalError('Naabot na ang limit ng database ngayon. Subukan mamaya.', 'quota');
    throw new PortalError(`May error ang portal (${r.status}${k ? ' ' + k.slice(0, 40) : ''}).`, k || r.status);
  }
  async function login(email, password) {
    const j = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
    tok = { t: j.idToken, x: Date.now() + (+j.expiresIn - 120) * 1000 }; keep({ email: j.email || email, r: j.refreshToken });
  }
  function logout() { tok = null; keep(null); }
  async function token() {
    if (tok && tok.x > Date.now()) return tok.t; if (!ses) throw new PortalError('Mag-login muna sa portal.', 'login');
    try { const j = await call(`https://securetoken.googleapis.com/v1/token?key=${KEY}`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: ses.r }) }); tok = { t: j.id_token, x: Date.now() + (+j.expires_in - 120) * 1000 }; if (j.refresh_token) keep({ ...ses, r: j.refresh_token }); return tok.t; }
    catch (e) { if (/^(TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT_TYPE)$/.test(e.code)) { logout(); throw new PortalError(e.code === 'USER_DISABLED' ? MSG.USER_DISABLED : 'Kailangan mong mag-login ulit sa portal.', 'login'); } throw e; }
  }
  const val = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? +v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'mapValue' in v ? obj(v.mapValue.fields) : null;
  const obj = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, val(v)]));
  const docOf = d => ({ ...obj(d.fields), id: decodeURIComponent(d.name.split('/').pop()) });
  const auth = async () => ({ Authorization: 'Bearer ' + await token() });
  async function maps() {
    const out = []; let p = ''; do { const j = await call(`${FS}/lotMaps?pageSize=300${p ? '&pageToken=' + encodeURIComponent(p) : ''}`, { headers: await auth() }); out.push(...(j.documents || []).map(docOf)); p = j.nextPageToken; } while (p);
    return out.filter(m => m.name && m.version && m.parts > 0 && m.parts < 200).sort((a, b) => a.name.localeCompare(b.name));
  }
  async function lots(m, step) {
    const parts = []; for (let i = 0; i < m.parts; i++) { if (step) step(i, m.parts); let d; try { d = await call(`${FS}/lotMapParts/${encodeURIComponent(`${m.id}__${m.version}__${i}`)}`, { headers: await auth() }); } catch (e) { if (e.code === 'NOT_FOUND' || e.code === 404 || /404/.test(e.message)) throw new PortalError('Pinapalitan pa ang mapang ito sa office. Subukan ulit.', 'gone'); throw e; } parts.push(docOf(d).d); }
    try { const s = atob(parts.join('')), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const a = JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); if (!Array.isArray(a)) throw 0; return a.filter(l => l && Array.isArray(l.r) && l.r.length > 2); } catch { throw new PortalError('Sira ang na-save na mapa sa portal. I-upload ulit ito sa office.', 'bad'); }
  }
  async function infos(id) {
    const j = await call(`${FS}:runQuery`, { method: 'POST', headers: { ...(await auth()), 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'lotInfo' }], where: { fieldFilter: { field: { fieldPath: 'mun' }, op: 'EQUAL', value: { stringValue: id } } } } }) });
    return j.filter(x => x.document).map(x => docOf(x.document));
  }
  const loose = s => String(s || '').toUpperCase().replace(/^\s*LOT\s*(NO\.?|#)?\s*/, '').replace(/[^A-Z0-9]+/g, '');
  const pickI = (...src) => { const d = Object.assign({}, ...src.map(x => x || {})), o = {}; for (const [k, f] of [['owner', 'owner'], ['tax', 'taxDecNo'], ['title', 'titleNo'], ['brgy', 'location'], ['plan', 'plan'], ['notes', 'notes']]) if (d[f]) o[k] = String(d[f]).slice(0, 300); return Object.keys(o).length ? o : undefined; };
  /* kapareho ng matchInfo ng portal: parehong lot no., pinakamalapit, hanggang 200 m */
  function match(ls, info) {
    const by = new Map(), got = new Map(); ls.forEach((l, i) => { const k = loose(l.name); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
    for (const f of info) { let b = -1, d = 200; for (const i of by.get(loose(f.lotNo)) || []) { const x = Array.isArray(f.at) ? Core.near([f.at[1], f.at[0]], ls[i].g || ls[i].c) : 0; if (x <= d && !(got.has(i) && got.get(i).d <= x)) { b = i; d = x; } } if (b >= 0) got.set(b, { f, d }); }
    ls.forEach((l, i) => { const v = pickI(l.b, got.has(i) ? got.get(i).f : null); if (v) l.i = v; else delete l.i; });
  }
  function toLayer(raw) {
    const polys = [], lots = [];
    for (const l of raw) { const r = l.r.map(p => [p[1], p[0]]), c = Core.center(r), i = polys.length; polys.push({ r, a: Core.area(r), name: l.n || '' }); if (!l.n) continue; const rec = l.a && parseFloat(String(l.a.areaRec || '').replace(/,/g, '')); lots.push({ name: /^\d/.test(l.n) ? 'Lot ' + l.n : l.n, c: Core.inside(c, r) ? c : r[0], g: c, poly: i, label: rec > 0 ? rec : null, also: [], ...(l.a ? { b: l.a } : {}) }); }
    return { lots, polys, corners: [], points: [], lines: [], overlays: [] };
  }
  root.Portal = { load, login, logout, maps, lots, infos, match, toLayer, get user() { return ses && ses.email; } };
})(globalThis);
