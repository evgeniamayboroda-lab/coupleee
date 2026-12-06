
/* ===== settings ===== */
const CONFIG = {
  url: 'https://mzvvkenruwroglrxshfe.supabase.co',
  key: 'sb_publishable_627mdWI-xyAiTkYV1Mkifw_PEV3GS7A',
  nasaKey: 'DEMO_KEY',          // replace with your nasa key later
  bucket: 'couple-photos'
};
const sb = supabase.createClient(CONFIG.url, CONFIG.key);

/* ===== constants and helpers ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeLink = v => { v = String(v||'').trim(); if(!v) return ''; if(!/^[a-z]+:\/\//i.test(v)) v = 'https://' + v; return /^https:\/\//i.test(v) ? v : ''; };
const domainOf = u => { try { return new URL(u).hostname.replace(/^www\./,''); } catch(e) { return ''; } };
const pad = n => String(n).padStart(2,'0');
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const ruToday = () => { const d = new Date(); return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(); };
const ruDate = iso => { if(!iso) return ''; const [y,m,d] = String(iso).split('-'); return `${d}/${m}/${y}`; };
const isoFromRu = str => { const p = parseDate(str); return p ? `${p.y}-${String(p.mo).padStart(2,'0')}-${String(p.d).padStart(2,'0')}` : ''; };
document.addEventListener('input', e => {
  const t = e.target;
  if (!t || t.tagName !== 'INPUT' || t.placeholder !== 'дд/мм/гггг') return;
  const d = t.value.replace(/\D/g, '').slice(0, 8);
  let out = d.slice(0, 2);
  if (d.length > 2) out += '/' + d.slice(2, 4);
  if (d.length > 4) out += '/' + d.slice(4, 8);
  if (out !== t.value) t.value = out;
});
const TABS = [['home','главная'],['diary','дневник'],['wishes','вишлистик'],['watch','смотрелки'],['dates','сделать вместе'],['recreate','хочу повторить'],['matrix','матрица судьбы'],['profile','профиль']];
const LIFE = {1:'лидер, любит начинать первой',2:'нежность и тонкое чувство партнёра',3:'радость, смех и новые идеи',4:'опора и надёжность',5:'свобода и приключения',6:'забота и уют',7:'глубина и немного загадок',8:'сила и стабильность',9:'щедрость и мудрость',11:'интуиция и особая связь',22:'строитель мечты',33:'безусловная любовь'};
const PFIELDS = [
 ['birth_city','город рождения · необязательно','text'],['birth_time','время рождения · необязательно','text'],
  ['about','о себе','textarea'],['dream','мечта','textarea'],['date','идеальное свидание','textarea'],
  ['song','любимая песня','text'],['film','любимый фильм','text'],['book','любимая книга','text'],
  ['food','любимая еда','text'],['color','любимый цвет','text'],['hobby','хобби','text'],
  ['place','любимое место','text'],['love','как я чувствую любовь','select'],
  ['fear','чего я немного боюсь','text'],['thanks','за что я хочу сказать спасибо партнёру','textarea']
];
const LOVE = ['слова и комплименты','время вдвоём','подарки','помощь и забота','прикосновения и объятия','сюрпризы'];
const S = { user:null, entered:false, couple:null, members:{}, data:{}, urls:{}, chan:null, tab:'home', wishView:'me', profView:'me', authMode:'in', pending:false };
const tabTrail=['home']; let tabCursor=0;
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

function toast(m){ const t=$('#toast'); t.textContent=String(m).toLowerCase(); t.style.display='block'; clearTimeout(toast.t); toast.t=setTimeout(()=>t.style.display='none',3500); }
function isEditing(){ const a=document.activeElement, m=$('main'); return !!(a && m && m.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); }
function refresh(){ if(isEditing()){ S.pending=true; return; } render(); }
document.addEventListener('focusout', () => { if(S.pending){ S.pending=false; setTimeout(()=>{ if(!isEditing()) render(); }, 50); } });

/* ===== people ===== */
const me = () => S.members[S.user.id] || {};
const partnerId = () => (S.couple?.memberIds || []).find(x => x !== S.user.id);
const partner = () => S.members[partnerId()] || {};
const nameOf = id => id === S.user?.id ? (me().name || 'ты') : (S.members[id]?.name || 'партнёр');
/* несколько прозвищ через запятую: каждый день показывается одно из них */
const nickList = s => String(s||'').split(/[,;\/\n]+/).map(x=>x.trim()).filter(Boolean);
const pickNick = s => { const l = nickList(s); return l.length ? l[Math.floor(Date.now()/864e5) % l.length] : ''; };
const partnerLabel = () => pickNick(me().call_partner) || partner().name || 'партнёр';
const myLabel = () => pickNick(partner().call_partner) || me().name || 'ты';
/* под именем в профиле — как этого человека зовёт его партнёр */
const givenNick = m => { const other = (m && m.id) === S.user?.id ? partner() : me(); return nickList(other.call_partner).join(', '); };
const partnerListName = () => partner().gender === 'девушка' ? 'её вишлистик' : partner().gender === 'парень' ? 'его вишлистик' : 'вишлистик партнёра';
const partnerWord = () => partner().gender === 'девушка' ? 'её' : 'его';

