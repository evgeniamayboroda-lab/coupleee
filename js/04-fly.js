/* ===== interlinked v15 · скорость и плавность =====
   Этот файл не меняет дизайн. Он меняет то, КАК страница обновляется:
   1) обновляется только изменившаяся часть экрана (без перерисовки всего);
   2) действия видны сразу, сервер подтверждает в фоне;
   3) данные и ссылки на фото кешируются — повторное открытие мгновенное;
   4) вход/регистрация с понятными сообщениями и подтверждением почты;
   5) кнопка «назад» и свайп назад работают между разделами. */
(function(){
'use strict';

const LIVE = document.getElementById('app');
const TAB_KEYS = TABS.map(t => t[0]);
const CACHE_VER = 'il:v15:';
const URL_TTL = 7 * 24 * 3600;            // ссылки на фото подписываются на 7 дней
const URL_FRESH_MS = 6 * 24 * 3600 * 1000; // и переиспользуются 6 дней
let busy = 0;                              // сколько действий ещё подтверждается сервером
let lastSnap = '';                         // снимок данных, которые последний раз пришли с сервера
const pendingInserts = {};                 // таблица -> сколько своих вставок в пути
const urlMeta = {};                        // путь -> время подписи (только для кеша)
let lastLoad = 0, firstPaintDone = false, lastTabPainted = null, enterAnim = false;

/* ---------- сообщения об ошибках по-русски ---------- */
function ru(err){
  const raw = String((err && (err.message || err.error_description || err.msg)) || err || '');
  const code = String((err && (err.code || err.error_code)) || '');
  const m = raw.toLowerCase();
  if (code === 'invalid_credentials' || m.includes('invalid login')) return 'неверная почта или пароль';
  if (code === 'email_not_confirmed' || m.includes('email not confirmed')) return 'почта ещё не подтверждена. откройте ссылку из письма';
  if (code === 'user_already_exists' || m.includes('already registered')) return 'эта почта уже зарегистрирована. попробуйте войти';
  if (code === 'weak_password' || m.includes('password should be')) return 'пароль слишком простой. минимум 6 символов';
  if (code === 'same_password' || m.includes('different from the old')) return 'новый пароль должен отличаться от старого';
  if (code.includes('rate_limit') || m.includes('rate limit') || m.includes('for security purposes')) return 'слишком много попыток. подождите минуту и попробуйте снова';
  if (code === 'otp_expired' || m.includes('expired')) return 'ссылка устарела. запросите новое письмо';
  if (code === 'email_address_invalid' || m.includes('invalid email') || m.includes('unable to validate email')) return 'проверьте адрес почты';
  if (m.includes('failed to fetch') || m.includes('load failed') || m.includes('networkerror') || m.includes('network request failed')) return 'нет соединения. проверьте интернет и попробуйте ещё раз';
  if (m.includes('jwt') || m.includes('session')) return 'сессия истекла. войдите снова';
  return raw || 'что-то пошло не так. попробуйте ещё раз';
}

/* ---------- всплывающее сообщение ---------- */
toast = function(m){
  const t = document.getElementById('toast');
  t.textContent = String(m).toLowerCase();
  t.style.display = 'block';
  t.removeAttribute('data-fly-hide');
  void t.offsetWidth;
  t.setAttribute('data-fly-show', '');
  clearTimeout(toast.t); clearTimeout(toast.t2);
  toast.t = setTimeout(() => {
    t.setAttribute('data-fly-hide', ''); t.removeAttribute('data-fly-show');
    toast.t2 = setTimeout(() => { t.style.display = 'none'; }, 220);
  }, 3600);
};

/* ---------- кеш на устройстве ---------- */
const cacheKey = () => CACHE_VER + (S.user ? S.user.id : '');
function saveCache(){
  if (!S.user || !S.couple) return;
  try {
    const clean = list => (list || []).filter(x => !String(x.id).startsWith('tmp-'));
    const data = {}; Object.keys(S.data || {}).forEach(k => data[k] = clean(S.data[k]));
    const urls = {}; Object.keys(S.urls).forEach(p => { if (urlMeta[p] && !String(S.urls[p]).startsWith('blob:')) urls[p] = [S.urls[p], urlMeta[p]]; });
    localStorage.setItem(cacheKey(), JSON.stringify({ couple: S.couple, members: S.members, data, urls, tab: S.tab, snap: lastSnap }));
  } catch (e) { /* место закончилось — работаем без кеша */ }
}
function readCache(){
  try {
    const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null');
    if (!c || !c.couple || !c.couple.id) return null;
    return c;
  } catch (e) { return null; }
}
function dropCache(uid){
  try { Object.keys(localStorage).filter(k => k.startsWith(CACHE_VER) && (!uid || k === CACHE_VER + uid)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
let saveT;
const persistSoon = () => { clearTimeout(saveT); saveT = setTimeout(saveCache, 400); };
/* saveSoon зовётся после любого локального изменения данных: снимок «как на сервере» больше не действителен */
const saveSoon = () => { lastSnap = ''; persistSoon(); };

/* ---------- ссылки на фото: подписываем надолго и запоминаем ---------- */
signUrls = async function(paths){
  const now = Date.now();
  const need = [...new Set(paths.filter(p => p && !(S.urls[p] && (String(S.urls[p]).startsWith('blob:') || now - (urlMeta[p] || 0) < URL_FRESH_MS))))];
  if (!need.length) return false;
  const { data, error } = await sb.storage.from(CONFIG.bucket).createSignedUrls(need, URL_TTL);
  if (error) return false;
  let changed = false;
  (data || []).forEach(d => { if (d && d.signedUrl) { S.urls[d.path] = d.signedUrl; urlMeta[d.path] = now; changed = true; } });
  if (changed) persistSoon();
  return changed;
};

/* ---------- загрузка данных: как можно меньше обращений к серверу подряд ---------- */
const sortDesc = list => list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
const sameIds = (a, b) => !!a && !!b && a.length === b.length && a.every(x => b.includes(x));
async function loadEverything(){
  const uid = S.user.id;
  let cid = S.couple && S.couple.id;
  const known = (S.couple && S.couple.memberIds) || null;
  const memQ = sb.from('couple_members').select('couple_id').eq('user_id', uid).limit(1);
  const q = (t, c) => sb.from(t).select('*').eq('couple_id', c).order('created_at', { ascending: false });
  const batch = c => Promise.all([
    sb.from('couples').select('*').eq('id', c).single(),
    sb.from('couple_members').select('user_id').eq('couple_id', c),
    q('diary_entries', c), q('wishes', c), q('date_ideas', c), q('recreate_pics', c), q('watch_items', c)
  ]);
  const profQ = ids => sb.from('profiles').select('*').in('id', ids);
  let mem, rest, prof = null;
  if (cid) {
    [mem, rest, prof] = await Promise.all([memQ, batch(cid), known && known.length ? profQ(known) : null]);
    if (mem.error) throw mem.error;
    if (!mem.data || !mem.data.length) { S.couple = null; return false; }
    if (mem.data[0].couple_id !== cid) { S.couple = { id: mem.data[0].couple_id }; return loadEverything(); }
  } else {
    mem = await memQ;
    if (mem.error) throw mem.error;
    if (!mem.data || !mem.data.length) { S.couple = null; return false; }
    cid = mem.data[0].couple_id;
    rest = await batch(cid);
  }
  const failed = rest.find(r => r.error) || (prof && prof.error ? prof : null);
  if (failed) throw failed.error;
  const [c, mm, d, w, dt, rc, wt] = rest;
  const memberIds = (mm.data || []).map(x => x.user_id);
  if (!prof || !sameIds(known, memberIds)) { prof = await profQ(memberIds); if (prof.error) throw prof.error; }
  if (busy) return true;                   // идёт своё действие — не затираем его результат
  const snap = JSON.stringify([c.data, memberIds, d.data, w.data, dt.data, rc.data, wt.data, prof.data]);
  lastLoad = Date.now();
  if (snap === lastSnap && firstPaintDone) {  // на сервере то же, что на экране — ничего не перерисовываем
    signUrls(allPhotoPaths()).then(ch => { if (ch) render(); }).catch(() => {});
    return true;
  }
  const temps = k => ((S.data || {})[k] || []).filter(x => String(x.id).startsWith('tmp-'));
  S.couple = { ...c.data, memberIds };
  S.data = {
    diary: [...temps('diary'), ...(d.data || [])], wishes: [...temps('wishes'), ...(w.data || [])],
    dates: [...temps('dates'), ...(dt.data || [])], recreate: [...temps('recreate'), ...(rc.data || [])],
    watch: [...temps('watch'), ...(wt.data || [])]
  };
  S.members = {}; (prof.data || []).forEach(p => S.members[p.id] = p);
  render(); saveSoon();
  lastSnap = snap;                         // после saveSoon: экран и кеш теперь совпадают с сервером
  signUrls(allPhotoPaths()).then(ch => { if (ch) render(); }).catch(() => {});
  return true;
}
loadAll = async function(){ await loadEverything(); };
loadCouple = async function(){
  const r = await sb.from('couple_members').select('couple_id').eq('user_id', S.user.id).limit(1);
  if (r.error) throw r.error;                       // сбой сети — не повод показывать экран «создать пару»
  if (!r.data || !r.data.length) { S.couple = null; return; }
  const cid = r.data[0].couple_id;
  const [c, mm] = await Promise.all([sb.from('couples').select('*').eq('id', cid).single(), sb.from('couple_members').select('user_id').eq('couple_id', cid)]);
  if (c.error) throw c.error; if (mm.error) throw mm.error;
  S.couple = { ...c.data, memberIds: (mm.data || []).map(x => x.user_id) };
};
refreshAll = async function(){
  const ok = await loadEverything();
  if (!ok) { S.data = {}; render(); }
};
let reconcileT;
function reconcileSoon(ms){
  clearTimeout(reconcileT);
  reconcileT = setTimeout(async () => {
    if (!S.user || !S.couple) return;
    if (busy) { reconcileSoon(1500); return; }
    try { await refreshAll(); } catch (e) { /* тихо: попробуем при следующем событии */ }
  }, ms || 2500);
}

/* ---------- изменения от партнёра приходят сразу, без перезагрузки всего ---------- */
function applyChange(p){
  const table = p && p.table, key = TABLE_KEY[table], type = p && p.eventType;
  if (!type) { reconcileSoon(300); return; }
  if (key) {
    const list = S.data[key] || (S.data[key] = []);
    if (type === 'DELETE') {
      const i = list.findIndex(x => x.id === (p.old || {}).id);
      if (i >= 0) { list.splice(i, 1); render(); saveSoon(); }
      return;
    }
    const row = p.new; if (!row || row.couple_id !== S.couple.id) return;
    const i = list.findIndex(x => x.id === row.id);
    if (i >= 0) { if (!busy) { list[i] = row; } }
    else if (type === 'INSERT') {
      if (pendingInserts[table] && row.author_id === S.user.id) return;   // это наша же запись, она уже на экране
      list.unshift(row); sortDesc(list);
    }
    render(); saveSoon();
    const paths = [row.image_path, ...(row.photos || []), ...(row.images || [])].filter(Boolean);
    if (paths.length) signUrls(paths).then(ch => { if (ch) render(); });
    return;
  }
  if (table === 'profiles' && p.new && (S.couple.memberIds || []).includes(p.new.id)) {
    if (!(busy && p.new.id === S.user.id)) { S.members[p.new.id] = p.new; render(); saveSoon(); }
    return;
  }
  reconcileSoon(400);                      // пара или состав пары — сверяемся целиком
}
subscribe = function(){
  if (S.chan) { try { sb.removeChannel(S.chan); } catch (e) {} }
  const ch = sb.channel('couple-' + S.couple.id);
  ['diary_entries', 'wishes', 'date_ideas', 'recreate_pics', 'watch_items', 'profiles', 'couples', 'couple_members'].forEach(t =>
    ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, applyChange));
  ch.subscribe();
  S.chan = ch;
};

/* ---------- вход в журнал: сначала показываем сохранённое, потом сверяем ---------- */
function hydrate(c){
  S.couple = c.couple; S.members = c.members || {}; S.data = c.data || {};
  Object.keys(c.urls || {}).forEach(p => { S.urls[p] = c.urls[p][0]; urlMeta[p] = c.urls[p][1]; });
  lastSnap = c.snap || '';
}
const BOOT = LIVE.innerHTML;                // экран загрузки из index.html
enter = async function(){
  if (S.entered) return;
  S.entered = true;
  try { localStorage.setItem(CACHE_VER + 'last', S.user.id); } catch (e) {}
  const cached = readCache();
  if (cached) {
    if (!firstPaintDone) { hydrate(cached); render(); }   // если копия уже на экране, второй раз не рисуем
    try { subscribe(); } catch (e) {}
    try {
      const before = S.couple.id;
      const ok = await loadEverything();
      if (!ok) { dropCache(S.user.id); S.data = {}; render(); return; }
      if (S.couple.id !== before) subscribe();
    } catch (e) { toast('показываем сохранённую копию. ' + ru(e)); }
    return;
  }
  // первый вход на этом устройстве: сразу показываем экран загрузки, а не застывшую кнопку
  document.documentElement.classList.remove('il-auth');
  LIVE.innerHTML = BOOT; window.scrollTo(0, 0);
  try {
    const ensure = sb.from('profiles').upsert({ id: S.user.id, name: (S.user.user_metadata && S.user.user_metadata.name) || '' }, { onConflict: 'id', ignoreDuplicates: true });
    const [, ok] = await Promise.all([ensure, loadEverything()]);
    if (ok) subscribe(); else render();
  } catch (e) {
    S.entered = false;
    LIVE.innerHTML = `<div class="loading-screen"><div class="boot-window"><div class="boot-title"><span>♡ interlinked.exe</span><span>▫ ×</span></div><div class="boot-body"><p class="boot-copy">${esc(ru(e))}</p><button data-act="retry-enter">попробовать ещё раз</button></div></div></div>`;
  }
};

/* возвращение в приложение: сокет на iPhone засыпает, поэтому сверяемся сами */
function wake(){
  if (document.visibilityState !== 'visible' || !S.user || !S.couple || busy) return;
  if (Date.now() - lastLoad < 20000) return;
  lastLoad = Date.now();
  try { subscribe(); } catch (e) {}
  refreshAll().catch(() => {});
}
document.addEventListener('visibilitychange', wake);
window.addEventListener('online', () => { lastLoad = 0; wake(); });
window.addEventListener('offline', () => toast('нет соединения. показываем сохранённую копию'));
window.addEventListener('pageshow', e => { if (e.persisted) { lastLoad = 0; wake(); } });
window.addEventListener('unhandledrejection', e => { e.preventDefault(); if (e.reason) toast(ru(e.reason)); });

/* ---------- обновление экрана: меняем только то, что изменилось ---------- */
const keyOf = n => n.nodeType === 1 ? (n.getAttribute('data-key') || (n.nodeName === 'MAIN' ? 'main:' + n.getAttribute('data-section') : null)) : null;
const isLeaving = n => n.nodeType === 1 && n.hasAttribute('data-fly-leave');
function keepForm(real){
  return real.hasAttribute('data-fly-touched') || real.hasAttribute('data-fly-busy') || real.contains(document.activeElement);
}
function morphAttrs(a, b){
  const isDetails = a.nodeName === 'DETAILS';
  for (const at of Array.from(a.attributes)) {
    if (at.name.startsWith('data-fly')) continue;
    if (isDetails && at.name === 'open') continue;
    if (!b.hasAttribute(at.name)) a.removeAttribute(at.name);
  }
  for (const at of Array.from(b.attributes)) {
    if (isDetails && at.name === 'open') continue;
    if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
  }
}
function morphNode(a, b){
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  morphAttrs(a, b);
  if (a.nodeName === 'TEXTAREA' || a.nodeName === 'INPUT' || a.nodeName === 'SELECT') return;
  morphChildren(a, b);
}
function morphChildren(parent, next){
  const fresh = Array.from(next.childNodes);
  const newKeys = new Set(fresh.map(keyOf).filter(Boolean));
  const keyed = new Map();
  for (const c of Array.from(parent.childNodes)) { const k = keyOf(c); if (k && !isLeaving(c)) keyed.set(k + '|' + c.nodeName, c); }
  let cur = parent.firstChild;
  const skip = () => { while (cur && isLeaving(cur)) cur = cur.nextSibling; };
  for (const nb of fresh) {
    skip();
    const k = keyOf(nb);
    let match = null;
    if (k) match = keyed.get(k + '|' + nb.nodeName) || null;
    else if (cur && !keyOf(cur) && cur.nodeType === nb.nodeType && cur.nodeName === nb.nodeName) match = cur;
    if (match) {
      if (match === cur) cur = cur.nextSibling; else parent.insertBefore(match, cur);
      if (k) keyed.delete(k + '|' + nb.nodeName);
      if (nb.nodeType === 1 && nb.nodeName === 'FORM') { if (!keepForm(match)) parent.replaceChild(nb, match); }
      else if (nb.nodeType === 1 && nb.classList.contains('astro-panel')) { /* расчёты пользователя не трогаем */ }
      else morphNode(match, nb);
    } else {
      parent.insertBefore(nb, cur);
      if (k && firstPaintDone && nb.nodeName !== 'MAIN' && nb.nodeName !== 'FORM') nb.setAttribute('data-fly-new', '');
    }
  }
  skip();
  while (cur) {
    const dead = cur; cur = cur.nextSibling;
    if (isLeaving(dead)) continue;
    const k = keyOf(dead);
    if (k && dead.nodeName === 'ARTICLE' && !newKeys.has(k) && firstPaintDone && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      dead.setAttribute('data-fly-leave', '');
      setTimeout(() => dead.remove(), 190);
    } else dead.remove();
  }
}

const legacyRender = render;
render = function(){
  const holder = document.createElement('div'); holder.hidden = true;
  const stage = document.createElement('div'); stage.id = 'app';
  holder.appendChild(stage);
  LIVE.id = 'app-live';
  document.body.insertBefore(holder, document.body.firstChild);
  try { legacyRender(); }
  finally { holder.remove(); LIVE.id = 'app'; }
  const inShell = !!(S.user && S.couple && !S.recovery);
  document.documentElement.classList.toggle('il-auth', !S.user && !S.recovery);
  const tabChanged = inShell && lastTabPainted !== S.tab;
  morphChildren(LIVE, stage);
  if (inShell) {
    const first = !firstPaintDone;
    if (tabChanged) {
      if (first) LIVE.removeAttribute('data-fly-dir');
      if (first || enterAnim) playEnter();
      watchLive();
    }
    growCheck();
    lastTabPainted = S.tab; firstPaintDone = true;
  } else { lastTabPainted = null; firstPaintDone = false; lastSprite = null; }
  enterAnim = false;
  if (S.authEmail) { const em = LIVE.querySelector('form[data-form="auth"] input[name="email"]'); if (em && !em.value) em.value = S.authEmail; }
};
/* ---------- движение ---------- */
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const ONE_SHOT = ['data-fly-new', 'data-fly-enter', 'data-fly-pop', 'data-fly-tick', 'data-fly-grow'];
document.addEventListener('animationend', e => {
  const t = e.target; if (!t || !t.removeAttribute) return;
  for (const a of ONE_SHOT) if (t.hasAttribute(a)) t.removeAttribute(a);
}, true);
const mark = (el, attr, step) => el.setAttribute(attr, String(step));   // номер шага = задержка, см. css
function pulse(el, attr){
  if (!el || calm()) return;
  el.removeAttribute(attr); void el.offsetWidth; el.setAttribute(attr, '');
}
/* вход в раздел: наклейки «приклеиваются», блоки выезжают по очереди.
   Анимируется только то, что видно на первых экранах: длинная страница целиком в анимации тормозит телефон. */
function playEnter(){
  if (calm()) return;
  const main = LIVE.querySelector('main'); if (!main) return;
  const limit = window.innerHeight * 1.3 + Math.max(0, -main.getBoundingClientRect().top);
  const top0 = main.getBoundingClientRect().top;
  Array.from(main.querySelectorAll('.scene-cabinet > *')).filter(el => el.offsetWidth > 1).forEach((el, i) => mark(el, 'data-fly-pop', Math.min(i, 7)));
  const sc = main.querySelector('.scene-content'); if (!sc) return;
  let n = 0;
  for (const ch of Array.from(sc.children)) {
    let group = [ch];
    if (ch.classList.contains('home-grid')) group = Array.from(ch.children);
    else { const cards = ch.querySelectorAll(':scope > article[data-key]'); if (cards.length) group = Array.from(cards).slice(0, 6); }
    for (const el of group) {
      if (el.getBoundingClientRect().top - top0 > limit || n >= 10) return;
      mark(el, 'data-fly-enter', n); n++;
    }
  }
}
/* маленькие детали двигаются только пока они на экране */
const liveIO = 'IntersectionObserver' in window
  ? new IntersectionObserver(es => es.forEach(en => en.target.toggleAttribute('data-fly-live', en.isIntersecting)), { rootMargin: '40px' })
  : null;
function watchLive(){
  if (!liveIO || calm()) return;
  liveIO.disconnect();
  LIVE.querySelectorAll('.masthead, .scene-cabinet, .plant-panel').forEach(el => liveIO.observe(el));
}
/* росток вырос — показываем это */
let lastSprite = null;
function growCheck(){
  const img = LIVE.querySelector('img.garden-lily-sprite'); if (!img) return;
  const src = img.getAttribute('src');
  if (lastSprite && src !== lastSprite) {
    pulse(img, 'data-fly-grow');
    LIVE.querySelectorAll('.garden-stage-pill').forEach(p => pulse(p, 'data-fly-tick'));
  }
  lastSprite = src;
}

/* формы, в которых человек уже что-то набрал, при обновлении экрана не трогаем */
const touch = e => { const f = e.target && e.target.closest && e.target.closest('form'); if (f) f.setAttribute('data-fly-touched', ''); };
document.addEventListener('input', touch, true);
document.addEventListener('change', touch, true);
document.addEventListener('reset', e => { if (e.target.removeAttribute) e.target.removeAttribute('data-fly-touched'); }, true);

/* фото появляются мягко, без мигания */
const imgDone = e => { const t = e.target; if (t && t.nodeName === 'IMG') t.setAttribute('data-fly-loaded', ''); };
document.addEventListener('load', imgDone, true);
document.addEventListener('error', imgDone, true);

/* ---------- экран «проверьте почту» ---------- */
const legacyAuthHTML = authHTML;
const CTL = '<span class="auth-ctl" aria-hidden="true">▫ ×</span>';   // кнопки окна — у правого края
authHTML = function(){
  if (S.authMode !== 'sent') return legacyAuthHTML().replace('<form data-form="auth">', '<form data-form="auth" data-key="auth-' + S.authMode + '">').replace('<section class="auth-form">', '<section class="auth-form">' + CTL);
  S.authMode = 'forgot';
  let html; try { html = legacyAuthHTML(); } finally { S.authMode = 'sent'; }
  const inner = `<h2>проверьте почту.</h2><p class="sub">мы отправили письмо на <b>${esc(S.authEmail || '')}</b>. откройте ссылку из письма, затем вернитесь сюда и войдите. если письма нет — загляните в «спам».</p><div class="seg"><button data-act="mode" data-m="in">назад ко входу</button></div><form data-form="resend" data-key="auth-sent"><button>отправить письмо ещё раз</button></form><div class="auth-note">для вас. для двоих. для всех маленьких вещей.</div>`;
  return html.replace(/(<section class="auth-form">)[\s\S]*?(<\/section>)/, (_, a, b) => a + CTL + inner + b);
};

/* ---------- разделы, кнопка «назад», свайп назад ---------- */
try { history.scrollRestoration = 'manual'; } catch (e) {}
const tabFromHash = () => { const m = /^#\/([a-z]+)$/.exec(location.hash); return m && TAB_KEYS.includes(m[1]) ? m[1] : null; };
function showTab(t, how){
  if (!TAB_KEYS.includes(t)) t = 'home';
  const same = S.tab === t;
  LIVE.setAttribute('data-fly-dir', TAB_KEYS.indexOf(t) >= TAB_KEYS.indexOf(S.tab) ? 'fwd' : 'back');
  S.tab = t;
  if (how === 'push' && !same) { try { history.pushState({ il: (history.state && history.state.il || 0) + 1 }, '', '#/' + t); } catch (e) {} }
  if (how === 'replace') { try { history.replaceState({ il: (history.state && history.state.il) || 0 }, '', '#/' + t); } catch (e) {} }
  enterAnim = !same;
  render();
  if (!same) {
    const ws = LIVE.querySelector('.workspace');
    if (ws) { const top = ws.getBoundingClientRect().top + window.scrollY; if (window.scrollY > top) window.scrollTo(0, top); }
    persistSoon();
  }
}
window.addEventListener('popstate', () => { if (S.user && S.couple && !S.recovery) showTab(tabFromHash() || 'home'); });

/* ---------- маленькие помощники для действий ---------- */
const find = (table, id) => (S.data[TABLE_KEY[table]] || []).find(x => x.id === id);
const isTmp = id => String(id).startsWith('tmp-');
async function guarded(fn){ busy++; try { return await fn(); } finally { busy--; } }
function setBusy(form, on, label){
  const b = form.querySelector('button:not([type="button"])'); if (!b) return;
  if (on) { form.setAttribute('data-fly-busy', ''); b.dataset.flyText = b.textContent; b.textContent = label || 'секунду…'; b.disabled = true; }
  else { form.removeAttribute('data-fly-busy'); if (b.dataset.flyText) b.textContent = b.dataset.flyText; delete b.dataset.flyText; b.disabled = false; }
}
function closeCompose(form){
  const d = form.closest('details.compose'); if (!d || !d.open) return;
  d.open = false;
}
async function prepPhotos(input, max){
  if (!input || !input.files || !input.files.length) return [];
  const out = [];
  for (const f of Array.from(input.files).slice(0, max || 6)) {
    let blob = null;
    try { blob = await compress(f); } catch (err) { blob = null; }
    if (!blob) throw new Error('не получилось прочитать фото. попробуйте другое');
    const path = `${S.couple.id}/${newId()}.jpg`;
    S.urls[path] = URL.createObjectURL(blob);         // показываем сразу, загрузка идёт в фоне
    out.push({ path, blob });
  }
  return out;
}
async function pushPhotos(list){
  for (const { path, blob } of list) {
    const { error } = await sb.storage.from(CONFIG.bucket).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
  }
}

/* ---------- нажатия ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest ? e.target : e.target.parentElement; if (!el) return;
  const tab = el.closest('[data-tab]');
  if (tab) { e.stopImmediatePropagation(); showTab(tab.dataset.tab, 'push'); return; }
  const code = el.closest('.couple-code');
  if (code && S.couple && S.couple.code) {
    try { await navigator.clipboard.writeText(S.couple.code); toast('код пары скопирован'); } catch (err) {}
    return;
  }
  const b = el.closest('[data-act]'); if (!b) return;
  const { act, table, id, field } = b.dataset;
  if (act === 'browser-back') { e.stopImmediatePropagation(); if (history.state && history.state.il > 0) history.back(); return; }
  if (act === 'browser-forward') { e.stopImmediatePropagation(); history.forward(); return; }
  if (act === 'retry-enter') { e.stopImmediatePropagation(); LIVE.innerHTML = '<div class="loading-screen"><div class="boot-window"><div class="boot-body"><p class="boot-copy">загружаем…</p></div></div></div>'; enter(); return; }
  if (act === 'mode') { const em = LIVE.querySelector('form[data-form="auth"] input[name="email"]'); if (em && em.value) S.authEmail = em.value.trim(); return; }
  if (act === 'signout') {
    e.stopImmediatePropagation();
    const uid = S.user && S.user.id;
    try { await sb.auth.signOut(); } catch (err) { toast(ru(err)); }
    dropCache(uid); try { localStorage.removeItem(CACHE_VER + 'last'); } catch (err) {}
    return;
  }
  if (act === 'flip') {
    e.stopImmediatePropagation();
    if (isTmp(id)) { toast('запись ещё сохраняется'); return; }
    const it = find(table, id); if (!it) return;
    const nv = b.dataset.val === 'true', old = it[field];
    it[field] = nv; render(); saveSoon();
    pulse(LIVE.querySelector('[data-key="' + String(id).replace(/"/g, '') + '"]'), 'data-fly-tick');
    guarded(async () => {
      try {
        const { error } = await sb.from(table).update({ [field]: nv }).eq('id', id);
        if (error) throw error;
      } catch (err) { it[field] = old; render(); saveSoon(); toast('не сохранилось. ' + ru(err)); }
    });
    return;
  }
  if (act === 'del') {
    e.stopImmediatePropagation();
    if (isTmp(id)) { toast('запись ещё сохраняется'); return; }
    if (!b.dataset.armed) {
      b.dataset.armed = '1'; b.textContent = 'точно?';
      setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.textContent = 'удалить'; } }, 3000);
      return;
    }
    const list = S.data[TABLE_KEY[table]] || [], i = list.findIndex(x => x.id === id); if (i < 0) return;
    const [gone] = list.splice(i, 1); render(); saveSoon();
    guarded(async () => {
      try {
        const { error } = await sb.from(table).delete().eq('id', id);
        if (error) throw error;
      } catch (err) { list.splice(Math.min(i, list.length), 0, gone); render(); saveSoon(); toast('не удалилось. ' + ru(err)); }
    });
    return;
  }
}, true);

/* ---------- отправка форм ---------- */
const ADD = {
  diary:    { table: 'diary_entries', max: 6 },
  wish:     { table: 'wishes', max: 1 },
  date:     { table: 'date_ideas', max: 1 },
  recreate: { table: 'recreate_pics', max: 1 },
  watch:    { table: 'watch_items', max: 10 }
};
function rowFor(kind, val, paths){
  if (kind === 'diary') {
    if (val('date') && !parseDate(val('date'))) throw new Error('дата в формате дд/мм/гггг');
    if (!val('text') && !paths.length) throw new Error('напишите текст или добавьте фото');
    return { text: val('text'), entry_date: val('date') ? isoFromRu(val('date')) : today(), photos: paths };
  }
  if (kind === 'wish') return { name: val('name'), link: safeLink(val('link')), price: val('price'), note: val('note'), image_path: paths[0] || '' };
  if (kind === 'date') return { title: val('title'), link: safeLink(val('link')), note: val('note'), image_path: paths[0] || '' };
  if (kind === 'recreate') { if (!paths[0]) throw new Error('добавьте фото'); return { title: val('title'), note: val('note'), image_path: paths[0] }; }
  return { title: val('title'), kind: val('kind'), description: val('description'), link: safeLink(val('link')), images: paths };
}
async function addItem(f, kind, val){
  const { table, max } = ADD[kind], key = TABLE_KEY[table];
  setBusy(f, true, 'сохраняем…');
  let photos;
  try { photos = await prepPhotos(f.querySelector('input[type=file]'), max); }
  catch (err) { setBusy(f, false); throw err; }
  let row;
  try { row = rowFor(kind, val, photos.map(p => p.path)); }
  catch (err) { setBusy(f, false); throw err; }
  const base = { couple_id: S.couple.id, author_id: S.user.id };
  const temp = { ...base, ...row, id: 'tmp-' + newId(), created_at: new Date().toISOString() };
  const list = S.data[key] || (S.data[key] = []);
  list.unshift(temp);
  setBusy(f, false);
  closeCompose(f);
  render();
  pendingInserts[table] = (pendingInserts[table] || 0) + 1;
  guarded(async () => {
    try {
      await pushPhotos(photos);
      let res = await sb.from(table).insert({ ...base, ...row }).select().single();
      if (res.error && !res.data) {
        // запись могла сохраниться, но не вернуться — пробуем обычную вставку
        if (String(res.error.code) === '42501' || String(res.error.code).startsWith('PGRST')) {
          const plain = await sb.from(table).insert({ ...base, ...row });
          if (plain.error) throw plain.error;
          res = { data: null };
        } else throw res.error;
      }
      const i = list.indexOf(temp);
      if (res.data && res.data.id) {
        const dup = list.findIndex(x => x.id === res.data.id);
        if (dup >= 0) list.splice(dup, 1);
        const j = list.indexOf(temp);
        if (j >= 0) list[j] = res.data; else list.unshift(res.data);
        // тот же элемент на экране получает настоящий номер — без мигания
        const node = LIVE.querySelector('[data-key="' + temp.id + '"]'); if (node) node.setAttribute('data-key', res.data.id);
      } else if (i >= 0) { list.splice(i, 1); reconcileSoon(200); }
      f.reset(); f.removeAttribute('data-fly-touched');
      render(); saveSoon();
    } catch (err) {
      const i = list.indexOf(temp); if (i >= 0) list.splice(i, 1);
      render();
      const d = f.closest('details.compose'); if (d && f.isConnected) d.open = true;
      toast('не сохранилось. ' + ru(err));
    } finally { pendingInserts[table] = Math.max(0, (pendingInserts[table] || 1) - 1); }
  });
}
async function editItem(f, fd, val){
  const table = f.dataset.table, id = f.dataset.id, it = find(table, id); if (!it) return;
  const keep = fd.getAll('keep');
  const input = f.querySelector('input[type=file]');
  const single = ['wishes', 'date_ideas', 'recreate_pics'].includes(table);
  const max = table === 'diary_entries' ? 6 : table === 'watch_items' ? 10 : 1;
  setBusy(f, true, 'сохраняем…');
  let fresh = [], patch;
  try {
    if (single) {
      fresh = await prepPhotos(input, 1);
      const photo = (fresh[0] && fresh[0].path) || keep[0] || '';
      if (table === 'recreate_pics' && !photo) throw new Error('нужна фотография');
      if (table === 'wishes') patch = { name: val('name'), link: safeLink(val('link')), price: val('price'), note: val('note'), image_path: photo };
      else if (table === 'date_ideas') patch = { title: val('title'), link: safeLink(val('link')), note: val('note'), image_path: photo };
      else patch = { title: val('title'), note: val('note'), image_path: photo };
    } else {
      const room = max - keep.length;
      fresh = room > 0 ? await prepPhotos(input, room) : [];
      const photos = [...keep, ...fresh.map(p => p.path)];
      if (table === 'diary_entries') {
        if (val('date') && !parseDate(val('date'))) throw new Error('дата в формате дд/мм/гггг');
        if (!val('text') && !photos.length) throw new Error('напишите текст или добавьте фото');
        patch = { text: val('text'), entry_date: val('date') ? isoFromRu(val('date')) : today(), photos };
      } else patch = { title: val('title'), kind: val('kind'), description: val('description'), link: safeLink(val('link')), images: photos };
    }
  } catch (err) { setBusy(f, false); throw err; }
  const before = { ...it };
  Object.assign(it, patch);
  S.editing = null; f.removeAttribute('data-fly-busy'); f.removeAttribute('data-fly-touched');
  render(); saveSoon();
  guarded(async () => {
    try {
      await pushPhotos(fresh);
      const { error } = await sb.from(table).update(patch).eq('id', id);
      if (error) throw error;
    } catch (err) { Object.assign(it, before); render(); saveSoon(); toast('изменения не сохранились. ' + ru(err)); }
  });
}

document.addEventListener('submit', async e => {
  const f = e.target; if (!f.dataset || !f.dataset.form) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (f.hasAttribute('data-fly-busy')) return;
  const kind = f.dataset.form, fd = new FormData(f);
  const val = k => String(fd.get(k) || '').trim();
  try {
    if (kind === 'auth') {
      const email = val('email'); S.authEmail = email;
      setBusy(f, true);
      try {
        if (S.authMode === 'forgot') {
          const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
          if (error) throw error;
          toast('если такая почта есть, мы отправили письмо со ссылкой');
        } else if (S.authMode === 'up') {
          if (val('password') !== val('password2')) throw new Error('пароли не совпадают');
          const { data, error } = await sb.auth.signUp({ email, password: val('password'), options: { data: { name: val('name') }, emailRedirectTo: location.origin + location.pathname } });
          if (error) throw error;
          if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('эта почта уже зарегистрирована. попробуйте войти');
          if (!(data && data.session)) { S.authMode = 'sent'; f.removeAttribute('data-fly-touched'); setBusy(f, false); render(); return; }
        } else {
          const { error } = await sb.auth.signInWithPassword({ email, password: val('password') });
          if (error) {
            if (String(error.code) === 'email_not_confirmed' || /not confirmed/i.test(error.message || '')) { S.authMode = 'sent'; f.removeAttribute('data-fly-touched'); setBusy(f, false); render(); toast('почта ещё не подтверждена'); return; }
            throw error;
          }
          f.removeAttribute('data-fly-touched');
        }
      } finally { if (f.isConnected) setBusy(f, false); }
      return;
    }
    if (kind === 'resend') {
      setBusy(f, true);
      try {
        const { error } = await sb.auth.resend({ type: 'signup', email: S.authEmail, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        toast('письмо отправлено ещё раз');
      } finally { setBusy(f, false); }
      return;
    }
    if (kind === 'reset') {
      if (val('password') !== val('password2')) throw new Error('пароли не совпадают');
      setBusy(f, true);
      try {
        const { error } = await sb.auth.updateUser({ password: val('password') });
        if (error) throw error;
      } finally { setBusy(f, false); }
      S.recovery = false; f.removeAttribute('data-fly-touched');
      history.replaceState(null, '', location.pathname);
      toast('пароль обновлён');
      if (S.user && !S.entered) await enter(); else render();
      return;
    }
    if (kind === 'create' || kind === 'join') {
      setBusy(f, true);
      try {
        const name = me().name || (S.user.user_metadata && S.user.user_metadata.name) || 'ты';
        const { error } = kind === 'create'
          ? await sb.rpc('create_couple', { p_name: name })
          : await sb.rpc('join_couple', { p_code: val('code'), p_name: name });
        if (error) throw error;
        f.removeAttribute('data-fly-touched');
        await refreshAll(); if (S.couple) subscribe();
      } finally { if (f.isConnected) setBusy(f, false); }
      return;
    }
    if (kind === 'when') { const out = document.querySelector('#whenOut'); if (out) out.innerHTML = await whenResult(val('date')); return; }
    if (kind === 'start') {
      if (val('date') && !parseDate(val('date'))) throw new Error('дата начала в формате дд/мм/гггг');
      const patch = { start_date: val('date') ? isoFromRu(val('date')) : null, start_time: val('time') || null };
      const before = { start_date: S.couple.start_date, start_time: S.couple.start_time };
      Object.assign(S.couple, patch); f.removeAttribute('data-fly-touched');
      const d = f.closest('details'); if (d && patch.start_date) d.open = false;
      if (document.activeElement && f.contains(document.activeElement)) document.activeElement.blur();
      render(); saveSoon();
      guarded(async () => {
        try { const { error } = await sb.from('couples').update(patch).eq('id', S.couple.id); if (error) throw error; }
        catch (err) { Object.assign(S.couple, before); render(); saveSoon(); toast('дата не сохранилась. ' + ru(err)); }
      });
      return;
    }
    if (kind === 'profile') {
      const bd = val('birthday');
      if (bd && !parseDate(bd)) throw new Error('дата рождения в формате дд/мм/гггг');
      const profile = { ...(me().profile || {}) };
      PFIELDS.forEach(([k]) => { profile[k] = val(k); });
      profile.avatar = val('avatar'); profile.series = val('series'); profile.anime = val('anime'); profile.cartoon = val('cartoon');
      if (profile.birth_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.birth_time)) throw new Error('время рождения в формате чч:мм');
      const patch = { name: val('name') || me().name, gender: val('gender'), call_partner: val('call_partner'), birthday: bd, profile };
      const before = { ...me() };
      S.members[S.user.id] = { ...me(), ...patch }; S.profileEdit = false;
      f.removeAttribute('data-fly-touched');
      if (document.activeElement && f.contains(document.activeElement)) document.activeElement.blur();
      render(); saveSoon(); toast('профиль сохранён');
      const ws = LIVE.querySelector('.workspace'); if (ws) { const top = ws.getBoundingClientRect().top + window.scrollY; if (window.scrollY > top) window.scrollTo(0, top); }
      guarded(async () => {
        try { const { error } = await sb.from('profiles').update(patch).eq('id', S.user.id); if (error) throw error; }
        catch (err) { S.members[S.user.id] = before; render(); saveSoon(); toast('профиль не сохранился. ' + ru(err)); }
      });
      return;
    }
    if (kind === 'edit') { await editItem(f, fd, val); return; }
    if (ADD[kind]) { await addItem(f, kind, val); return; }
  } catch (err) { toast(ru(err)); }
}, true);

/* плавное закрытие блока «добавить…» */
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('details.compose > summary'); if (!s) return;
  const d = s.parentElement, c = d.querySelector('.compose-content');
  if (!d.open || !c || !c.animate || calm()) return;
  e.preventDefault();
  if (d.__closing) return; d.__closing = true;
  const a = c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px) scale(.985)' }], { duration: 170, easing: 'cubic-bezier(.4,0,1,1)' });
  a.onfinish = a.oncancel = () => { d.open = false; d.__closing = false; };
});

/* ---------- расчёт натальной карты подгружает таблицы только когда нужен ---------- */
const realAstro = astroShow;
let ephLoading = null;
astroShow = function(mode){
  if (window.__hasEph9 && window.__hasEph9()) return realAstro(mode);
  const out = document.getElementById('astroOut');
  if (out && !ephLoading) out.textContent = 'считаем…';
  ephLoading = ephLoading || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'js/eph9.js'; s.onload = res; s.onerror = () => { ephLoading = null; rej(new Error('load failed')); };
    document.head.appendChild(s);
  });
  ephLoading.then(() => realAstro(mode)).catch(() => { if (out) out.textContent = 'не удалось загрузить таблицы. проверьте интернет и нажмите ещё раз.'; });
};

/* ---------- запуск ---------- */
async function start(){
  const h = location.hash || '';
  if (h.includes('type=recovery')) S.recovery = true;
  let linkError = '';
  if (h.includes('error=')) { const p = new URLSearchParams(h.slice(1)); linkError = ru({ code: p.get('error_code'), message: (p.get('error_description') || '').replace(/\+/g, ' ') }); history.replaceState(null, '', location.pathname); }
  // мгновенный старт: показываем сохранённую копию, пока проверяется сессия
  let early = false;
  try {
    const last = localStorage.getItem(CACHE_VER + 'last');
    if (last && !S.recovery && !linkError) {
      S.user = { id: last, user_metadata: {} };
      const c = readCache();
      if (c) { hydrate(c); S.tab = tabFromHash() || (TAB_KEYS.includes(c.tab) ? c.tab : 'home'); render(); early = true; }
      else S.user = null;
    }
  } catch (e) { S.user = null; }
  const { data } = await sb.auth.getSession();
  const sessionUser = (data.session && data.session.user) || null;
  if (early && !sessionUser) { dropCache(S.user.id); try { localStorage.removeItem(CACHE_VER + 'last'); } catch (e) {} S.couple = null; S.data = {}; S.members = {}; }
  S.user = sessionUser;
  sb.auth.onAuthStateChange((ev, session) => {
    // без await внутри: так рекомендует библиотека, иначе запросы могут зависнуть
    setTimeout(async () => {
      if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; render(); return; }
      if (ev === 'SIGNED_IN' && session && !S.entered) {
        S.user = session.user; S.authMode = 'in';
        if (!S.recovery) { try { history.replaceState({ il: 0 }, '', '#/' + S.tab); } catch (e) {} }
        await enter();
      }
      if (ev === 'SIGNED_OUT') {
        S.user = null; S.entered = false; S.couple = null; S.data = {}; S.members = {}; S.authMode = 'in';
        if (S.chan) { try { sb.removeChannel(S.chan); } catch (e) {} S.chan = null; }
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
        render();
      }
    }, 0);
  });
  if (S.user) {
    const c = readCache();
    S.tab = tabFromHash() || (c && TAB_KEYS.includes(c.tab) ? c.tab : 'home');
    try { history.replaceState({ il: 0 }, '', S.recovery ? location.href : '#/' + S.tab); } catch (e) {}
    await enter();
  } else render();
  if (linkError) toast(linkError);
}
start().catch(err => { try { render(); } catch (e) {} toast(ru(err)); });

document.addEventListener('touchstart', () => {}, { passive: true });   // чтобы нажатое состояние кнопок работало в Safari

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // с задержкой: сохранение копии сайта не должно мешать первым секундам работы
  window.addEventListener('load', () => { setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 9000); });
}
})();