/* ===== photos (private bucket, signed links) ===== */
function allPhotoPaths(){
  const d = S.data, out = [];
  (d.diary||[]).forEach(x => out.push(...(x.photos||[])));
  (d.wishes||[]).forEach(x => out.push(x.image_path));
  (d.dates||[]).forEach(x => out.push(x.image_path));
  (d.recreate||[]).forEach(x => out.push(x.image_path));
  (d.watch||[]).forEach(x => out.push(...(x.images||[])));
  return out.filter(Boolean);
}
async function signUrls(paths){
  const need = [...new Set(paths.filter(p => p && !S.urls[p]))];
  if (!need.length) return false;
  const { data } = await sb.storage.from(CONFIG.bucket).createSignedUrls(need, 3600);
  (data||[]).forEach(d => { if (d && d.signedUrl) S.urls[d.path] = d.signedUrl; });
  return true;
}
const url = p => S.urls[p] || '';
const imgTag = (p, style) => url(p) ? `<img src="${url(p)}" alt="" decoding="async" loading="lazy" ${style?`style="${style}"`:''}>` : '';
async function compress(file){
  const img = new Image(), src = URL.createObjectURL(file);
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
  const r = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(src);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
}
async function uploadPhotos(input, max){
  if (!input || !input.files || !input.files.length) return [];
  const paths = [];
  for (const f of Array.from(input.files).slice(0, max || 6)) {
    const blob = await compress(f);
    const path = `${S.couple.id}/${newId()}.jpg`;
    const { error } = await sb.storage.from(CONFIG.bucket).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

/* ===== loading data ===== */
async function loadCouple(){
  const { data: mine } = await sb.from('couple_members').select('couple_id').eq('user_id', S.user.id).limit(1);
  if (!mine || !mine.length) { S.couple = null; return; }
  const cid = mine[0].couple_id;
  const { data: c } = await sb.from('couples').select('*').eq('id', cid).single();
  const { data: mm } = await sb.from('couple_members').select('user_id').eq('couple_id', cid);
  S.couple = { ...c, memberIds: (mm||[]).map(x => x.user_id) };
}
async function loadAll(){
  const cid = S.couple.id;
  const q = t => sb.from(t).select('*').eq('couple_id', cid).order('created_at', { ascending:false });
  const [d, w, dt, rc, wt, pr] = await Promise.all([
    q('diary_entries'), q('wishes'), q('date_ideas'), q('recreate_pics'), q('watch_items'),
    sb.from('profiles').select('*').in('id', S.couple.memberIds)
  ]);
  S.data = { diary: d.data||[], wishes: w.data||[], dates: dt.data||[], recreate: rc.data||[], watch: wt.data||[] };
  S.members = {};
  (pr.data||[]).forEach(p => S.members[p.id] = p);
  render();
  if (await signUrls(allPhotoPaths())) render();
}
async function refreshAll(){
  await loadCouple();
  if (!S.couple) { S.data = {}; render(); return; }
  await loadAll();
}
let reloadT;
const scheduleReload = () => { clearTimeout(reloadT); reloadT = setTimeout(refreshAll, 300); };
function subscribe(){
  if (S.chan) sb.removeChannel(S.chan);
  const ch = sb.channel('couple-' + S.couple.id);
  ['diary_entries','wishes','date_ideas','recreate_pics','watch_items','profiles','couples'].forEach(t =>
    ch.on('postgres_changes', { event:'*', schema:'public', table:t }, scheduleReload));
  ch.subscribe();
  S.chan = ch;
}
async function enter(){
  if (S.entered) return;
  S.entered = true;
  await sb.from('profiles').upsert({ id: S.user.id, name: S.user.user_metadata?.name || '' }, { onConflict:'id', ignoreDuplicates:true });
  await loadCouple();
  if (S.couple) { subscribe(); await loadAll(); } else render();
}

/* Keep the original text selectable; its two duplicates only bleed at selected stroke ends. */
function inkText(text,pressed=false){
  const value=esc(text);
  return `<span class="ink-text ${pressed?'ink-pressed':''}"><span class="ink-core">${value}</span><span class="ink-halo" aria-hidden="true">${value}</span><span class="ink-tail" aria-hidden="true">${value}</span></span>`;
}
function interlinkedLockup(){
  return `<h1 class="interlinked-lockup" aria-label="связаны — interlinked"><span class="lockup-main" aria-hidden="true">${inkText('связаны')}</span><span class="lockup-thread" aria-hidden="true">interlinked</span></h1>`;
}

function flowerMark(){return `<svg class="brand-flower" viewBox="0 0 36 42" fill="none" aria-hidden="true"><path d="M18 38V20M18 29C9 29 7 22 8 18C15 18 18 23 18 29ZM18 32C26 31 29 25 28 21C22 22 18 26 18 32Z" stroke="currentColor" stroke-width="1.1"/><path d="M18 19C2 12 9 0 18 10C26-2 35 10 21 18C36 18 31 32 20 22C12 35 2 23 15 19Z" fill="currentColor" fill-opacity=".7"/><circle cx="18" cy="18" r="3" fill="#e8deb9"/></svg>`;}
function brandHTML(){return `<div class="brand"><svg class="brand-link" viewBox="0 0 32 24" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="2" height="2" fill="#779681"/><rect x="4" y="0" width="2" height="2" fill="#779681"/><rect x="10" y="0" width="2" height="2" fill="#779681"/><rect x="12" y="0" width="2" height="2" fill="#779681"/><rect x="0" y="2" width="2" height="2" fill="#779681"/><rect x="2" y="2" width="2" height="2" fill="#779681"/><rect x="4" y="2" width="2" height="2" fill="#779681"/><rect x="6" y="2" width="2" height="2" fill="#779681"/><rect x="8" y="2" width="2" height="2" fill="#779681"/><rect x="10" y="2" width="2" height="2" fill="#779681"/><rect x="12" y="2" width="2" height="2" fill="#779681"/><rect x="14" y="2" width="2" height="2" fill="#779681"/><rect x="16" y="2" width="2" height="2" fill="#779681"/><rect x="0" y="4" width="2" height="2" fill="#779681"/><rect x="2" y="4" width="2" height="2" fill="#779681"/><rect x="4" y="4" width="2" height="2" fill="#779681"/><rect x="6" y="4" width="2" height="2" fill="#779681"/><rect x="8" y="4" width="2" height="2" fill="#779681"/><rect x="10" y="4" width="2" height="2" fill="#779681"/><rect x="12" y="4" width="2" height="2" fill="#779681"/><rect x="14" y="4" width="2" height="2" fill="#779681"/><rect x="16" y="4" width="2" height="2" fill="#779681"/><rect x="2" y="6" width="2" height="2" fill="#779681"/><rect x="4" y="6" width="2" height="2" fill="#779681"/><rect x="6" y="6" width="2" height="2" fill="#779681"/><rect x="8" y="6" width="2" height="2" fill="#779681"/><rect x="10" y="6" width="2" height="2" fill="#779681"/><rect x="12" y="6" width="2" height="2" fill="#779681"/><rect x="14" y="6" width="2" height="2" fill="#779681"/><rect x="4" y="8" width="2" height="2" fill="#779681"/><rect x="6" y="8" width="2" height="2" fill="#779681"/><rect x="8" y="8" width="2" height="2" fill="#779681"/><rect x="10" y="8" width="2" height="2" fill="#779681"/><rect x="12" y="8" width="2" height="2" fill="#779681"/><rect x="6" y="10" width="2" height="2" fill="#779681"/><rect x="8" y="10" width="2" height="2" fill="#779681"/><rect x="10" y="10" width="2" height="2" fill="#779681"/><rect x="8" y="12" width="2" height="2" fill="#779681"/><rect x="14" y="8" width="2" height="2" fill="#b981a0"/><rect x="16" y="8" width="2" height="2" fill="#b981a0"/><rect x="22" y="8" width="2" height="2" fill="#b981a0"/><rect x="24" y="8" width="2" height="2" fill="#b981a0"/><rect x="12" y="10" width="2" height="2" fill="#b981a0"/><rect x="14" y="10" width="2" height="2" fill="#b981a0"/><rect x="16" y="10" width="2" height="2" fill="#b981a0"/><rect x="18" y="10" width="2" height="2" fill="#b981a0"/><rect x="20" y="10" width="2" height="2" fill="#b981a0"/><rect x="22" y="10" width="2" height="2" fill="#b981a0"/><rect x="24" y="10" width="2" height="2" fill="#b981a0"/><rect x="26" y="10" width="2" height="2" fill="#b981a0"/><rect x="28" y="10" width="2" height="2" fill="#b981a0"/><rect x="12" y="12" width="2" height="2" fill="#b981a0"/><rect x="14" y="12" width="2" height="2" fill="#b981a0"/><rect x="16" y="12" width="2" height="2" fill="#b981a0"/><rect x="18" y="12" width="2" height="2" fill="#b981a0"/><rect x="20" y="12" width="2" height="2" fill="#b981a0"/><rect x="22" y="12" width="2" height="2" fill="#b981a0"/><rect x="24" y="12" width="2" height="2" fill="#b981a0"/><rect x="26" y="12" width="2" height="2" fill="#b981a0"/><rect x="28" y="12" width="2" height="2" fill="#b981a0"/><rect x="14" y="14" width="2" height="2" fill="#b981a0"/><rect x="16" y="14" width="2" height="2" fill="#b981a0"/><rect x="18" y="14" width="2" height="2" fill="#b981a0"/><rect x="20" y="14" width="2" height="2" fill="#b981a0"/><rect x="22" y="14" width="2" height="2" fill="#b981a0"/><rect x="24" y="14" width="2" height="2" fill="#b981a0"/><rect x="26" y="14" width="2" height="2" fill="#b981a0"/><rect x="16" y="16" width="2" height="2" fill="#b981a0"/><rect x="18" y="16" width="2" height="2" fill="#b981a0"/><rect x="20" y="16" width="2" height="2" fill="#b981a0"/><rect x="22" y="16" width="2" height="2" fill="#b981a0"/><rect x="24" y="16" width="2" height="2" fill="#b981a0"/><rect x="18" y="18" width="2" height="2" fill="#b981a0"/><rect x="20" y="18" width="2" height="2" fill="#b981a0"/><rect x="22" y="18" width="2" height="2" fill="#b981a0"/><rect x="20" y="20" width="2" height="2" fill="#b981a0"/></svg><span class="brand-name">мы.</span></div>`;}
function vineHTML(){return `<svg class="corner-vine" viewBox="0 0 130 230" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width=".8"><path d="M56 228C60 169 23 161 49 114C72 74 40 61 62 24C74 2 102 12 86 31C75 43 60 22 76 18M49 116C13 111-1 79 9 70C33 77 48 90 49 116ZM52 142C86 134 104 109 94 96C70 106 54 120 52 142ZM59 73C81 67 104 45 98 32C76 38 60 54 59 73ZM49 172C22 166 10 143 18 133C40 140 49 153 49 172ZM58 194C84 185 92 166 84 155C66 163 58 180 58 194Z"/><path d="M37 189C11 210-9 183 8 175M50 123C93 155 128 126 110 110M41 91C5 78 7 43 23 43C38 43 35 62 23 59"/></g></svg>`;}
function decorative(s){return `<div class="decorative" aria-hidden="true"><span class="decor-orn"></span><span class="decor-lace"></span><span class="decor-sticker"></span><span class="decor-caption">${esc(s)}<small>˚ ༘ ♡ ⋆｡˚</small></span><span class="decor-spark">✧</span></div>`;}
function pageHeading(){const content={home:[],diary:['дневник','страницы о нас.','большие дни, тихие вечера и всё, что хочется запомнить.','lately, with you'],wishes:['маленькие желания','немного мечтать.','подсказки для того, кто знает вас лучше всех.','a little wish'],watch:['смотреть вместе','ещё одну серию?','фильмы, аниме и истории, которые хочется разделить.','one more'],dates:['сделать вместе','давай устроим день.','наши «однажды» — от прогулки до маленького приключения.','someday, us'],recreate:['фотовдохновение','а теперь — мы.','сохранить идею. повторить по-своему. оставить себе.','picture us'],matrix:['ещё о нас','матрица судьбы.','немного магии чисел — просто ради любопытства.','written in stars'],when:['в этот день','помнишь тот день?','важная дата, наши воспоминания и маленькое окно в космос.','on this day'],profile:['личное','узнавать тебя.','мечты, привычки и ещё тысяча причин любить.','all about you']}[S.tab]||[];return content.length?`<div class="page-heading"><div><div class="eyebrow">${content[0]}</div><h1>${inkText(content[1])}</h1><p>${content[2]}</p></div>${decorative(content[3])}</div>`:'';}
function emptyState(title,text){return `<div class="empty-state"><div class="empty-flower">${vineHTML().replace('class="corner-vine"','style="width:95px;height:107px"')}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;}
function composeHTML(title,formHTML){return `<details class="compose"><summary>${esc(title)}</summary><div class="compose-content">${formHTML}</div></details>`;}
function noImage(){return `<div class="noimg">${flowerMark()}<span>место для маленькой истории</span></div>`;}
function simpleDate(s){if(!s)return '';const d=new Date(s+'T12:00:00');return isNaN(d)?s:d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});}


/* ===== html blocks ===== */
function authHTML(){
  const up=S.authMode==='up', forgot=S.authMode==='forgot';
  const title=forgot?'вспомним пароль.':up?'начнём нашу историю.':'love.love.love.';
  const sub=forgot?'напишите почту — пришлём ссылку, чтобы придумать новый пароль.':up?'сначала ваш аккаунт, потом — ваше общее пространство.':'ваш маленький мир уже ждёт.';
  const seg=forgot?'<div class="seg"><button data-act="mode" data-m="in">назад ко входу</button></div>':`<div class="seg"><button data-act="mode" data-m="in" class="${!up?'on':''}">войти</button><button data-act="mode" data-m="up" class="${up?'on':''}">регистрация</button></div>`;
  const nameField=up?'<label>имя<input name="name" required maxlength="40" autocomplete="given-name"></label>':'';
  const emailField='<label>эл. почта<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>';
  const passFields=forgot?'':`<label>пароль<input name="password" type="password" required minlength="6" autocomplete="${up?'new-password':'current-password'}" placeholder="минимум 6 символов"></label>${up?'<label>повторите пароль<input name="password2" type="password" required minlength="6" autocomplete="new-password" placeholder="ещё раз тот же пароль"></label>':''}`;
  const forgotLink=(!up&&!forgot)?'<button type="button" class="ghost" data-act="mode" data-m="forgot">забыли пароль?</button>':'';
  const btn=forgot?'отправить ссылку':up?'начать историю':'войти в наш мир';
  return `<div class="auth-wrap"><div class="auth-story">${brandHTML()}<div class="eyebrow">маленький мир для двоих</div><h1>а люди<br><em>любят...</em></h1><p class="poem">они стоят с букетами в метро<br>как будто ждали свидания целый год<br>люди любят хрусталь и столовое серебро<br>достают на юбилей, покупают коньяк и торт<br>люди любят, хватают гантели, крутят педали<br>по утрам терпеливо выгуливают собак<br>вы думали люди не любят? не угадали…<br>люди любят, да ещё как!</p>${decorative('all the little things')}<div class="auth-plant"><div class="orchid orchid-3" role="img" aria-label="розовая орхидея"></div></div></div><section class="auth-form"><h2>${title}</h2><p class="sub">${sub}</p>${seg}<form data-form="auth">${nameField}${emailField}${passFields}${forgotLink}<button>${btn}</button></form><div class="auth-note">для вас. для двоих. для всех маленьких вещей.</div></section></div>`;
}
function resetHTML(){
  return `<main class="pair-layout"><section class="card"><div class="eyebrow">почти готово</div><h2>новый пароль.</h2><p class="sub">придумайте пароль и повторите его, чтобы точно не ошибиться.</p><form data-form="reset"><label>новый пароль<input name="password" type="password" required minlength="6" autocomplete="new-password" placeholder="минимум 6 символов"></label><label>повторите пароль<input name="password2" type="password" required minlength="6" autocomplete="new-password"></label><button>сохранить пароль</button></form></section></main>`;
}
function pairHTML(){
  return `<main class="pair-layout"><div class="pair-brand">${brandHTML()}<button class="ghost" data-act="signout">выйти из аккаунта</button></div><div class="eyebrow">приветики</div><h1>у каждой истории<br><em>есть начало.</em></h1><p class="sub">создайте место для вас двоих или присоединитесь к партнёру по его коду. дневник, желания и растение станут общими.</p><div class="pair-grid"><section class="card"><div class="eyebrow">с чистой страницы</div><h2>наше место.</h2><p class="sub">создайте пару и передайте код своему человеку.</p><form data-form="create"><button>создать и получить код</button></form></section><section class="card"><div class="eyebrow">вас уже ждут</div><h2>у меня есть код.</h2><form data-form="join"><label>код от партнёра<input name="code" required maxlength="8" autocomplete="off" placeholder="ваш общий код"></label><button>присоединиться</button></form></section></div></main>`;
}
function daysInfo(){
  const c = S.couple; if (!c || !c.start_date) return null;
  const start = new Date(`${c.start_date}T${c.start_time || '00:00'}`);
  if (isNaN(start)) return null;
  const ms = Date.now() - start.getTime(), total = Math.floor(Math.abs(ms)/1000);
  return { future: ms < 0, d: Math.floor(total/86400), h: Math.floor(total%86400/3600), m: Math.floor(total%3600/60), s: total%60 };
}
function clockHTML(info){
  const v=info||{d:0,h:0,m:0,s:0};
  return `<div class="sr-only" id="clabel">${info&&info.future?'до начала':'вместе уже'}</div><div class="clock"><div class="unit"><b id="cd">${v.d}</b><span>дней</span></div><div class="unit"><b id="ch">${pad(v.h)}</b><span>часов</span></div><div class="unit"><b id="cm">${pad(v.m)}</b><span>минут</span></div><div class="unit"><b id="cs">${pad(v.s)}</b><span>секунд</span></div></div>`;
}
function updateCounter(){
  const info = daysInfo(); if (!info) return;
  const set = (id, v) => { const el = $('#'+id); if (el && el.__v !== String(v)) { el.__v = String(v); if(el.hasAttribute('data-bitmap11')) el.innerHTML=pixelText11(v); else el.textContent=v; } };
  set('cd', info.d); set('ch', pad(info.h)); set('cm', pad(info.m)); set('cs', pad(info.s));
  set('clabel', info.future ? 'до начала' : 'вместе уже');
}
setInterval(() => { if (document.visibilityState === 'visible') updateCounter(); }, 1000);

function profileGardenDone(member){
  if(!member) return false;
  const p=member.profile||{};
  const hasEssentials = String(member.name||'').trim() && String(member.birthday||'').trim();
  const hasMore = [p.about,p.dream,p.date,p.song,p.film,p.book,p.anime,p.series,p.cartoon,p.food,p.color,p.hobby,p.place,p.love,p.fear,p.thanks,p.birth_city,p.birth_time,p.avatar].some(v=>String(v||'').trim());
  return !!(hasEssentials && hasMore);
}
function gardenTaskBreakdown(){
  const d=S.data||{}, members=Object.values(S.members||{});
  const diary=(d.diary||[]).length;
  const wishes=(d.wishes||[]).filter(x=>x.gifted).length;
  const dates=(d.dates||[]).filter(x=>x.done).length;
  const recreate=(d.recreate||[]).filter(x=>x.done).length;
  const watch=(d.watch||[]).filter(x=>x.watched).length;
  const profiles=members.filter(profileGardenDone).length;
  const total=profiles+diary+wishes+dates+recreate+watch;
  return {profiles,diary,wishes,dates,recreate,watch,total};
}
function points(){ return gardenTaskBreakdown().total; }
/* общий сад растёт по одной стадии за одно выполненное маленькое дело. */
const GARDEN_STEPS = 20;
const GARDEN_LABELS = Object.freeze(["пустой горшочек.", "просыпается семечко.", "первый росток.", "раскрываются маленькие листочки.", "листочки растут.", "появляется новая зелень.", "раскидываются листочки.", "первый бутон.", "бутон тянется к свету.", "лепестки раскрываются.", "первая лилия.", "лилия становится пышнее.", "второй бутон.", "две лилии.", "букет обрастает зеленью.", "новый розовый бутон.", "цветы и завитки.", "букет становится гуще.", "ещё больше бутонов.", "распускается третья лилия.", "наш маленький букет расцвёл."]);
const GARDEN_SPRITES = Object.freeze(["assets/garden/stage-00.webp", "assets/garden/stage-01.webp", "assets/garden/stage-02.webp", "assets/garden/stage-03.webp", "assets/garden/stage-04.webp", "assets/garden/stage-05.webp", "assets/garden/stage-06.webp", "assets/garden/stage-07.webp", "assets/garden/stage-08.webp", "assets/garden/stage-09.webp", "assets/garden/stage-10.webp", "assets/garden/stage-11.webp", "assets/garden/stage-12.webp", "assets/garden/stage-13.webp", "assets/garden/stage-14.webp", "assets/garden/stage-15.webp", "assets/garden/stage-16.webp", "assets/garden/stage-17.webp", "assets/garden/stage-18.webp", "assets/garden/stage-19.webp", "assets/garden/stage-20.webp"]);
function stageOf(p){ const n=Number(p); return Number.isFinite(n)?Math.max(0,Math.min(GARDEN_STEPS,Math.floor(n))):0; }
function gardenProgress(p){
  const done=Number.isFinite(Number(p))?Math.max(0,Math.floor(Number(p))):0;
  const step=stageOf(done), next=step<GARDEN_STEPS?done+1:null;
  return {step,next,label:GARDEN_LABELS[step],percent:step/GARDEN_STEPS*100,done};
}
function plantSVG(p){
 const g=gardenProgress(p);
 return `<div class="pixel-garden-shell"><div class="pixel-garden-screen"><div class="pixel-garden-label">relationship garden.exe</div><img class="garden-lily-sprite" src="${GARDEN_SPRITES[g.step]}" alt="${esc(g.label)}" width="280" height="300" draggable="false"></div><div class="garden-stage-row"><span class="garden-stage-pill"><b>stage ${g.step}</b><span>/ ${GARDEN_STEPS}</span></span><span class="garden-stage-pill"><span>completed</span><b>${g.done}</b></span></div></div>`;
}
function gardenPanelHTML(p){
  const g=gardenProgress(p), stats=gardenTaskBreakdown();
  return `<section class="plant-panel"><div class="eyebrow">наш маленький сад</div>${plantSVG(p)}<h2>${inkText(g.label)}</h2><p class="sub">каждое завершённое маленькое дело<br>добавляет одну новую стадию роста.</p><div class="plant-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${GARDEN_STEPS}" aria-valuenow="${g.step}" aria-label="рост цветка отношений"><span style="width:${g.percent}%"></span></div><div class="plant-progress"><span>стадия ${g.step} из ${GARDEN_STEPS} · выполнено: ${stats.total}</span><span>${g.step<GARDEN_STEPS?'следующая стадия — после ещё одного выполненного дела':'цветок полностью вырос'}</span></div><p class="garden-note">считаются: заполненный профиль, записи в дневнике и выполненные пункты из смотрелок, фоток для повторения, идей для свиданий и вишлистика.</p></section>`;
}

function parseDate(s){
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s||'').trim()); if (!m) return null;
  const d = +m[1], mo = +m[2], y = +m[3], dt = new Date(y, mo-1, d);
  if (dt.getDate()!==d || dt.getMonth()!==mo-1) return null;
  return { d, mo, y };
}
function reduceNum(n){ while (n > 9 && ![11,22,33].includes(n)) n = String(n).split('').reduce((a,c)=>a+ +c,0); return n; }
function lifePath(p){ return reduceNum([...`${p.d}${p.mo}${p.y}`].reduce((a,c)=>a+ +c,0)); }

function smallThings(n){
  const d=Math.abs(n)%100, last=d%10;
  if(d>10&&d<20) return 'маленьких вещей';
  if(last===1) return 'маленькая вещь';
  if(last>=2&&last<=4) return 'маленькие вещи';
  return 'маленьких вещей';
}
function homeHTML(){
  const c=S.couple,info=daysInfo(),p=points(),names=[myLabel(),partnerLabel()].join(' + ');
  const cards=[['wishes','вишлистик',S.data.wishes?.length||0],['dates','свидания',S.data.dates?.length||0],['watch','смотрелки',S.data.watch?.length||0],['recreate','фотоидеи',S.data.recreate?.length||0]];
  const recent=(S.data.diary||[])[0];
  return `<section class="world-hero"><div class="hero-sticker" aria-hidden="true"></div><span class="hero-tag" aria-hidden="true">a little archive of us<br>♡ 　since always</span><div class="eyebrow">${esc(names)} · наш маленький мир</div>${interlinkedLockup()}<p>любовь — это...</p>${decorative('little things')}${vineHTML()}</section><div class="home-grid"><section class="counter-panel"><div class="eyebrow">мы с тобой</div><h2>${inkText(info&&info.future?'до нашей истории…':'вместе уже')}</h2>${clockHTML(info)}<div class="since">${c.start_date?'с '+esc(simpleDate(c.start_date))+(c.start_time?' · '+esc(c.start_time.slice(0,5)):' · отсчёт от полуночи'):''}</div><details class="settings-disclosure" ${!c.start_date?'open':''}><summary>начало отношений</summary><form data-form="start" class="row"><label>дата начала<input name="date" required placeholder="дд/мм/гггг" inputmode="numeric" value="${esc(c.start_date?ruDate(c.start_date):'')}"></label><label>время · необязательно<input type="time" name="time" value="${esc((c.start_time||'').slice(0,5))}"></label><button>сохранить</button></form></details></section><div class="memory-collage" aria-hidden="true"><div class="collage-tape"></div><div class="mini-photo mini-photo-a"><span>little things</span></div><div class="mini-photo mini-photo-b"><span>you &amp; me ♡</span></div><div class="paper-love">in every<br><em>little thing.</em><small>♡ · 01</small></div><span class="pixel-heart">♥</span><div class="collage-blossom"></div></div>${gardenPanelHTML(p)}</div><section class="home-collections"><h2>${inkText('наши «однажды».')}</h2><div class="collection-strip">${cards.map(([id,t,count])=>`<button data-tab="${id}"><b>${t}</b><small>${count} ${smallThings(count)}</small></button>`).join('')}</div></section>${recent?`<section class="home-memory"><div class="meta">последняя страница · ${esc(simpleDate(recent.entry_date))}</div><div class="entry">${esc((recent.text||'наш момент, сохранённый в фотографиях.').slice(0,220))}</div><button class="ghost" data-tab="diary">открыть дневник</button></section>`:''}`;
}
const TABLE_KEY = { diary_entries:'diary', wishes:'wishes', watch_items:'watch', date_ideas:'dates', recreate_pics:'recreate' };
const isItemEditing = (table,id) => !!S.editing && S.editing.table===table && S.editing.id===id;
const editBtn = (table,it) => it.author_id===S.user.id ? `<button class="ghost" data-act="edit" data-table="${table}" data-id="${it.id}">изменить</button>` : '';
function editShell(table,id,inner){
  return `<form data-form="edit" data-table="${table}" data-id="${id}" data-key="${id}" class="edit-form">${inner}<div class="edit-actions"><button>сохранить</button><button type="button" class="ghost" data-act="cancel-edit">отмена</button></div></form>`;
}
function keepPhotos(paths){
  const list=(paths||[]).filter(Boolean);
  return list.length ? `<div class="keep-grid">${list.map(p=>`<label class="keep-item">${imgTag(p)}<span><input type="checkbox" name="keep" value="${esc(p)}" checked> оставить</span></label>`).join('')}</div>` : '';
}
function diaryEdit(it){
  return editShell('diary_entries',it.id,`<label>текст<textarea name="text">${esc(it.text||'')}</textarea></label><label>дата<input name="date" placeholder="дд/мм/гггг" inputmode="numeric" value="${ruDate(it.entry_date)}"></label>${keepPhotos(it.photos)}<label>добавить фото · до 6 всего<input type="file" accept="image/*" multiple></label>`);
}
function diaryHTML(){
  return composeHTML('новая запись в нашей истории',`<form data-form="diary"><label>маленькая вещь, которую хочется запомнить<textarea name="text" placeholder="сегодня с тобой…"></textarea></label><label>дата<input name="date" placeholder="дд/мм/гггг" inputmode="numeric" value="${ruToday()}"></label><label>фотографии<input type="file" accept="image/*" multiple></label><button>сохранить запись</button></form>`)+`<div class="diary-grid">${(S.data.diary||[]).length?(S.data.diary||[]).map(it=>isItemEditing('diary_entries',it.id)?diaryEdit(it):`<article class="diary-entry" data-key="${it.id}"><div class="meta">${esc(nameOf(it.author_id))} · ${esc(simpleDate(it.entry_date))}</div><div class="entry">${esc(it.text||'')}</div>${(it.photos||[]).length?`<div class="gallery">${it.photos.map(p=>imgTag(p)).join('')}</div>`:''}${it.author_id===S.user.id?`<div class="acts">${editBtn('diary_entries',it)}<button class="ghost" data-act="del" data-table="diary_entries" data-id="${it.id}">удалить</button></div>`:''}</article>`).join(''):emptyState('первая страница — ваша.','сохраните слова, фотографию или совсем маленький момент.')}</div>`;
}

function wishesHTML(){
  const mine=S.wishView==='me',owner=mine?S.user.id:partnerId(),items=(S.data.wishes||[]).filter(x=>x.author_id===owner);
  return `<div class="seg"><button data-act="view" data-view="me" class="${mine?'on':''}">мой вишлистик</button><button data-act="view" data-view="partner" class="${!mine?'on':''}">${partnerListName()}</button></div>`+(mine?composeHTML('добавить маленькое желание',`<form data-form="wish"><label>название<input name="name" required maxlength="120" placeholder="что-то, что давно нравится"></label><label>ссылка на магазин<input name="link" placeholder="https://…"></label><label>цена<input name="price" maxlength="30" placeholder="1 800 ₴"></label><label>заметка<input name="note" maxlength="300" placeholder="цвет, размер, маленькая подсказка"></label><label>фотография<input type="file" accept="image/*"></label><button>добавить желание</button></form><p class="sub">название, цена и фото вводятся вручную. автоматический импорт пока не подключён.</p>`):'')+`<div class="board-grid">${items.length?items.map(wishCard).join(''):emptyState('немного помечтаем?','здесь будут желания, которые приятно исполнить друг для друга.')}</div>`;
}
function wishEdit(it){
  return editShell('wishes',it.id,`<label>название<input name="name" required maxlength="120" value="${esc(it.name||'')}"></label><label>ссылка на магазин<input name="link" value="${esc(it.link||'')}"></label><label>цена<input name="price" maxlength="30" value="${esc(it.price||'')}"></label><label>заметка<input name="note" maxlength="300" value="${esc(it.note||'')}"></label>${keepPhotos([it.image_path])}<label>заменить фото<input type="file" accept="image/*"></label>`);
}
function wishCard(it){
  if(isItemEditing('wishes',it.id)) return wishEdit(it);
  const link=safeLink(it.link);
  return `<article class="wcard ${it.gifted?'done':''}" data-key="${it.id}"><div class="wimg">${url(it.image_path)?imgTag(it.image_path):noImage()}</div><div class="wbody"><div class="wname">${esc(it.name)}</div><div class="wish-meta"><span>${link?esc(domainOf(link)):''}</span>${it.price?`<strong>${esc(it.price)}</strong>`:''}</div>${it.note?`<div class="wish-note">${esc(it.note)}</div>`:''}<div class="acts">${link?`<a href="${link}" target="_blank" rel="noopener">в магазин</a>`:''}<button class="ghost" data-act="flip" data-table="wishes" data-id="${it.id}" data-field="gifted" data-val="${!it.gifted}">${it.gifted?'вернуть':'получено'}</button>${editBtn('wishes',it)}${it.author_id===S.user.id?`<button class="ghost" data-act="del" data-table="wishes" data-id="${it.id}">удалить</button>`:''}</div></div></article>`;
}

function pinsHTML(imgs){
  if(!imgs.length) return `<div class="wimg">${noImage()}</div>`;
  const all = imgs.map(p=>imgTag(p)).join('');
  if(imgs.length<=3) return `<div class="collage">${all}</div>`;
  const three = imgs.slice(0,3).map(p=>imgTag(p)).join('');
  return `<details class="pins"><summary><div class="collage">${three}</div><span class="lbl-closed">все фото · ${imgs.length}</span><span class="lbl-open">свернуть</span></summary><div class="collage-all">${all}</div></details>`;
}
function descHTML(t){
  if(!t) return '';
  if(t.length<=90) return `<div class="movie-description">${esc(t)}</div>`;
  return `<details class="desc movie-description"><summary><span class="short">${esc(t.slice(0,90).trimEnd())}…</span></summary><div class="full">${esc(t)}</div></details>`;
}
function watchEdit(it){
  return editShell('watch_items',it.id,`<label>название<input name="title" required maxlength="120" value="${esc(it.title||'')}"></label><label>тип<select name="kind">${['фильм','аниме','сериал'].map(k=>`<option${it.kind===k?' selected':''}>${k}</option>`).join('')}</select></label><label>короткое описание<textarea name="description" maxlength="600">${esc(it.description||'')}</textarea></label><label>ссылка<input name="link" value="${esc(it.link||'')}"></label>${keepPhotos(it.images)}<label>добавить фото · до 10 всего<input type="file" accept="image/*" multiple></label>`);
}
function watchHTML(){
  return composeHTML('сохранить нашу следующую историю',`<form data-form="watch"><label>название<input name="title" required maxlength="120"></label><label>тип<select name="kind"><option>фильм</option><option>аниме</option><option>сериал</option></select></label><label>короткое описание<textarea name="description" maxlength="600" placeholder="почему хочется посмотреть вместе…"></textarea></label><label>ссылка<input name="link" placeholder="https://…"></label><label>постеры и кадры · до 10 фото<input type="file" accept="image/*" multiple></label><button>добавить в смотрелки</button></form>`)+`<div class="watch-grid">${(S.data.watch||[]).length?(S.data.watch||[]).map(it=>isItemEditing('watch_items',it.id)?watchEdit(it):`<article class="watch-card ${it.watched?'is-complete':''}" data-key="${it.id}">${pinsHTML(it.images||[])}<div class="watch-copy"><div class="title ink-pressed ${it.watched?'done':''}">${esc(it.title)}</div>${descHTML(it.description)}<div class="meta">${esc(it.kind||'')} · ${esc(nameOf(it.author_id))}</div><div class="acts">${safeLink(it.link)?`<a href="${safeLink(it.link)}" target="_blank" rel="noopener">открыть</a>`:''}<button class="ghost" data-act="flip" data-table="watch_items" data-id="${it.id}" data-field="watched" data-val="${!it.watched}">${it.watched?'вернуть':'посмотрели'}</button>${editBtn('watch_items',it)}${it.author_id===S.user.id?`<button class="ghost" data-act="del" data-table="watch_items" data-id="${it.id}">удалить</button>`:''}</div></div></article>`).join(''):emptyState('что посмотрим вместе?','сохраните фильм, аниме или сериал — и пусть вечер сложится сам.')}</div>`;
}

function dateEdit(it){
  return editShell('date_ideas',it.id,`<label>название<input name="title" required maxlength="120" value="${esc(it.title||'')}"></label><label>ссылка · tiktok, pinterest, любая<input name="link" value="${esc(it.link||'')}"></label><label>заметка<input name="note" maxlength="300" value="${esc(it.note||'')}"></label>${keepPhotos([it.image_path])}<label>заменить фото · необязательно<input type="file" accept="image/*"></label>`);
}
function recreateEdit(it){
  return editShell('recreate_pics',it.id,`<label>название<input name="title" required maxlength="120" value="${esc(it.title||'')}"></label><label>заметка<input name="note" maxlength="300" value="${esc(it.note||'')}"></label>${keepPhotos([it.image_path])}<label>заменить фото<input type="file" accept="image/*"></label>`);
}
function genericHTML(table,data,titleKey,flag,doneLabel,undoLabel,formHTML,emptyText){
  return formHTML+`<div class="idea-grid">${(data||[]).length?(data||[]).map(it=>isItemEditing(table,it.id)?(table==='date_ideas'?dateEdit(it):recreateEdit(it)):`<article class="idea-card ${it[flag]?'is-complete':''}" data-key="${it.id}">${it.image_path&&url(it.image_path)?`<div class="idea-media"><img class="idea-photo" src="${url(it.image_path)}" alt="${esc(it[titleKey])}" decoding="async"></div>`:noImage()}<div class="idea-copy"><div class="title ${it[flag]?'done':''}">${esc(it[titleKey])}</div><div class="meta">${esc(nameOf(it.author_id))}</div>${it.note?`<div class="entry">${esc(it.note)}</div>`:''}<div class="acts">${safeLink(it.link)?`<a href="${safeLink(it.link)}" target="_blank" rel="noopener">вдохновение</a>`:''}<button class="ghost" data-act="flip" data-table="${table}" data-id="${it.id}" data-field="${flag}" data-val="${!it[flag]}">${it[flag]?undoLabel:doneLabel}</button>${editBtn(table,it)}${it.author_id===S.user.id?`<button class="ghost" data-act="del" data-table="${table}" data-id="${it.id}">удалить</button>`:''}</div></div></article>`).join(''):emptyState(table==='date_ideas'?'как насчёт однажды?':'представь здесь нас.',emptyText)}</div>`;
}

function datesHTML(){
  return genericHTML('date_ideas',S.data.dates,'title','done','сделали','вернуть',composeHTML('добавить идею для нас',`<form data-form="date"><label>название<input name="title" required maxlength="120"></label><label>ссылка · tiktok, pinterest, любая<input name="link" placeholder="https://…"></label><label>заметка<input name="note" maxlength="300"></label><label>фотография · необязательно<input type="file" accept="image/*"></label><button>сохранить идею</button></form>`),'сохраните идею для следующего дня вдвоём.');
}
function recreateHTML(){
  return genericHTML('recreate_pics',S.data.recreate,'title','done','повторили','вернуть',composeHTML('сохранить фотоидею',`<form data-form="recreate"><label>название<input name="title" required maxlength="120"></label><label>заметка<input name="note" maxlength="300"></label><label>фотография<input type="file" accept="image/*" required></label><button>сохранить вдохновение</button></form>`),'сохраните фотографию, которую хочется повторить вместе.');
}
function matrixHTML(){
  const a=parseDate(me().birthday),b=parseDate(partner().birthday);
  if(!a||!b)return `<section class="card center content-panel"><h2>узнаем наши числа?</h2><p class="sub">укажите даты рождения в обоих профилях в формате дд/мм/гггг — и здесь появится результат.</p><button class="primary" data-tab="profile">открыть профиль</button></section>`;
  const la=lifePath(a),lb=lifePath(b),cp=reduceNum(la+lb);
  return `<section class="matrix-wrap content-panel"><div class="eyebrow center">два человека · одна история</div><svg class="matrix-visual" viewBox="0 0 570 253" role="img" aria-label="ваше число ${la}, число партнёра ${lb}, число пары ${cp}"><path d="M145 109H425M285 115V166" stroke="#a7b494" stroke-width="1"/><circle cx="145" cy="109" r="58" fill="#d9e2cb" stroke="#aeba9d"/><circle cx="425" cy="109" r="58" fill="#e4ced6" stroke="#c4a7b3"/><circle cx="285" cy="180" r="53" fill="#d3ddc4" stroke="#98ab85"/><text x="145" y="125" font-size="58" text-anchor="middle" fill="#60784b">${la}</text><text x="425" y="125" font-size="58" text-anchor="middle" fill="#8b6073">${lb}</text><text x="285" y="198" font-size="59" text-anchor="middle" fill="#49653c">${cp}</text><text x="145" y="29" font-size="18" text-anchor="middle" fill="#67795a">${esc(me().name||'ты')}</text><text x="425" y="29" font-size="18" text-anchor="middle" fill="#886775">${esc(partnerLabel())}</text></svg><div class="matrix-rows">${[[la,'ваше число',LIFE[la]],[lb,'число '+partnerLabel(),LIFE[lb]],[cp,'число вашей пары',LIFE[cp]||'']].map(([n,t,v])=>`<div class="matrix-row"><b>${n}</b><div><strong>${esc(t)}</strong><p>${esc(v)}</p></div></div>`).join('')}</div><p class="matrix-note center">это развлекательный расчёт по датам, а не настоящий прогноз.</p></section>`;
}

const oldMatrixHTML=matrixHTML;
function astroSign(d){const p=parseDate(d);if(!p)return null;const a=d.split('/').map(Number),day=a[0],month=a[1];const names=['Козерог','Водолей','Рыбы','Овен','Телец','Близнецы','Рак','Лев','Дева','Весы','Скорпион','Стрелец'];const cut=[20,19,21,20,21,21,23,23,23,23,22,22];return names[(month-1+(day>=cut[month-1]?1:0))%12]}
function astroHTML(){const people=[me(),partner()];return `<section class="card astro-panel"><div class="eyebrow">celestial archive / 01</div><h2>звёздный архив.</h2><p>Данные из профилей подставляются автоматически. Можно изменить их для расчёта.</p><div class="astro-grid">${people.map((m,i)=>`<div class="astro-person"><strong>${i?'твой человек':'ты'}</strong><label>имя<input id="an${i}" value="${esc(m.name||'')}"></label><label>дата рождения<input id="ad${i}" placeholder="дд/мм/гггг" value="${esc(m.birthday||'')}"></label><label>город рождения · необязательно<input id="ac${i}" value="${esc(m.profile?.birth_city||'')}"></label><label>время рождения · необязательно<input type="text" inputmode="numeric" placeholder="чч:мм" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" id="at${i}" value="${esc(m.profile?.birth_time||'')}"></label></div>`).join('')}</div><div class="astro-tabs"><button type="button" onclick="astroShow('matrix')">22 аркана</button><button type="button" onclick="astroShow('numbers')">нумерология</button><button type="button" onclick="astroShow('zodiac')">знаки зодиака</button><button type="button" onclick="astroShow('chart')">натальная карта</button><button type="button" onclick="astroShow('pair')">совместимость</button></div><div id="astroOut" class="astro-result">Выберите раздел для расчёта.</div><p>Астрология и нумерология — символические практики, не научный прогноз.</p></section>`}
function astroShow(mode){const out=document.getElementById('astroOut'),d=[0,1].map(i=>document.getElementById('ad'+i).value),p=d.map(parseDate),z=d.map(astroSign),n=p.map(x=>x?lifePath(x):null);if(mode==='chart'){out.innerHTML='<h3>Натальная карта / синастрия</h3><p>Для точного положения планет, домов и аспектов нужен астрономический расчёт и координаты места рождения. Этот модуль пока не подключён. Время можно оставить неизвестным, но тогда дома и асцендент не рассчитываются.</p>';return;}if(mode==='numbers'){out.innerHTML=n.map((v,i)=>`<div class="matrix-row"><b>${v??'?'}</b><div><strong>${esc(document.getElementById('an'+i).value||'профиль')}</strong><p>${esc(v?LIFE[v]||'':'Укажите дату рождения')}</p></div></div>`).join('');return;}if(mode==='pair'){out.innerHTML=n.every(x=>x!==null)?`<h3>Число пары: ${reduceNum(n[0]+n[1])}</h3><p>${esc(LIFE[reduceNum(n[0]+n[1])]||'')}</p><p>Солнечные знаки: ${esc(z.join(' + '))}. Это не полноценная синастрия.</p>`:'Укажите обе даты рождения.';return;}out.innerHTML='<h3>Солнечные знаки</h3>'+z.map((v,i)=>`<p>${esc(document.getElementById('an'+i).value||'профиль')}: <strong>${esc(v||'укажите дату')}</strong></p>`).join('')+'<p>Приблизительный расчёт по календарной дате; на границе знаков возможны отличия.</p>'}
matrixHTML=function(){return oldMatrixHTML()+astroHTML()};

function whenHTML(){
  return `<section class="card content-panel"><div class="when-intro"><div><div class="eyebrow">у каждого дня есть история</div><h2>${inkText('вернёмся туда.')}</h2><p class="sub">первое свидание, поцелуй или день признания. выберите вашу дату.</p></div><form data-form="when"><label>дата важного события<input name="date" placeholder="дд/мм/гггг" required inputmode="numeric"></label><button>вспомнить этот день</button></form></div></section><div id="whenOut" class="when-result content-panel"></div>`;
}
async function whenResult(str){
  const p = parseDate(str);
  if (!p) return `<p class="sub">неверный формат. пример: 14/02/2024</p>`;
  const dt = new Date(p.y, p.mo-1, p.d), now = new Date();
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((t0 - dt) / 864e5);
  let next = new Date(t0.getFullYear(), p.mo-1, p.d);
  if (next < t0) next = new Date(t0.getFullYear()+1, p.mo-1, p.d);
  const toNext = Math.round((next - t0) / 864e5);
  const wd = dt.toLocaleDateString('ru-RU', { weekday:'long' }).toLowerCase();
  const mmdd = `${pad(p.mo)}-${pad(p.d)}`;
  const memo = (S.data.diary||[]).filter(x => x.entry_date && x.entry_date.slice(5) === mmdd);
  const memoHTML = memo.length
    ? memo.map(x => `<div class="pf"><div class="meta">${esc(x.entry_date)} · ${esc(nameOf(x.author_id))}</div><div class="entry">${esc(x.text||'')}</div></div>`).join('')
    : '<p class="sub">в дневнике пока нет записей на этот день.</p>';
  const fact = days > 0 ? `с этого дня прошло ${days} дн.` : days === 0 ? 'это сегодня!' : `этот день ещё впереди: ${-days} дн.`;
  const media = await dayMediaHTML(pad(p.mo), pad(p.d));
  const isoDate = `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
  const { data: iotd } = await sb.from('nasa_iotd').select('*').eq('pub_date', isoDate).limit(1);
  const pic = iotd && iotd[0];
  const apod = pic
    ? `<img src="${esc(pic.image_url)}" alt=""><p><b>${esc(pic.title)}</b></p><p><a href="${esc(pic.article_url)}" target="_blank" rel="noopener">открыть на nasa.gov ↗</a></p>`
    : '<p class="sub">на эту дату в архиве nasa пока нет снимка.</p>';
  return `<div class="card">
    <p><b>${wd}</b>, ${pad(p.d)}.${pad(p.mo)}.${p.y}</p>
    <p>${fact}</p>
    <p>до ближайшей годовщины: <b>${toNext === 0 ? 'сегодня!' : toNext + ' дн.'}</b></p>
    <h3>из нашего дневника</h3>${memoHTML}
    <h3>фото дня nasa</h3>${apod}
    ${media}</div>`;
}
async function dayMediaHTML(mm, dd){
  try{
    const r = await fetch('/api/day-films?mm='+mm+'&dd='+dd);
    if(!r.ok) throw new Error('bad response');
    const { films=[], songs=[] } = await r.json();
    const filmsHTML = films.length
      ? '<div class="grid2">'+films.map(f=>'<div class="tile">'+(f.poster?'<img src="'+esc(f.poster)+'" alt="" loading="lazy">':'')+'<b>'+esc(f.title)+'</b> · '+esc(f.year)+'</div>').join('')+'</div>'
      : '<p class="sub">фильмов на этот день пока не нашлось.</p>';
    const songsHTML = songs.length
      ? '<ul>'+songs.map(s=>'<li><b>'+esc(s.title)+'</b>'+(s.artist?' — '+esc(s.artist):'')+' · '+esc(s.year)+'</li>').join('')+'</ul>'
      : '<p class="sub">песен на этот день пока не нашлось.</p>';
    return '<h3>фильмы в этот день</h3>'+filmsHTML+'<h3>песни в этот день</h3>'+songsHTML;
  }catch(e){
    return '<p class="sub">не удалось загрузить фильмы и песни. попробуйте позже.</p>';
  }
}
function profileView(id){
  const m=S.members[id]||{},p=m.profile||{};
  return `<section class="card content-panel"><div class="profile-top"><div class="profile-monogram">${esc((m.name||'п')[0])}</div><div><div class="eyebrow">твой человек</div><h2>${esc(m.name||'партнёр')}</h2>${givenNick(m)?`<div class="sub">${esc(givenNick(m))}</div>`:''}</div></div><div class="profile-view-grid">${PFIELDS.map(([k,label])=>`<div class="pf"><div class="meta">${label}</div><div class="entry">${p[k]?esc(p[k]):'<span class="sub">пока не заполнено</span>'}</div></div>`).join('')}</div></section>`;
}
function profileHTML(){
  const m=me(),p=m.profile||{},seg=`<div class="seg"><button data-act="pview" data-view="me" class="${S.profView==='me'?'on':''}">мой профиль</button><button data-act="pview" data-view="partner" class="${S.profView!=='me'?'on':''}">профиль партнёра</button></div>`;
  if(S.profView!=='me')return seg+(partnerId()?profileView(partnerId()):`<section class="card"><h2>скоро здесь будет твой человек.</h2><p class="sub">поделитесь кодом пары, чтобы присоединиться друг к другу.</p><p class="sub">ваш код: <b>${esc(S.couple.code)}</b></p></section>`);
  const fields=PFIELDS.map(([k,label,type])=>type==='select'?`<label>${label}<select name="${k}"><option value="">не выбрано</option>${LOVE.map(o=>`<option ${p[k]===o?'selected':''}>${o}</option>`).join('')}</select></label>`:type==='textarea'?`<label>${label}<textarea name="${k}" maxlength="600">${esc(p[k]||'')}</textarea></label>`:`<label>${label}<input name="${k}" value="${esc(p[k]||'')}" maxlength="200"></label>`).join('');
  return seg+`<section class="card profile-panel content-panel"><div class="profile-top"><div class="profile-monogram">${esc((m.name||'я')[0])}</div><div><div class="eyebrow">все маленькие детали</div><h2>${inkText('о тебе.')}</h2></div></div><form data-form="profile"><label>имя<input name="name" value="${esc(m.name||'')}" maxlength="40" autocomplete="given-name"></label><label>кто вы<select name="gender"><option value="">не указывать</option><option value="девушка" ${m.gender==='девушка'?'selected':''}>девушка</option><option value="парень" ${m.gender==='парень'?'selected':''}>парень</option></select></label><label>как вы зовёте партнёра · можно несколько через запятую<input name="call_partner" value="${esc(m.call_partner||'')}" maxlength="120" placeholder="например: солнышко, зая"></label><label>дата рождения<input name="birthday" value="${esc(m.birthday||'')}" placeholder="дд/мм/гггг" inputmode="numeric"></label>${fields}<button>сохранить профиль</button></form></section>`;
}
function tabHTML(){
  return { home:homeHTML, diary:diaryHTML, wishes:wishesHTML, watch:watchHTML, dates:datesHTML,
           recreate:recreateHTML, matrix:matrixHTML, profile:profileHTML }[S.tab]();
}
const sceneInfo={
 home:['welcome to our little world','somewhere only we know','you are my favourite place','dew','skywindows','lily','rosepixel'],
 diary:['our little archive','dear diary, today was ours','keep the little things','fabric','memo','blossom','stamp'],
 wishes:['wish.exe','things my heart wants','a little more magic','floral','pinkwin','lotus','stamps'],
 watch:['now playing','another universe with you','press play, stay a little','cd','skywindows','cdcase','lily'],
 dates:['admit two','somewhere we will go','one day, you and me','stamps','tickets','stamp','rosepixel'],
 recreate:['digital camera / DCIM','in another photograph','let us make it real','skywindows','camera','blossom','cursor'],
 matrix:['fate.exe','written in the stars','two souls, one universe','cloud','paint','lily','ornament'],
 when:['memory archive','a day like no other','time is a soft place','cloud','skywindows','stamp','deer'],
 profile:['about my person','all the tiny details','to know you is to love you','floral','memo','rosepixel','blossom']
};
function artwork(k,cl=''){return `<span aria-hidden="true" class="cut ${cl}" style="--picture:var(--${k==='rabbit'?'rabbit':'a-'+k})"></span>`;}
function sceneHTML(tab){const [name,line,note,pic,windowArt,a,b]=sceneInfo[tab];return `<div class="scene-art" aria-hidden="true">${artwork('ornament','orn o-left')}${artwork('ornament','orn o-right')}${artwork('rosepixel','rose-low')}${artwork('pinkdots','dotwash')}${artwork('dotpink','dotspot')}${artwork(a,'animal')}${artwork(b,'extra')}${artwork('lily','flower-low')}<span class="side-script">${note}</span><span class="scene-star s1">✧</span><span class="scene-star s2">✦</span><span class="scene-star s3">✧</span><span class="scene-star s4">♡</span><span class="tiny-print">interlinked © our little corner of the internet<br>made of memories &amp; soft things</span></div><aside class="scene-cabinet" aria-label="декоративный коллаж"><div class="scrap-window"><div class="win-title"><span>▧ ${name}</span><span aria-hidden="true">_ ▫ ×</span></div><div class="win-menu" aria-hidden="true">File　Edit　View　Help</div><div class="scrap-image" style="--picture:var(--a-${pic})"></div><div class="win-status">♡　${line} <span>▧</span></div></div><div class="paper-note"><span>✿　a little note</span><p>${note}</p><small>to: you　from: me</small></div>${artwork(windowArt,'cab-object')}${artwork('stamp','cab-stamp')}${artwork('cursor','cab-cursor')}<div class="pixel-badge">♡ BEST VIEWED<br>WITH LOVE</div></aside>`;}
function render(){
 const app=$('#app');
 if(S.recovery){app.innerHTML=resetHTML();return;}
 if(!S.user){app.innerHTML=authHTML();return;}
 if(!S.couple){app.innerHTML=pairHTML();return;}
 const nav=TABS.map(([k,l],i)=>`<button data-tab="${k}" class="${S.tab===k?'on':''}" ${S.tab===k?'aria-current="page"':''}><span aria-hidden="true">${['⌂','▤','♡','▷','✿','▧','✧','♙'][i]}</span>${l}</button>`).join(''),tabName=(TABS.find(x=>x[0]===S.tab)||TABS[0])[1],names=esc(myLabel())+' + '+esc(partnerLabel());
 app.innerHTML=`<div class="browser-chrome"><div class="traffic"><i></i><i></i><i></i></div><div class="browser-arrows"><button data-act="browser-back" aria-label="предыдущая страница">‹</button><button data-act="browser-forward" aria-label="следующая страница">›</button></div><div class="address"><span>♡</span> https://interlinked.com/<b>${esc(tabName)}</b></div><div class="chrome-end">✧ private web</div></div><div class="app-shell" data-section="${S.tab}"><header class="old-header"><div class="masthead">${brandHTML()}<div class="mast-text"><strong>interlinked.</strong><small>маленький мир для двоих　♡　est. ${esc((S.couple.start_date||'').slice(0,4)||'∞')}</small></div><div class="header-flower" aria-hidden="true"></div><div class="couple-meta"><span>${names}</span><span class="couple-code">код: ${esc(S.couple.code)}</span><button class="ghost" data-act="signout">выйти</button></div></div><nav class="top-tabs" aria-label="разделы журнала">${nav}</nav><div class="web-status"><span>✿　you have entered our little corner of the web</span><span>current page: ${esc(tabName)}　▧</span></div></header><div class="workspace"><main data-section="${S.tab}">${sceneHTML(S.tab)}<div class="scene-content">${pageHeading()}${tabHTML()}<footer class="page-footer"><span>для всех маленьких вещей.</span><span>наша история продолжается.</span></footer></div></main></div></div>`;
 updateCounter();
}

/* ===== events ===== */
document.addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { if(S.tab!==tab.dataset.tab){tabTrail.splice(tabCursor+1);tabTrail.push(tab.dataset.tab);tabCursor=tabTrail.length-1;} S.tab = tab.dataset.tab; render(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, table, id, field, view, m } = b.dataset;
  try {
    if(act==='browser-back'||act==='browser-forward'){ const next=tabCursor+(act==='browser-back'?-1:1);if(next>=0&&next<tabTrail.length){tabCursor=next;S.tab=tabTrail[next];render();}return;}
    if (act === 'mode') { S.authMode = m; render(); return; }
    if (act === 'view') { S.wishView = view; render(); return; }
    if (act === 'pview') { S.profView = view; render(); return; }
    if (act === 'edit') { S.editing = { table, id }; render(); return; }
    if (act === 'cancel-edit') { S.editing = null; render(); return; }
    if (act === 'signout') { await sb.auth.signOut(); return; }
    if (act === 'flip') { await sb.from(table).update({ [field]: b.dataset.val === 'true' }).eq('id', id); }
    if (act === 'del') {
      if (!b.dataset.armed) {
        b.dataset.armed = '1'; b.textContent = 'точно?';
        setTimeout(() => { delete b.dataset.armed; b.textContent = 'удалить'; }, 3000);
        return;
      }
      await sb.from(table).delete().eq('id', id);
    }
  } catch (err) { toast(err.message || err); }
});

document.addEventListener('submit', async e => {
  const f = e.target; if (!f.dataset || !f.dataset.form) return;
  e.preventDefault();
  try {
    const kind = f.dataset.form, fd = new FormData(f);
    const val = k => String(fd.get(k) || '').trim();
    if (kind === 'auth') {
      if (S.authMode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(val('email'), { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        toast('если такая почта есть, мы отправили письмо со ссылкой');
        return;
      }
      if (S.authMode === 'up') {
        if (val('password') !== val('password2')) throw new Error('пароли не совпадают');
        const { error } = await sb.auth.signUp({ email: val('email'), password: val('password'), options: { data: { name: val('name') } } });
        if (error) throw error;
        toast('аккаунт создан. если вас попросили подтвердить почту, сделайте это и войдите');
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: val('email'), password: val('password') });
        if (error) throw error;
      }
      return;
    }
    if (kind === 'reset') {
      if (val('password') !== val('password2')) throw new Error('пароли не совпадают');
      const { error } = await sb.auth.updateUser({ password: val('password') });
      if (error) throw error;
      S.recovery = false;
      history.replaceState(null, '', location.pathname);
      toast('пароль обновлён');
      if (S.user && !S.entered) await enter(); else render();
      return;
    }
    if (kind === 'create') {
      const { data, error } = await sb.rpc('create_couple', { p_name: me().name || S.user.user_metadata?.name || 'ты' });
      if (error) throw error;
      await refreshAll(); subscribe(); return;
    }
    if (kind === 'join') {
      const { error } = await sb.rpc('join_couple', { p_code: val('code'), p_name: me().name || S.user.user_metadata?.name || 'ты' });
      if (error) throw error;
      await refreshAll(); subscribe(); return;
    }
    if (kind === 'when') { document.querySelector('#whenOut').innerHTML = await whenResult(val('date')); return; }
    if (kind === 'start') {
      if (val('date') && !parseDate(val('date'))) throw new Error('дата начала в формате дд/мм/гггг');
      const { error } = await sb.from('couples').update({ start_date: val('date') ? isoFromRu(val('date')) : null, start_time: val('time') || null }).eq('id', S.couple.id);
      if (error) throw error;
      f.reset(); return;
    }
    if (kind === 'profile') {
      const bd = val('birthday');
      if (bd && !parseDate(bd)) throw new Error('дата рождения в формате дд/мм/гггг');
      const profile = {...(me().profile||{})}; PFIELDS.forEach(([k]) => { profile[k] = val(k); }); profile.avatar=val("avatar"); profile.series=val('series'); profile.anime=val('anime'); profile.cartoon=val('cartoon'); if(profile.birth_time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.birth_time)) throw new Error("время рождения в формате ЧЧ:ММ");
      const { error } = await sb.from('profiles').update({
        name: val('name') || me().name, gender: val('gender'), call_partner: val('call_partner'), birthday: bd, profile
      }).eq('id', S.user.id);
      if (error) throw error;
      S.members[S.user.id]={...me(),name:val('name')||me().name,gender:val('gender'),call_partner:val('call_partner'),birthday:bd,profile}; S.profileEdit=false; render(); toast('профиль сохранён'); return;
    }
    const base = { couple_id: S.couple.id, author_id: S.user.id };
    if (kind === 'edit') { await saveEdit(f, fd, val); return; }
    if (kind === 'diary') {
      if (val('date') && !parseDate(val('date'))) throw new Error('дата в формате дд/мм/гггг');
      const photos = await uploadPhotos(f.querySelector('input[type=file]'), 6);
      const text = val('text');
      if (!text && !photos.length) throw new Error('напишите текст или добавьте фото');
      const { error } = await sb.from('diary_entries').insert({ ...base, text, entry_date: val('date') ? isoFromRu(val('date')) : today(), photos });
      if (error) throw error;
    }
    if (kind === 'wish') {
      const [image] = await uploadPhotos(f.querySelector('input[type=file]'), 1);
      const { error } = await sb.from('wishes').insert({ ...base, name: val('name'), link: safeLink(val('link')), price: val('price'), note: val('note'), image_path: image || '' });
      if (error) throw error;
    }
    if (kind === 'date') {
      const [image] = await uploadPhotos(f.querySelector('input[type=file]'), 1);
      const { error } = await sb.from('date_ideas').insert({ ...base, title: val('title'), link: safeLink(val('link')), note: val('note'), image_path: image || '' });
      if (error) throw error;
    }
    if (kind === 'recreate') {
      const [image] = await uploadPhotos(f.querySelector('input[type=file]'), 1);
      if (!image) throw new Error('добавьте фото');
      const { error } = await sb.from('recreate_pics').insert({ ...base, title: val('title'), note: val('note'), image_path: image });
      if (error) throw error;
    }
    if (kind === 'watch') {
      const images = await uploadPhotos(f.querySelector('input[type=file]'), 10);
      const { error } = await sb.from('watch_items').insert({ ...base, title: val('title'), kind: val('kind'), description: val('description'), link: safeLink(val('link')), images });
      if (error) throw error;
    }
    f.reset();
  } catch (err) { toast(err.message || err); }
});

async function saveEdit(f, fd, val){
  const table=f.dataset.table, id=f.dataset.id;
  const keep=fd.getAll('keep');
  const input=f.querySelector('input[type=file]');
  const fresh=!!(input&&input.files&&input.files.length);
  const single=['wishes','date_ideas','recreate_pics'].includes(table);
  const max=table==='diary_entries'?6:table==='watch_items'?10:1;
  let photos;
  if(single){
    const [img]=fresh?await uploadPhotos(input,1):[];
    photos=img||keep[0]||'';
    if(table==='recreate_pics'&&!photos) throw new Error('нужна фотография');
  } else {
    const room=max-keep.length;
    const added=(fresh&&room>0)?await uploadPhotos(input,room):[];
    photos=[...keep,...added];
  }
  let patch;
  if(table==='diary_entries'){
    const text=val('text');
    if(val('date')&&!parseDate(val('date'))) throw new Error('дата в формате дд/мм/гггг');
    if(!text&&!photos.length) throw new Error('напишите текст или добавьте фото');
    patch={text,entry_date:val('date')?isoFromRu(val('date')):today(),photos};
  } else if(table==='wishes'){
    patch={name:val('name'),link:safeLink(val('link')),price:val('price'),note:val('note'),image_path:photos};
  } else if(table==='watch_items'){
    patch={title:val('title'),kind:val('kind'),description:val('description'),link:safeLink(val('link')),images:photos};
  } else if(table==='date_ideas'){
    patch={title:val('title'),link:safeLink(val('link')),note:val('note'),image_path:photos};
  } else {
    patch={title:val('title'),note:val('note'),image_path:photos};
  }
  const { error } = await sb.from(table).update(patch).eq('id', id);
  if(error) throw error;
  S.editing=null; render();
  toast('сохранено');
}


/* v6: keep original functions and data bindings */
const sceneAssets={
 home:['scroll','rabbits','petals','dotvine','clover','flowerref','dots2','dots1','stamp-green','bunny','flowerref'],
 diary:['ascii','rose','dotvine','butterfly','stamp-pink','petals','dots0','dots1','stamp-lily','rose','stamp-pink'],
 wishes:['pinkvine','lily','clover','scroll','rose','pixelstars','dots1','dots2','stamp-green','lily','flowerref'],
 watch:['earbuds','dvd','dotvine','binary','stars','petals','dots2','dots1','stamp-lily','dvd','album'],
 dates:['rose','stamp-green','clover','pinkvine','stamp-pink','calendar','dots0','dots1','stamp-lily','stamp-pink','stamp-green'],
 recreate:['butterfly','pixelstars','petals','scroll','calendar','rose','dots2','dots0','stamp-pink','pixelstars','flowerref'],
 matrix:['binary','stars','dotvine','petals','rabbits','pixelstars','dots2','dots3','butterfly','stars','binary'],
 profile:['corner','stars','rose','scroll','clover','bunny','dots0','dots1','stamp-green','calendar','flowerref']
};
sceneHTML=function(tab){const [name,line,note]=sceneInfo[tab];const a=sceneAssets[tab];const layers=a.slice(0,9).map((k,i)=>`<span class="layer p${i+1}" style="--picture:var(--new-${k})"></span>`).join('');return `<div class="scene-art" aria-hidden="true">${layers}<span class="side-script">${note}</span><span class="tiny-print">interlinked © our little corner of the internet<br>made of memories & soft things</span></div><aside class="scene-cabinet" aria-hidden="true"><div class="scrap-window"><div class="win-title"><span>▧ ${name}</span><span>_ ▫ ×</span></div><div class="win-menu">File　Edit　View　Help</div><div class="scrap-image" style="--picture:var(--new-${a[10]})"></div><div class="win-status">♡　${line} <span>▧</span></div></div><div class="paper-note"><span>♡　a little note</span><p>${note}</p><small>to: you　from: me</small></div>${artwork('stamp','cab-stamp')}<span class="pixel-sprite" style="--picture:var(--new-${a[9]})"></span><div class="pixel-badge">♡ BEST VIEWED<br>WITH LOVE</div></aside>`};
const originalHomeV6=homeHTML;
homeHTML=function(){return originalHomeV6().replace(/(<section class="counter-panel">)<div class="eyebrow">[\s\S]*?<\/h2>/,'$1').replace(/<div class="memory-collage"[\s\S]*?(?=<section class="plant-panel")/,'')};
const originalRenderV6=render;
render=function(){originalRenderV6();if(S.tab==='profile'&&S.user&&S.couple&&!S.recovery&&S.profView==='me'){
 const panel=document.querySelector('.profile-panel'); const form=panel?.querySelector('form[data-form="profile"]');if(!form||form.querySelector('.profile-window'))return;panel.classList.add('profile-desktop');const groups=[['identity.exe',['name','gender','call_partner']],['birth data.txt',['birthday','birth_city','birth_time']],['my little world.txt',['about','dream','date']],['favourites.exe',['song','film','book','food','color','hobby','place']],['love language.txt',['love','fear','thanks']]];const save=form.querySelector('button');for(const [title,keys] of groups){const win=document.createElement('section');win.className='profile-window';win.innerHTML=`<div class="profile-window-title"><span>▧ ${title}</span><span aria-hidden="true">_ □ ×</span></div><span class="profile-mini" aria-hidden="true"></span>`;for(const key of keys){const el=form.querySelector(`[name="${key}"]`);if(el)win.append(el.closest('label'));}form.insertBefore(win,save);} }
};


const V7_CITY_OPTIONS=["Киев","Київ","Львов","Львів","Одесса","Одеса","Харьков","Харків","Днепр","Дніпро","Запорожье","Запоріжжя","Винница","Вінниця","Чернигов","Чернігів","Черкассы","Черкаси","Полтава","Полтава","Ужгород","Івано-Франківськ"];
function splitList(v){return String(v||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);} 
function nbspPriceDigits(v){const digits=String(v||'').replace(/[^\d]/g,'');if(!digits)return '';return Number(digits).toLocaleString('uk-UA').replace(/,/g,' ');} 
function priceSymbol(c){return ({UAH:'₴',USD:'$',EUR:'€'}[c]||'₴');}
function decodePrice(raw){let s=String(raw||'').trim();if(!s)return {amount:'',currency:'UAH'};if(s.includes('|')){const [a,c]=s.split('|');return {amount:nbspPriceDigits(a),currency:(c||'UAH').toUpperCase()};}const c=s.includes('$')?'USD':(s.includes('€')?'EUR':'UAH');return {amount:nbspPriceDigits(s),currency:c};}
function encodePrice(amount,currency){const a=String(amount||'').replace(/[^\d]/g,'');return a?`${a}|${currency||'UAH'}`:'';}
function presentPrice(raw){const d=decodePrice(raw);return d.amount?`${d.amount} ${priceSymbol(d.currency)}`:'';}
function cityListHTML(id='city-list'){return `<datalist id="${id}">${V7_CITY_OPTIONS.map(c=>`<option value="${c}"></option>`).join('')}</datalist>`;}
function chipsHTML(v,cls='media'){const arr=splitList(v);return arr.length?`<div class="chip-row ${cls}-row">${arr.map(x=>`<span class="chip ${cls}-chip">${esc(x)}</span>`).join('')}</div>`:'<span class="sub">пока не заполнено</span>';}
function kvBlock(label,value,extra=''){return `<div class="profile-note ${extra}"><div class="meta">${label}</div><div class="entry">${value?esc(value):'<span class="sub">пока не заполнено</span>'}</div></div>`;}
function profileSavedWindow(m, eyebrow='твой человек'){
  const p=m.profile||{};
  const mediaBlocks=[['любимые песни',chipsHTML(p.song,'song')],['любимые фильмы',chipsHTML(p.film,'film')],['любимые книги / прежние записи',chipsHTML(p.book,'show')],['аниме',chipsHTML(p.anime,'show')],['сериалы',chipsHTML(p.series,'show')],['мультфильмы',chipsHTML(p.cartoon,'show')]].map(([t,b])=>`<div class="mini-stack"><div class="meta">${t}</div>${b}</div>`).join('');
  return `<section class="card profile-saved content-panel"><div class="profile-collage"><div class="profile-top"><div class="profile-monogram">${esc((m.name||'п')[0])}</div><div><div class="eyebrow">${eyebrow}</div><h2>${esc(m.name||'профиль')}</h2>${givenNick(m)?`<div class="sub">${esc(givenNick(m))}</div>`:''}</div></div><div class="profile-saved-grid"><article class="save-window identity-window"><div class="save-title"><span>▧ about my person</span><span>_ □ ×</span></div><div class="save-menu">File　Edit　View　Help</div><div class="save-body"><div class="identity-copy"><div class="script-line">${esc(m.gender||'')||'ты'}</div><div class="big-note">${esc(p.about||'все маленькие детали — здесь.')}</div></div>${kvBlock('город рождения',p.birth_city)}${kvBlock('время рождения',p.birth_time)}${kvBlock('мечта',p.dream,'pink')}</div></article><article class="save-window note-window"><div class="save-title"><span>♡ a little note</span><span>_ □ ×</span></div><div class="save-body"><div class="note-big">${esc(p.thanks||'to know you is to love you')}</div><div class="note-foot"><small>идеальное свидание</small><b>${esc(p.date||'что-нибудь только для нас')}</b></div></div></article><article class="save-window media-window"><div class="save-title"><span>♫ favourites</span><span>_ □ ×</span></div><div class="save-body media-grid">${mediaBlocks}</div></article><article class="save-window details-window"><div class="save-title"><span>▤ little questions</span><span>_ □ ×</span></div><div class="save-body detail-grid">${kvBlock('как я чувствую любовь',p.love)}${kvBlock('чего я немного боюсь',p.fear)}${kvBlock('любимая еда',p.food)}${kvBlock('любимый цвет',p.color)}${kvBlock('хобби',p.hobby)}${kvBlock('любимое место',p.place)}</div></article></div></div></section>`;
}
profileView=function(id){const m=S.members[id]||{}, eyebrow=id===S.user?.id?'это тоже ты':'твой человек'; return profileSavedWindow(m,eyebrow)};
profileHTML=function(){
 const m=me(),p=m.profile||{},seg=`<div class="seg"><button data-act="pview" data-view="me" class="${S.profView==='me'?'on':''}">мой профиль</button><button data-act="pview" data-view="partner" class="${S.profView!=='me'?'on':''}">профиль партнёра</button></div>`;
 if(S.profView!=='me') return seg+(partnerId()?profileView(partnerId()):`<section class="card"><h2>скоро здесь будет твой человек.</h2><p class="sub">поделитесь кодом пары, чтобы присоединиться друг к другу.</p><p class="sub">ваш код: <b>${esc(S.couple.code)}</b></p></section>`);
 if(!S.profileEdit) return seg+`<div class="profile-edit-tools"><button data-act="edit-profile">редактировать профиль</button></div>`+profileSavedWindow(m,'все маленькие детали');
 const inputDate=(v)=>{const p=parseDate(v);return p?`${String(p.y).padStart(4,'0')}-${String(p.mo).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`:''};
 const fields=`
   <label>город рождения · необязательно<input name="birth_city" list="city-list-profile" value="${esc(p.birth_city||'')}" maxlength="200" placeholder="например, Киев"></label>
   <label>время рождения · необязательно<input name="birth_time" value="${esc(p.birth_time||'')}" maxlength="10" inputmode="numeric" placeholder="01:15"></label>
   <label>о себе<textarea name="about" maxlength="600">${esc(p.about||'')}</textarea></label>
   <label>мечта<textarea name="dream" maxlength="600">${esc(p.dream||'')}</textarea></label>
   <label>идеальное свидание<textarea name="date" maxlength="600">${esc(p.date||'')}</textarea></label>
   <label>любимые песни · можно несколько<textarea name="song" maxlength="600" placeholder="каждую с новой строки">${esc(p.song||'')}</textarea></label>
   <label>любимые фильмы · можно несколько<textarea name="film" maxlength="600" placeholder="каждый с новой строки">${esc(p.film||'')}</textarea></label>
   <label>любимые книги / прежние записи<textarea name="book" maxlength="600" placeholder="каждый с новой строки">${esc(p.book||'')}</textarea></label>
   <label>аниме<textarea name="anime" maxlength="600" placeholder="каждое с новой строки">${esc(p.anime||'')}</textarea></label><label>сериалы<textarea name="series" maxlength="600" placeholder="каждый с новой строки">${esc(p.series||'')}</textarea></label><label>мультфильмы<textarea name="cartoon" maxlength="600" placeholder="каждый с новой строки">${esc(p.cartoon||'')}</textarea></label><label>любимая еда<input name="food" value="${esc(p.food||'')}" maxlength="200"></label>
   <label>любимый цвет<input name="color" value="${esc(p.color||'')}" maxlength="200"></label>
   <label>хобби<input name="hobby" value="${esc(p.hobby||'')}" maxlength="200"></label>
   <label>любимое место<input name="place" value="${esc(p.place||'')}" maxlength="200"></label>
   <label>как я чувствую любовь<select name="love"><option value="">не выбрано</option>${LOVE.map(o=>`<option ${p.love===o?'selected':''}>${o}</option>`).join('')}</select></label>
   <label>чего я немного боюсь<input name="fear" value="${esc(p.fear||'')}" maxlength="200"></label>
   <label>за что я хочу сказать спасибо партнёру<textarea name="thanks" maxlength="600">${esc(p.thanks||'')}</textarea></label>`;
 return seg+`<section class="card profile-panel content-panel"><div class="profile-top"><div class="profile-monogram">${esc((m.name||'я')[0])}</div><div><div class="eyebrow">все маленькие детали</div><h2>${inkText('о тебе.')}</h2></div></div><form data-form="profile"><label>имя<input name="name" value="${esc(m.name||'')}" maxlength="40" autocomplete="given-name"></label><label>кто вы<select name="gender"><option value="">не указывать</option><option value="девушка" ${m.gender==='девушка'?'selected':''}>девушка</option><option value="парень" ${m.gender==='парень'?'selected':''}>парень</option></select></label><label>как вы зовёте партнёра · можно несколько через запятую<input name="call_partner" value="${esc(m.call_partner||'')}" maxlength="120" placeholder="например: солнышко, зая"></label><label>дата рождения<input name="birthday" value="${esc(m.birthday||'')}" placeholder="дд/мм/гггг" inputmode="numeric"></label>${fields}<button>сохранить профиль</button><button type="button" class="ghost" data-act="cancel-profile">отменить</button>${cityListHTML('city-list-profile')}</form></section>`;
};
const oldWishesHTMLV7 = wishesHTML;
wishesHTML=function(){const mine=S.wishView==='me'; const items=(S.data.wishes||[]).filter(x=>x.author_id===(mine?S.user.id:partnerId())); return `<div class="seg"><button data-act="view" data-view="me" class="${mine?'on':''}">мой вишлистик</button><button data-act="view" data-view="partner" class="${!mine?'on':''}">${partnerListName()}</button></div>`+(mine?composeHTML('добавить маленькое желание',`<form data-form="wish" class="wish-enhanced"><label>название<input name="name" required maxlength="120" placeholder="что-то, что давно нравится"></label><label>ссылка на магазин<input name="link" placeholder="https://…"></label><div class="price-row"><label>цена<input name="price_amount" data-price-amount inputmode="numeric" maxlength="12" placeholder="1 800"></label><label>валюта<select name="price_currency" data-price-currency><option value="UAH">₴ гривны</option><option value="USD">$ доллары</option></select></label></div><input type="hidden" name="price"><label>заметка<input name="note" maxlength="300" placeholder="цвет, размер, маленькая подсказка"></label><label>фотография<input type="file" accept="image/*"></label><button>добавить желание</button></form><p class="sub">название, цена и фото вводятся вручную. автоматический импорт пока не подключён.</p>`):'')+`<div class="board-grid">${items.length?items.map(wishCard).join(''):emptyState('немного помечтаем?','здесь будут желания, которые приятно исполнить друг для друга.')}</div>`;};
wishEdit=function(it){const d=decodePrice(it.price); return editShell('wishes',it.id,`<label>название<input name="name" required maxlength="120" value="${esc(it.name||'')}"></label><label>ссылка на магазин<input name="link" value="${esc(it.link||'')}"></label><div class="price-row"><label>цена<input name="price_amount" data-price-amount inputmode="numeric" maxlength="12" value="${esc(d.amount)}"></label><label>валюта<select name="price_currency" data-price-currency><option value="UAH" ${d.currency==='UAH'?'selected':''}>₴ гривны</option><option value="USD" ${d.currency==='USD'?'selected':''}>$ доллары</option></select></label></div><input type="hidden" name="price" value="${esc(encodePrice(d.amount,d.currency))}"><label>заметка<input name="note" maxlength="300" value="${esc(it.note||'')}"></label>${keepPhotos([it.image_path])}<label>заменить фото<input type="file" accept="image/*"></label>`);};
wishCard=function(it){if(isItemEditing('wishes',it.id))return wishEdit(it);const link=safeLink(it.link); return `<article class="wcard ${it.gifted?'done':''}" data-key="${it.id}"><div class="wimg">${url(it.image_path)?imgTag(it.image_path):noImage()}</div><div class="wbody"><div class="wname">${esc(it.name)}</div><div class="wish-meta"><span>${link?esc(domainOf(link)):''}</span>${it.price?`<strong>${esc(presentPrice(it.price))}</strong>`:''}</div>${it.note?`<div class="wish-note">${esc(it.note)}</div>`:''}<div class="acts">${link?`<a href="${link}" target="_blank" rel="noopener">в магазин</a>`:''}<button class="ghost" data-act="flip" data-table="wishes" data-id="${it.id}" data-field="gifted" data-val="${!it.gifted}">${it.gifted?'вернуть':'получено'}</button>${editBtn('wishes',it)}${it.author_id===S.user.id?`<button class="ghost" data-act="del" data-table="wishes" data-id="${it.id}">удалить</button>`:''}</div></div></article>`;};
const pixelGlyph11={"0": "01110/10001/10011/10101/11001/10001/01110", "1": "00100/01100/00100/00100/00100/00100/01110", "2": "01110/10001/00001/00010/00100/01000/11111", "3": "11110/00001/00001/01110/00001/00001/11110", "4": "00010/00110/01010/10010/11111/00010/00010", "5": "11111/10000/10000/11110/00001/00001/11110", "6": "01110/10000/10000/11110/10001/10001/01110", "7": "11111/00001/00010/00100/01000/01000/01000", "8": "01110/10001/10001/01110/10001/10001/01110", "9": "01110/10001/10001/01111/00001/00001/01110", "а": "00000/00000/01110/00001/01111/10001/01111", "б": "00111/01000/10000/11110/10001/10001/01110", "в": "00000/00000/11110/10001/11110/10001/11110", "г": "00000/00000/11111/10000/10000/10000/10000", "д": "00000/00000/01110/01010/01010/11111/10001", "е": "00000/00000/01110/10001/11111/10000/01111", "ж": "00000/00000/10101/10101/01110/10101/10101", "з": "00000/00000/11110/00001/01110/00001/11110", "и": "00000/00000/10001/10011/10101/11001/10001", "й": "01010/00100/10001/10011/10101/11001/10001", "к": "00000/00000/10010/10100/11000/10100/10010", "л": "00000/00000/00111/01001/01001/01001/10001", "м": "00000/00000/10001/11011/10101/10001/10001", "н": "00000/00000/10001/10001/11111/10001/10001", "о": "00000/00000/01110/10001/10001/10001/01110", "п": "00000/00000/11111/10001/10001/10001/10001", "р": "00000/11110/10001/10001/11110/10000/10000", "с": "00000/00000/01111/10000/10000/10000/01111", "т": "00000/00000/11111/00100/00100/00100/00100", "у": "00000/10001/10001/01111/00001/10001/01110", "ф": "00100/01110/10101/10101/01110/00100/00100", "х": "00000/00000/10001/01010/00100/01010/10001", "ц": "00000/00000/10010/10010/10010/11111/00001", "ч": "00000/00000/10001/10001/01111/00001/00001", "ш": "00000/00000/10101/10101/10101/10101/11111", "щ": "00000/00000/10101/10101/10101/11111/00001", "ы": "00000/00000/10001/10001/11001/10101/11001", "ь": "00000/00000/10000/10000/11110/10001/11110", "э": "00000/00000/11110/00001/01111/00001/11110", "ю": "00000/00000/10010/10101/11101/10101/10010", "я": "00000/00000/01111/10001/01111/00101/01001", " ": "00000/00000/00000/00000/00000/00000/00000", "♥": "00000/01010/11111/11111/01110/00100/00000"};
function pixelText11(v){v=String(v).toLowerCase();let p='';Array.from(v).forEach((c,i)=>{(pixelGlyph11[c]||pixelGlyph11[' ']).split('/').forEach((r,y)=>Array.from(r).forEach((b,x)=>{if(b==='1')p+=`M${i*6+x} ${y}h1v1h-1z`;}));});return `<svg class="bitmap11" viewBox="0 0 ${Math.max(1,v.length*6-1)} 7" role="img" aria-label="${esc(v)}" shape-rendering="crispEdges"><path fill="currentColor" d="${p}"/></svg>`;}
clockHTML=function(info){const v=info||{d:0,h:0,m:0,s:0};let title=info?.future?'до начала':'вместе уже';return `<div class="pc11" aria-label="счётчик времени вместе"><svg class="pc11-body" viewBox="0 0 340 292" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="case11" x2=".85" y2="1"><stop stop-color="#fffaf0"/><stop offset=".5" stop-color="#e1e1d3"/><stop offset="1" stop-color="#a4b0a1"/></linearGradient><linearGradient id="side11" x2="1" y2=".4"><stop stop-color="#c4cabc"/><stop offset="1" stop-color="#829485"/></linearGradient><radialGradient id="glass11"><stop stop-color="#e4eed8"/><stop offset=".76" stop-color="#c5d7b9"/><stop offset="1" stop-color="#9eb299"/></radialGradient><linearGradient id="foot11" x2="0" y2="1"><stop stop-color="#e8e8db"/><stop offset="1" stop-color="#9ba99b"/></linearGradient><pattern id="scan11" width="2" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H2" stroke="#627c68" stroke-opacity=".12"/></pattern></defs><ellipse cx="171" cy="282" rx="109" ry="8" fill="#47654f" opacity=".17"/><path d="M133 224h76l-8 39h-60z" fill="url(#side11)" stroke="#7f9180" stroke-width="1.5"/><path d="M116 260h110l32 14v8H82v-8z" fill="url(#foot11)" stroke="#7b907c" stroke-width="1.5"/><path d="M83 274h174" stroke="#fffdf4" stroke-width="2"/><path d="M303 9l24 17q10 8 10 23v151q0 16-16 24l-17 13z" fill="url(#side11)" stroke="#788d7b" stroke-width="1.4"/><rect x="4" y="5" width="315" height="235" rx="17" fill="url(#case11)" stroke="#788c79" stroke-width="1.5"/><rect x="7" y="8" width="309" height="228" rx="14" fill="none" stroke="#fffdf5" stroke-width="2"/><rect x="18" y="20" width="287" height="191" rx="18" fill="#7d907d" stroke="#a7b4a2" stroke-width="2"/><rect x="25" y="27" width="273" height="177" rx="13" fill="#405c4a"/><rect x="30" y="32" width="263" height="167" rx="10" fill="url(#glass11)"/><rect x="30" y="32" width="263" height="167" rx="10" fill="url(#scan11)"/><path d="M38 39Q50 33 82 34h154" fill="none" stroke="#fff" opacity=".35" stroke-width="2"/><g fill="#839384"><rect x="26" y="222" width="43" height="2"/><rect x="26" y="226" width="43" height="2"/></g><text x="82" y="228" font-family="monospace" font-size="9" letter-spacing="1.5" fill="#647c68">interlinked</text><g fill="#b4c3b2" stroke="#8a9c89"><rect x="249" y="220" width="10" height="7" rx="1"/><rect x="264" y="220" width="10" height="7" rx="1"/><circle cx="289" cy="224" r="7"/></g><circle cx="289" cy="224" r="2" fill="#518f59"/><g stroke="#718874" opacity=".65"><path d="M323 45v40M327 49v35M331 53v27"/></g></svg><div class="pc11-display"><div class="pc11-kicker">${pixelText11('мы с тобой')}</div><div class="pc11-title" id="clabel" data-bitmap11>${pixelText11(title)}</div><div class="pc11-clock">${[['cd',v.d,'дней'],['ch',pad(v.h),'часов'],['cm',pad(v.m),'минут'],['cs',pad(v.s),'секунд']].map(([id,num,label])=>`<div class="pc11-unit"><b id="${id}" data-bitmap11>${pixelText11(num)}</b><span>${pixelText11(label)}</span></div>`).join('')}</div><div class="pc11-love">${pixelText11('♥')}</div></div></div>`;};

astroHTML=function(){const people=[me(),partner()];return `<section class="card astro-panel"><div class="eyebrow">celestial archive / 01</div><h2>звёздный архив.</h2><p>Данные из профилей подставляются автоматически. Можно изменить их для расчёта.</p><div class="astro-grid">${people.map((m,i)=>`<div class="astro-person"><strong>${i?'твой человек':'ты'}</strong><label>имя<input id="an${i}" value="${esc(m.name||'')}"></label><label>дата рождения<input id="ad${i}" placeholder="дд/мм/гггг" value="${esc(m.birthday||'')}"></label><label>город рождения · необязательно<input id="ac${i}" list="city-list-astro-${i}" value="${esc(m.profile?.birth_city||'')}">${cityListHTML('city-list-astro-'+i)}</label><label>время рождения · необязательно<input id="at${i}" inputmode="numeric" maxlength="10" placeholder="01:15" value="${esc(m.profile?.birth_time||'')}"></label></div>`).join('')}</div><div class="astro-tabs"><button type="button" onclick="astroShow('matrix')">22 аркана</button><button type="button" onclick="astroShow('numbers')">нумерология</button><button type="button" onclick="astroShow('zodiac')">знаки зодиака</button><button type="button" onclick="astroShow('chart')">натальная карта</button><button type="button" onclick="astroShow('pair')">совместимость</button></div><div id="astroOut" class="astro-result">Выберите раздел для расчёта.</div><p>Астрология и нумерология — символические практики, не научный прогноз.</p></section>`}
matrixHTML=function(){return oldMatrixHTML()+astroHTML()};
const oldRenderV7 = render;
render=function(){oldRenderV7();
 document.querySelectorAll('[data-price-amount]').forEach(inp=>{inp.value=nbspPriceDigits(inp.value); const wrap=inp.closest('form,.edit-form'); if(wrap){const hidden=wrap.querySelector('input[name="price"]'); const cur=wrap.querySelector('[data-price-currency]'); if(hidden) hidden.value=encodePrice(inp.value,cur?.value||'UAH');}});
 if(S.tab==='profile'&&S.profView==='me'&&S.profileEdit){const panel=document.querySelector('.profile-panel');const form=panel?.querySelector('form[data-form="profile"]');if(!form||form.querySelector('.profile-window'))return;panel.classList.add('profile-desktop');const groups=[['identity.exe',['name','gender','call_partner']],['birth data.txt',['birthday','birth_city','birth_time']],['my little world.txt',['about','dream','date']],['favourites.exe',['song','film','book','food','color','hobby','place']],['love language.txt',['love','fear','thanks']]];const save=form.querySelector('button');if(form.querySelector('.profile-window')) return;for(const [title,keys] of groups){const win=document.createElement('section');win.className='profile-window';win.innerHTML=`<div class="profile-window-title"><span>▧ ${title}</span><span aria-hidden="true">_ □ ×</span></div><span class="profile-mini" aria-hidden="true"></span>`;for(const key of keys){const el=form.querySelector(`[name="${key}"]`);if(el)win.append(el.closest('label'));}form.insertBefore(win,save);} }
};

document.addEventListener('click',e=>{const b=e.target.closest('[data-act]'); if(!b) return; if(b.dataset.act==='edit-profile'){e.preventDefault(); S.profileEdit=true; render();} if(b.dataset.act==='cancel-profile'){e.preventDefault(); S.profileEdit=false; render();}});
document.addEventListener('input',e=>{const amount=e.target.closest('[data-price-amount]'); if(amount){amount.value=nbspPriceDigits(amount.value); const wrap=amount.closest('form,.edit-form'); const hidden=wrap?.querySelector('input[name="price"]'); const cur=wrap?.querySelector('[data-price-currency]'); if(hidden) hidden.value=encodePrice(amount.value,cur?.value||'UAH');}});
document.addEventListener('change',e=>{const cur=e.target.closest('[data-price-currency]'); if(cur){const wrap=cur.closest('form,.edit-form'); const amt=wrap?.querySelector('[data-price-amount]'); const hidden=wrap?.querySelector('input[name="price"]'); if(hidden) hidden.value=encodePrice(amt?.value||'',cur.value);}});


const v7Style=document.createElement('style');v7Style.textContent=`
.diary-entry:before,.wcard:before,.profile-window-title,.save-title{display:flex;justify-content:space-between;align-items:center;padding-right:10px;white-space:normal}
.diary-entry:before{content:'▤  Notepad — dear diary'!important;padding-right:60px!important}
.diary-entry:after{background:var(--a-rosepixel) center/contain no-repeat;opacity:1!important}
.diary-entry .window-controls{position:absolute;right:12px;top:6px}
.price-row{display:grid;grid-template-columns:minmax(0,1fr) 140px;gap:10px;grid-column:1/-1}
.monitor-shell{max-width:100%;margin:10px 0 4px}.monitor-topbar{font:11px var(--body);letter-spacing:.18em;text-transform:uppercase;color:#5d7363;margin:0 0 8px 6px}.monitor-frame{position:relative;padding:14px 14px 22px;background:linear-gradient(#748c77,#a9b9a8 14%,#d5e0d0 15%,#738d77 100%);border-radius:23px;box-shadow:inset 0 0 0 2px #516554,inset 0 0 0 10px #7e9781,4px 8px 0 #6076613a}.monitor-frame .clock{border-radius:18px;padding:28px 15px 24px;background:radial-gradient(circle at 50% 40%,#e0ead7,#c1d0b6 64%,#90a38a);box-shadow:inset 0 0 0 2px #617864,inset 0 0 0 10px #375046, inset 0 0 30px #e7f2de;overflow:hidden}.monitor-frame .clock:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(180deg,rgba(40,80,50,.08) 0 2px,transparent 2px 6px);pointer-events:none}.monitor-base{width:38%;height:18px;border-radius:0 0 22px 22px;background:linear-gradient(#788d78,#afbead);margin:0 auto;position:relative;top:-2px;box-shadow:0 10px 0 -2px #7b917d}.monitor-base span{display:block;width:54%;height:26px;border-radius:0 0 20px 20px;background:linear-gradient(#91a48f,#dde8d8);margin:0 auto;position:relative;top:-2px;box-shadow:inset 0 0 0 2px #6d856f}.monitor-since{text-align:center;font-size:11px;color:#5b6e5e;margin-top:10px;letter-spacing:.09em;text-transform:uppercase}
.counter-panel .clock .unit+ .unit{border-left:1px dotted rgba(82,112,85,.5)}
.profile-saved{padding-top:24px;overflow:visible}.profile-collage{position:relative}.profile-saved-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:20px;margin-top:18px;align-items:start}.save-window{position:relative;background:#fffdf9;border:1px solid #91a58f;box-shadow:2px 4px 0 #68806b33;padding-top:29px}.save-title{position:absolute;top:0;left:0;right:0;background:linear-gradient(#a5b8a1,#7f9680);color:#fff;padding:6px 9px;font-size:11px;text-shadow:0 1px #556a58}.save-menu{padding:8px 11px;border-bottom:1px solid #b8c7b7;background:#eef4ea;font-size:12px;color:#5b6f5f}.save-body{padding:13px 14px}.identity-window{transform:rotate(-2deg)}.note-window{transform:rotate(3deg);background:#fffdfb}.media-window{transform:rotate(-1deg);grid-column:1}.details-window{transform:rotate(1deg);grid-column:2;grid-row:1/span 2}.script-line{font:italic 15px var(--display);color:#9b6d85}.big-note{font:italic 34px/1.02 var(--display);letter-spacing:-.05em;color:#926883;margin:8px 0 16px}.note-big{font:italic 28px/1.04 var(--display);color:#865f77;margin-bottom:18px}.note-foot small{display:block;color:#6f8271;margin-bottom:3px}.note-foot b{display:block;font-weight:400;color:#48614d}.profile-note{padding:10px 11px;border:1px solid #aab9a8;background:#fcfcf7;margin:10px 0 0}.profile-note.pink{background:#f8eef4;border-color:#cdb0bf}.profile-note .entry{font:14px/1.45 var(--body)!important;color:#42564a}.media-grid,.detail-grid{display:grid;gap:12px}.chip-row{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}.chip{display:inline-flex;align-items:center;min-height:24px;padding:4px 9px;border:1px solid #aebbaa;background:#f7faf2;box-shadow:inset 1px 1px #fff;color:#516a57}.song-chip{background:#eef4ea}.film-chip{background:#f7edf3;border-color:#cdb0be;color:#8b637a}.show-chip{background:#fff7ee;border-color:#cfbda9;color:#7b6b53}.profile-edit-tools{display:flex;justify-content:flex-end;margin-bottom:10px}.profile-window .profile-mini{opacity:1!important;right:10px;bottom:10px;width:58px;height:58px}.profile-window:nth-child(3) .profile-mini{right:12px;bottom:12px}.profile-window:nth-child(4) .profile-mini{right:14px;bottom:14px}.profile-panel .profile-window:nth-child(4) label:last-child,.profile-panel .profile-window:nth-child(3) label:last-child{padding-right:74px}
.profile-window textarea[name="date"],.profile-window textarea[name="about"]{padding-right:70px}
.wcard:after{right:10px!important;bottom:10px!important;width:88px!important;height:88px!important;opacity:1!important}.wcard .wish-meta strong{font-size:20px;color:#985f82}.wcard:before{content:'♡  wishlist.exe'!important;padding-right:58px!important}.watch-card:before,.idea-card:before,.counter-panel:before,.plant-panel:before,.card:before,.edit-form:before,.home-memory:before,.matrix-wrap:before{display:flex;justify-content:space-between;align-items:center}
.profile-desktop form>button:last-of-type{margin-top:0}.profile-desktop form{display:flex;flex-direction:column;gap:18px}.profile-window{position:relative;padding:35px 18px 16px;background:linear-gradient(180deg,#fffdf9,#eef4ea);border:1px solid #8fa18f;box-shadow:3px 4px 0 #627a6433;width:calc(100% - 40px)}.profile-window:nth-child(even){margin-left:30px}.profile-window-title{position:absolute;top:0;left:0;right:0;background:linear-gradient(#bfd0bc,#99af98);color:#fff;padding:6px 9px;font-size:11px;text-shadow:0 1px #607861}.astro-person input{min-width:0}.app-shell[data-section=profile] .scene-cabinet .pixel-sprite,.app-shell[data-section=profile] .scene-cabinet .scrap-image,.app-shell[data-section=profile] .scene-cabinet .paper-note{opacity:1!important}.app-shell[data-section=profile] .scene-cabinet .pixel-sprite{right:5px!important;bottom:70px!important}.app-shell[data-section=profile] .scene-cabinet .paper-note{left:0!important;transform:rotate(-7deg)!important}.app-shell[data-section=profile] .scene-cabinet .scrap-image{transform:rotate(5deg)!important}
@media (max-width:700px){.price-row{grid-template-columns:1fr}.profile-saved-grid{grid-template-columns:1fr}.details-window,.media-window{grid-column:auto;grid-row:auto}.save-window{transform:none!important}.profile-edit-tools button{width:100%}.profile-window,.profile-window:nth-child(even){width:calc(100% - 8px);margin-left:0}.profile-window .profile-mini{width:48px;height:48px}.wcard:after{width:72px!important;height:72px!important;right:6px!important;bottom:12px!important}}
`;
(document.querySelector('link[href="css/01-main.css"]')||document.head.lastChild).after(v7Style);

/* ===== start ===== */
async function init(){
  if (location.hash.includes('type=recovery')) S.recovery = true;
  const { data } = await sb.auth.getSession();
  S.user = data.session?.user || null;
  sb.auth.onAuthStateChange(async (ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; render(); return; }
    if (ev === 'SIGNED_IN' && session && !S.entered) { S.user = session.user; await enter(); }
    if (ev === 'SIGNED_OUT') { S.user = null; S.entered = false; S.couple = null; S.data = {}; if (S.chan) sb.removeChannel(S.chan); render(); }
  });
  if (S.user) await enter(); else render();
}
/* start-up moved to js/04-fly.js */
