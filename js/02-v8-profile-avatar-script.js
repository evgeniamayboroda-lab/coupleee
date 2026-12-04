
(function(){
  const AVATARS = [
    {id:'cat_flower_f', gender:'девушка', pair:'Цветочные котики', role:'её вариант', src:'assets/avatars/cat_flower_f.webp'},
    {id:'cat_flower_m', gender:'парень', pair:'Цветочные котики', role:'его вариант', src:'assets/avatars/cat_flower_m.webp'},
    {id:'cat_fruit_f', gender:'девушка', pair:'Ягодные котики', role:'её вариант', src:'assets/avatars/cat_fruit_f.webp'},
    {id:'cat_fruit_m', gender:'парень', pair:'Ягодные котики', role:'его вариант', src:'assets/avatars/cat_fruit_m.webp'},
    {id:'bunny_flower_f', gender:'девушка', pair:'Зайчики с цветами', role:'её вариант', src:'assets/avatars/bunny_flower_f.webp'},
    {id:'bunny_flower_m', gender:'парень', pair:'Зайчики с цветами', role:'его вариант', src:'assets/avatars/bunny_flower_m.webp'},
    {id:'bunny_bow_f', gender:'девушка', pair:'Зайчики с бантиками', role:'её вариант', src:'assets/avatars/bunny_bow_f.webp'},
    {id:'bunny_bow_m', gender:'парень', pair:'Зайчики с бантиками', role:'его вариант', src:'assets/avatars/bunny_bow_m.webp'}
  ];
  const META = Object.fromEntries(AVATARS.map(a=>[a.id,a]));
  const dateToInput = v => { const p = (typeof parseDate === 'function') ? parseDate(v) : null; return p ? `${String(p.y).padStart(4,'0')}-${String(p.mo).padStart(2,'0')}-${String(p.d).padStart(2,'0')}` : ''; };
  const inputToRu = v => { if(!v) return ''; if(/^\d{4}-\d{2}-\d{2}$/.test(v)){ const [y,m,d]=v.split('-'); return `${d}/${m}/${y}`; } return v; };
  const normalizeDateLike = v => { if(!v) return ''; return /^\d{4}-\d{2}-\d{2}$/.test(v) ? inputToRu(v) : v; };
  const avatarFor = (m={}) => { const saved = m.profile && m.profile.avatar; if(saved && META[saved]) return META[saved]; const g = m.gender||''; return null; };
  const avatarImg = (m, cls='') => { const a = avatarFor(m); return a ? `<img src="${a.src}" alt="${esc(a.pair)}" class="${cls}">` : `<span class="avatar-letter">${esc((m.name||'я')[0])}</span>`; };
  const avatarFieldHTML = (selected='', gender='') => `
    <div class="avatar-field">
      <span>аватар профиля · можно выбрать парный с вашим человеком</span>
      <div class="avatar-picker" data-avatar-picker>
        ${AVATARS.map(a=>`<label class="avatar-option ${selected===a.id?'active':''}" data-avatar-option data-gender="${a.gender}"><input type="radio" name="avatar" value="${a.id}" ${selected===a.id?'checked':''}><img src="${a.src}" alt="${esc(a.pair)}"><b>${esc(a.pair)}</b><small>${esc(a.role)}${partner()?.profile?.avatar&&META[partner().profile.avatar]?.pair===a.pair&&partner().profile.avatar!==a.id?' · парный ♡':''}</small></label>`).join('')}
      </div>
    </div>`;

  profileSavedWindow = function(m, eyebrow='твой человек'){
    const p=m.profile||{};
    const mediaBlocks=[['любимые песни',chipsHTML(p.song,'song')],['любимые фильмы',chipsHTML(p.film,'film')],['любимые книги / прежние записи',chipsHTML(p.book,'show')],['аниме',chipsHTML(p.anime,'show')],['сериалы',chipsHTML(p.series,'show')],['мультфильмы',chipsHTML(p.cartoon,'show')]].map(([t,b])=>`<div class="mini-stack"><div class="meta">${t}</div>${b}</div>`).join('');
    const avatar = avatarFor(m);
    const bd = m.birthday ? `<span><b>дата:</b> ${esc(m.birthday)}</span>` : '';
    const city = p.birth_city ? `<span><b>город:</b> ${esc(p.birth_city)}</span>` : '';
    const time = p.birth_time ? `<span><b>время:</b> ${esc(p.birth_time)}</span>` : '';
    return `<section class="card profile-saved content-panel"><div class="profile-collage"><div class="profile-top"><div class="profile-avatar-badge">${avatarImg(m)}</div><div class="profile-top-copy"><div class="eyebrow">${eyebrow}</div><h2>${esc(m.name||'профиль')}</h2>${givenNick(m)?`<div class="sub">${esc(givenNick(m))}</div>`:''}<div class="profile-birthline">${bd}${city}${time}</div></div></div><div class="profile-saved-grid"><article class="save-window identity-window">${avatar?`<div class="profile-avatar-stand" aria-hidden="true">${avatarImg(m)}</div>`:''}<div class="save-title"><span>▧ about my person</span><span>_ □ ×</span></div><div class="save-menu">File　Edit　View　Help</div><div class="save-body"><div class="identity-copy"><div class="script-line">${esc(m.gender||'')||'ты'}</div><div class="big-note">${esc(p.about||'все маленькие детали — здесь.')}</div></div><div class="profile-id-grid">${kvBlock('мечта',p.dream,'pink')}${kvBlock('идеальное свидание',p.date)}${kvBlock('любимая еда',p.food)}${kvBlock('любимый цвет',p.color)}</div></div></article><article class="save-window note-window"><div class="save-title"><span>♡ a little note</span><span>_ □ ×</span></div><div class="save-body"><div class="note-big">${esc(p.thanks||'to know you is to love you')}</div><div class="note-foot"><small>парный аватар</small><b>${avatar?esc(avatar.pair)+' · '+esc(avatar.role):'аватар пока не выбран'}</b></div><div class="profile-note pink"><div class="meta">как я чувствую любовь</div><div class="entry">${p.love?esc(p.love):'<span class="sub">пока не заполнено</span>'}</div></div></div></article><article class="save-window media-window"><div class="save-title"><span>♫ favourites</span><span>_ □ ×</span></div><div class="save-body media-grid">${mediaBlocks}</div></article><article class="save-window details-window"><div class="save-title"><span>▤ little questions</span><span>_ □ ×</span></div><div class="save-body detail-grid">${kvBlock('чего я немного боюсь',p.fear)}${kvBlock('хобби',p.hobby)}${kvBlock('любимое место',p.place)}${kvBlock('город рождения',p.birth_city)}${kvBlock('время рождения',p.birth_time)}${kvBlock('что меня вдохновляет',p.dream,'pink')}</div></article></div></div></section>`;
  };

  profileView = function(id){ const m=S.members[id]||{}, eyebrow=id===S.user?.id?'это тоже ты':'твой человек'; return profileSavedWindow(m,eyebrow); };

  profileHTML = function(){
    const m=me(), p=m.profile||{}, currentAvatar=(p.avatar && META[p.avatar])?p.avatar:(avatarFor(m)?.id||'');
    const seg=`<div class="seg"><button data-act="pview" data-view="me" class="${S.profView==='me'?'on':''}">мой профиль</button><button data-act="pview" data-view="partner" class="${S.profView!=='me'?'on':''}">профиль партнёра</button></div>`;
    if(S.profView!=='me') return seg+(partnerId()?profileView(partnerId()):`<section class="card"><h2>скоро здесь будет твой человек.</h2><p class="sub">поделитесь кодом пары, чтобы присоединиться друг к другу.</p><p class="sub">ваш код: <b>${esc(S.couple.code)}</b></p></section>`);
    if(!S.profileEdit) return seg+`<div class="profile-edit-tools"><button data-act="edit-profile">редактировать профиль</button></div>`+profileSavedWindow(m,'все маленькие детали');

    const win = (title, content) => `<section class="profile-window"><div class="profile-window-title"><span>▧ ${title}</span><span aria-hidden="true">_ □ ×</span></div><span class="profile-mini" aria-hidden="true" ></span>${content}</section>`;
    const left = [
      win('identity.exe', `
        ${avatarFieldHTML(currentAvatar, m.gender||'')}
        <label>имя<input name="name" value="${esc(m.name||'')}" maxlength="40" autocomplete="given-name"></label>
        <label>кто вы<select name="gender"><option value="">не указывать</option><option value="девушка" ${m.gender==='девушка'?'selected':''}>девушка</option><option value="парень" ${m.gender==='парень'?'selected':''}>парень</option></select></label>
        <label>как вы зовёте партнёра · можно несколько через запятую<input name="call_partner" value="${esc(m.call_partner||'')}" maxlength="120" placeholder="например: солнышко, зая"></label>`),
      win('birth data.txt', `
        <label>дата рождения<input type="date" name="birthday_ui" value="${dateToInput(m.birthday||'')}"><input type="hidden" name="birthday" value="${esc(m.birthday||'')}"></label>
        <label>город рождения · необязательно<input name="birth_city" list="city-list-profile" value="${esc(p.birth_city||'')}" maxlength="200" placeholder="например, Киев">${cityListHTML('city-list-profile')}</label>
        <label>время рождения · необязательно<input type="time" name="birth_time" value="${esc((p.birth_time||'').slice(0,5))}"></label>`),
      win('my little world.txt', `
        <label>о себе<textarea name="about" maxlength="600">${esc(p.about||'')}</textarea></label>
        <label>мечта<textarea name="dream" maxlength="600">${esc(p.dream||'')}</textarea></label>
        <label>идеальное свидание<textarea name="date" maxlength="600">${esc(p.date||'')}</textarea></label>`)
    ].join('');
    const right = [
      win('favourites.exe', `
        <label>любимые песни · можно несколько<textarea name="song" maxlength="600" placeholder="каждую с новой строки">${esc(p.song||'')}</textarea></label>
        <label>любимые фильмы · можно несколько<textarea name="film" maxlength="600" placeholder="каждый с новой строки">${esc(p.film||'')}</textarea></label>
        <label>любимые книги / прежние записи<textarea name="book" maxlength="600" placeholder="каждый с новой строки">${esc(p.book||'')}</textarea></label>
        <label>аниме<textarea name="anime" maxlength="600" placeholder="каждое с новой строки">${esc(p.anime||'')}</textarea></label><label>сериалы<textarea name="series" maxlength="600" placeholder="каждый с новой строки">${esc(p.series||'')}</textarea></label><label>мультфильмы<textarea name="cartoon" maxlength="600" placeholder="каждый с новой строки">${esc(p.cartoon||'')}</textarea></label><label>любимая еда<input name="food" value="${esc(p.food||'')}" maxlength="200"></label>
        <label>любимый цвет<input name="color" value="${esc(p.color||'')}" maxlength="200"></label>
        <label>хобби<input name="hobby" value="${esc(p.hobby||'')}" maxlength="200"></label>
        <label>любимое место<input name="place" value="${esc(p.place||'')}" maxlength="200"></label>`),
      win('love language.txt', `
        <label>как я чувствую любовь<select name="love"><option value="">не выбрано</option>${LOVE.map(o=>`<option ${p.love===o?'selected':''}>${o}</option>`).join('')}</select></label>
        <label>чего я немного боюсь<input name="fear" value="${esc(p.fear||'')}" maxlength="200"></label>
        <label>за что я хочу сказать спасибо партнёру<textarea name="thanks" maxlength="600">${esc(p.thanks||'')}</textarea></label>`)
    ].join('');

    return seg+`<section class="card profile-panel content-panel"><div class="profile-top"><div class="profile-monogram profile-avatar-mini">${avatarImg({gender:m.gender, profile:{avatar:currentAvatar}})}</div><div><div class="eyebrow">все маленькие детали</div><h2>${inkText('о тебе.')}</h2></div></div><form data-form="profile"><div class="profile-form-grid"><div>${left}</div><div>${right}</div></div><div class="profile-actions"><button>сохранить профиль</button><button type="button" class="ghost" data-act="cancel-profile">отменить</button></div></form></section>`;
  };

  astroHTML = function(){
    const people=[me(),partner()];
    return `<section class="card astro-panel"><div class="eyebrow">celestial archive / 01</div><h2>звёздный архив.</h2><p>Данные из профилей подставляются автоматически. Выберите индивидуальную матрицу, нумерологию, знаки, натальные карты или синастрию. Для расчёта домов выберите известный город и точное время.</p><div class="astro-grid">${people.map((m,i)=>`<div class="astro-person"><strong>${i?'твой человек':'ты'}</strong><label>имя<input id="an${i}" value="${esc(m.name||'')}"></label><label>дата рождения<input type="date" id="ad${i}" value="${dateToInput(m.birthday||'')}"></label><label>город рождения · необязательно<input id="ac${i}" list="city-list-astro-${i}" value="${esc(m.profile?.birth_city||'')}">${cityListHTML('city-list-astro-'+i)}</label><label>время рождения · необязательно<input type="text" inputmode="numeric" placeholder="чч:мм" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" id="at${i}" value="${esc((m.profile?.birth_time||'').slice(0,5))}"></label></div>`).join('')}</div><div class="astro-tabs"><button type="button" onclick="astroShow('matrix')">22 аркана</button><button type="button" onclick="astroShow('numbers')">нумерология</button><button type="button" onclick="astroShow('zodiac')">знаки зодиака</button><button type="button" onclick="astroShow('chart')">натальная карта</button><button type="button" onclick="astroShow('pair')">совместимость</button></div><div id="astroOut" class="astro-result"><div class="astro-hero"><h3>что здесь можно посмотреть</h3><p>Выберите раздел выше, чтобы увидеть развёрнутую интерпретацию. Положения планет рассчитаны по встроенным суточным эфемеридам; без времени и поддерживаемого города дома не рассчитываются.</p></div></div><p>Астрология и нумерология — символические практики, не научный прогноз.</p></section>`;
  };

  const SIGN_TRAITS = {
    'Овен':['инициативность','прямота','огонь в чувствах'], 'Телец':['надёжность','чувственность','любовь к устойчивости'], 'Близнецы':['легкость общения','любопытство','переменчивость'],
    'Рак':['эмоциональность','домашность','бережность'], 'Лев':['щедрость','яркость','потребность в признании'], 'Дева':['внимание к деталям','забота делами','практичность'],
    'Весы':['романтичность','стремление к гармонии','вкус к красоте'], 'Скорпион':['глубина','сильная привязанность','интенсивность'], 'Стрелец':['оптимизм','свобода','тяга к приключениям'],
    'Козерог':['надёжность','сдержанность','долгая перспектива'], 'Водолей':['независимость','оригинальность','дружба как основа'], 'Рыбы':['эмпатия','мечтательность','тонкое чувство настроения']
  };
  const NUMERIC_HINT = {
    1:['любишь начинать первой/первым','важно чувствовать лидерство','подходят ясные цели'], 2:['сильна тема пары','важны мягкость и внимание','чутко реагируешь на атмосферу'],
    3:['тебя оживляют эмоции и разговоры','много творческой искры','важно не заскучать'], 4:['нужна опора и предсказуемость','умеешь строить систему','ценишь надёжные ритуалы'],
    5:['важны свобода и движение','любишь новизну','плохо переносишь застой'], 6:['любишь заботиться','нужен уют','часто становишься сердцем дома'],
    7:['тянет к глубине и смыслу','нужно личное пространство','любишь анализировать чувства'], 8:['сильный внутренний стержень','важно уважение','комфортно, когда есть план'],
    9:['много щедрости и тепла','тянет помогать','нужно вдохновение'], 11:['сильная интуиция','чувствуешь невидимое','важны тонкие сигналы'],
    22:['умеешь воплощать большие идеи','любишь строить надолго','важна общая цель'], 33:['много любви и принятия','хочется поддерживать других','сильна тема душевной близости']
  };
  const compatText = (a,b) => {
    if(!a || !b) return 'Нужны обе даты рождения, чтобы показать совместимость.';
    const same = a===b;
    if(same) return `У вас совпадает солнечный знак — ${a}. Это часто даёт быстрое ощущение узнавания: похожий темп, общий стиль реакции и понятные друг другу триггеры. Важно только не усиливать одни и те же слабые места.`;
    return `${a} и ${b} дают отношения, где важен баланс темпа, способа говорить о чувствах и потребности в свободе / стабильности. Такая пара раскрывается особенно хорошо, когда вы не пытаетесь быть одинаковыми, а используете различия как ресурс.`;
  };

  astroShow = function(mode){
    const get = i => ({
      name: document.getElementById('an'+i)?.value || (i?'партнёр':'ты'),
      date: normalizeDateLike(document.getElementById('ad'+i)?.value || ''),
      city: document.getElementById('ac'+i)?.value || '',
      time: document.getElementById('at'+i)?.value || ''
    });
    const a=get(0), b=get(1), people=[a,b];
    const parsed = people.map(x => typeof parseDate==='function' ? parseDate(x.date) : null);
    const nums = parsed.map(x => x ? lifePath(x) : null);
    const signs = people.map(x => astroSign(x.date));
    const out = document.getElementById('astroOut'); if(!out) return;

    if(mode==='numbers'){
      out.innerHTML = `<div class="astro-hero"><h3>нумерологический портрет</h3><p>Это не одно короткое число, а мягкая интерпретация того, как человек проявляется в близости, что ему важно и что даёт чувство «своего» пространства.</p></div><div class="astro-columns">${people.map((p,i)=>{const n=nums[i]; const bullets = n && NUMERIC_HINT[n] ? NUMERIC_HINT[n].map(x=>`<li>${esc(x)}</li>`).join('') : '<li>укажите дату рождения, чтобы получить описание</li>'; return `<article class="astro-card"><h4>${esc(p.name)} · ${n||'?'}</h4><p>${esc(n ? (LIFE[n]||'') : 'Дата рождения пока не указана.')}</p><ul class="astro-bullets">${bullets}</ul><p>${n ? `В отношениях число ${n} чаще всего ищет ${esc((NUMERIC_HINT[n]||[])[1]||'эмоциональную понятность')}, а лучше раскрывается через понятные знаки внимания и ощущение, что вашу индивидуальность видят.` : ''}</p></article>`}).join('')}</div>`;
      return;
    }

    if(mode==='zodiac'){
      out.innerHTML = `<div class="astro-hero"><h3>солнечные знаки</h3><p>Здесь — расширенное чтение по календарной дате. Это не полная натальная карта, но уже помогает почувствовать общий стиль эмоций и любви.</p></div><div class="astro-columns">${people.map((p,i)=>{const s=signs[i]; const traits=s&&SIGN_TRAITS[s]?SIGN_TRAITS[s]:[]; return `<article class="astro-card"><h4>${esc(p.name)} · ${esc(s||'укажите дату')}</h4><p>${s?`${esc(p.name)} обычно проявляется через ${traits.slice(0,2).join(' и ')}. В отношениях для ${s} важны ${traits[2]||'эмоциональная ясность'} и чувство, что рядом есть место быть собой.`:'Укажите дату рождения, чтобы увидеть знак и описание.'}</p>${traits.length?`<ul class="astro-bullets">${traits.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</article>`}).join('')}</div>`;
      return;
    }

    if(mode==='chart'){
      const enough = parsed[0] && parsed[1];
      out.innerHTML = enough ? `<div class="astro-hero"><h3>предварительная натальная карта / синастрия</h3><p>Это расширённая интерпретация по введённым данным. Настоящий астродвижок с планетами, домами и аспектами сюда пока не подключён, но блок уже ощущается как полноценный раздел, а не заглушка.</p></div>
      <div class="astro-columns">
        ${people.map((p,i)=>{const s=signs[i], n=nums[i]; return `<article class="astro-card"><h4>${esc(p.name)}</h4><p><b>База:</b> ${esc(s||'—')} · число пути ${n||'—'}.</p><p>${p.city?`<b>Место рождения:</b> ${esc(p.city)}.`:'<b>Место рождения:</b> не указано.'} ${p.time?`<b>Время:</b> ${esc(p.time)}.`:'<b>Время:</b> не указано, поэтому асцендент и дома не персонализируются.'}</p><p>${s?`По знаку ${esc(s)} можно ожидать, что человек проявляет чувства через ${esc((SIGN_TRAITS[s]||['собственный уникальный стиль'])[0])}, а в близости особенно ценит ${esc((SIGN_TRAITS[s]||['эмоциональную ясность'])[2]||'эмоциональную ясность')}.`:''}</p><p>${n?`Число ${n} добавляет к этому оттенок: ${esc(LIFE[n]||'')}. В результате образ получается более объёмным — не только «какой знак», но и «как именно проживается связь».`:''}</p></article>`}).join('')}
      </div>
      <article class="astro-card"><h4>синастрия пары</h4><p>${compatText(signs[0],signs[1])}</p><p>Даже без точного положения планет уже видно, где у вас точки притяжения: стиль общения, скорость сближения, потребность в нежности или свободе. Когда будет подключён полноценный модуль, сюда можно добавить аспекты Венеры, Марса, Луны и домов.</p><ul class="astro-bullets"><li>эмоциональный темп пары: ${esc(signs[0]||'—')} + ${esc(signs[1]||'—')}</li><li>вектор близости: ${esc(nums[0]||'?')} + ${esc(nums[1]||'?')}</li><li>что важно обсуждать: ожидания, ритуалы заботы и личные границы</li></ul></article>` : `<div class="astro-hero"><h3>предварительная натальная карта / синастрия</h3><p>Нужны обе даты рождения. Город и время необязательны, но помогают сделать описание более адресным.</p></div>`;
      return;
    }

    const pairNum = nums.every(x=>x!==null) ? reduceNum(nums[0]+nums[1]) : null;
    out.innerHTML = pairNum ? `<div class="astro-hero"><h3>совместимость пары</h3><p>Этот раздел сочетает знак, нумерологию и общий тон связи. Он не предсказывает судьбу, но хорошо подходит для красивого, объёмного объяснения того, как вы чувствуете друг друга.</p></div>
      <div class="astro-pair-score"><div class="astro-pill"><b>${pairNum}</b><span>число пары</span></div><div class="astro-pill"><b>${esc(signs[0]||'—')}</b><span>${esc(a.name)}</span></div><div class="astro-pill"><b>${esc(signs[1]||'—')}</b><span>${esc(b.name)}</span></div></div>
      <div class="astro-columns"><article class="astro-card"><h4>что вас соединяет</h4><p>${esc(LIFE[pairNum]||'') || 'У вас есть общий тон связи.'}</p><p>${compatText(signs[0],signs[1])}</p></article><article class="astro-card"><h4>на что опираться</h4><ul class="astro-bullets"><li>говорить не только о любви, но и о стиле заботы</li><li>создавать собственные маленькие ритуалы пары</li><li>не сравнивать чувства по интенсивности — у каждого свой язык близости</li></ul><p>В хорошем варианте эта пара раскрывается через ощущение «мы на одной стороне», даже если способы проявляться различаются.</p></article></div>` : `<div class="astro-hero"><h3>совместимость пары</h3><p>Введите обе даты рождения, чтобы увидеть число пары и расширенное описание совместимости.</p></div>`;
  };

  let EPH9=null; window.__setEph9=function(v){EPH9=v;}; window.__hasEph9=function(){return !!EPH9;};
const planet9=['Солнце','Луна','Меркурий','Венера','Марс','Юпитер','Сатурн','Уран','Нептун','Плутон'];
const glyph9=['☉','☽','☿','♀','♂','♃','♄','♅','♆','♇'];
const signs9=['Овен','Телец','Близнецы','Рак','Лев','Дева','Весы','Скорпион','Стрелец','Козерог','Водолей','Рыбы'];
const glyphs9=['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
const cities9=[['Киев / Київ',50.4501,30.5234,'Europe/Kyiv','Киев|Київ|Kyiv|Kiev'],['Львов / Львів',49.8397,24.0297,'Europe/Kyiv','Львов|Львів|Lviv'],['Одесса / Одеса',46.4825,30.7233,'Europe/Kyiv','Одесса|Одеса|Odesa|Odessa'],['Харьков / Харків',49.9935,36.2304,'Europe/Kyiv','Харьков|Харків|Kharkiv'],['Днепр / Дніпро',48.4647,35.0462,'Europe/Kyiv','Днепр|Дніпро|Dnipro'],['Запорожье / Запоріжжя',47.8388,35.1396,'Europe/Kyiv','Запорожье|Запоріжжя'],['Винница / Вінниця',49.2331,28.4682,'Europe/Kyiv','Винница|Вінниця'],['Чернигов / Чернігів',51.4982,31.2893,'Europe/Kyiv','Чернигов|Чернігів'],['Черкассы / Черкаси',49.4444,32.0598,'Europe/Kyiv','Черкассы|Черкаси'],['Полтава',49.5883,34.5514,'Europe/Kyiv','Полтава'],['Ужгород',48.6208,22.2879,'Europe/Kyiv','Ужгород'],['Івано-Франківськ',48.9226,24.7111,'Europe/Kyiv','Івано-Франківськ|Ивано-Франковск'],['Бровары / Бровари',50.5111,30.7909,'Europe/Kyiv','Бровары|Бровари'],['Варшава',52.2297,21.0122,'Europe/Warsaw','Варшава|Warsaw'],['Берлин',52.52,13.405,'Europe/Berlin','Берлин|Berlin'],['Прага',50.0755,14.4378,'Europe/Prague','Прага|Prague'],['Лондон',51.5074,-.1278,'Europe/London','Лондон|London'],['Париж',48.8566,2.3522,'Europe/Paris','Париж|Paris']];
const norm9=x=>((x%360)+360)%360;
const diff9=(a,b)=>((a-b+540)%360)-180;
let eph9;
function getEph9(t){if(!eph9){const b=atob(EPH9);eph9=new Uint16Array(b.length/2);for(let i=0;i<eph9.length;i++)eph9[i]=b.charCodeAt(i*2)+256*b.charCodeAt(i*2+1);}const q=(t-Date.UTC(1950,0,1))/86400000,i=Math.floor(q),f=q-i;if(i<0||i+1>=eph9.length/10)return null;return planet9.map((_,j)=>{const a=eph9[i*10+j]/100,b=eph9[(i+1)*10+j]/100;return norm9(a+diff9(b,a)*f);});}
function city9(v){return cities9.find(c=>[c[0],...c[4].split('|')].some(x=>x.toLowerCase()===String(v).trim().toLowerCase()));}
function utc9(p,time,zone){const [h,m]=time.split(':').map(Number);const target=Date.UTC(p.y,p.mo-1,p.d,h,m);let t=target;for(let i=0;i<4;i++){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).filter(x=>x.type!=='literal').map(x=>[x.type,+x.value]));const asUTC=Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second);t+=target-asUTC;}return t;}
function asc9(t,lat,lon){const d=t/86400000+2440587.5-2451545,theta=norm9(280.46061837+360.98564736629*d+lon)*Math.PI/180,eps=23.4393*Math.PI/180,phi=lat*Math.PI/180;return norm9(Math.atan2(-Math.cos(theta),Math.sin(theta)*Math.cos(eps)+Math.tan(phi)*Math.sin(eps))*180/Math.PI+180);}
const signInfo9=[['инициатива и смелость','прямой разговор','нетерпение','самостоятельные проекты'],['устойчивость и чувственность','поступки и постоянство','упрямство','практические задачи'],['любопытство и обмен идеями','разговор и юмор','рассеянность','обучение и коммуникации'],['забота и память','чувство дома','обидчивость','создание безопасной среды'],['творчество и щедрость','тепло и признание','чувствительность к критике','самовыражение'],['наблюдательность и порядок','помощь в мелочах','излишняя требовательность','анализ и мастерство'],['гармония и эстетика','диалог и взаимность','нерешительность','посредничество'],['глубина и сосредоточенность','доверие и искренность','закрытость','исследование и перемены'],['интерес к миру и свобода','общие открытия','поспешные обещания','путешествия и знания'],['цель и ответственность','надёжность','чрезмерный контроль','долгосрочные проекты'],['оригинальность и независимость','дружба и пространство','отстранённость','новаторство'],['воображение и сочувствие','нежность и понимание','размытые границы','творчество и поддержка']];
const planetMeaning9=[['личность и жизненные цели','Как проявлять индивидуальность и выбирать направление.'],['эмоции и чувство безопасности','Что помогает отдыхать, доверять и чувствовать себя дома.'],['общение и мышление','Как воспринимаются идеи, слова и объяснения.'],['привязанность и эстетика','Какие проявления заботы и красоты могут быть привлекательны.'],['энергия и инициативность','Как символически описываются действие и разрешение разногласий.'],['рост и убеждения','Темы обучения, расширения горизонтов и возможностей.'],['ответственность и границы','Темы дисциплины, терпения и долгосрочных обязательств.'],['независимость и перемены','Отношение к новизне и нестандартным идеям.'],['мечты и воображение','Темы вдохновения, идеализации и ясности.'],['глубокие изменения','Символические темы обновления и личной силы.']];
const houses9=['личность','ресурсы и деньги','общение и обучение','дом и семья','творчество и радость','повседневность','партнёрство','общие ресурсы и доверие','познание мира','карьера и цели','друзья и сообщества','внутренний мир'];
const aspects9=[[0,'соединение',7,'усиливает общую тему'],[60,'секстиль',4,'приглашает к сотрудничеству'],[90,'квадрат',6,'показывает контраст, который можно обсуждать'],[120,'трин',6,'символизирует лёгкость взаимодействия'],[180,'оппозиция',7,'предлагает искать баланс']];
function chartData9(i){let name=document.getElementById('an'+i).value||('профиль '+(i+1)),p=parseDate(normalizeDateLike(document.getElementById('ad'+i).value)),city=document.getElementById('ac'+i).value,time=document.getElementById('at'+i).value,c=city9(city);if(!p)return {name,error:'Укажите дату рождения.'};let known=!!(/^([01]\d|2[0-3]):[0-5]\d$/.test(time)&&c),t=known?utc9(p,time,c[3]):Date.UTC(p.y,p.mo-1,p.d,12),pos=getEph9(t);if(!pos)return {name,error:'Таблица планет доступна для дат 1950–2070.'};let asc=known?asc9(t,c[1],c[2]):null;return {name,p,city,time,c,known,t,pos,asc,n:lifePath(p)};}
function wheel9(c){const xy=(a,r)=>[150+Math.cos((a-90)*Math.PI/180)*r,150+Math.sin((a-90)*Math.PI/180)*r];let s='<svg viewBox="0 0 300 300" class="natal-wheel" role="img" aria-label="Круг знаков и положений планет"><circle cx="150" cy="150" r="139" fill="#f8f1f4" stroke="#829788"/><circle cx="150" cy="150" r="113" fill="#eef3e8" stroke="#829788"/><circle cx="150" cy="150" r="76" fill="#fbf9f4" stroke="#b7c4b4"/>';for(let i=0;i<12;i++){let a=xy(i*30,113),b=xy(i*30,139),v=xy(i*30+15,126);s+=`<path d="M${a.join(' ')}L${b.join(' ')}" stroke="#9bac99"/><text x="${v[0]}" y="${v[1]+5}" text-anchor="middle" font-size="17" fill="#6b826f">${glyphs9[i]}</text>`;}let occupied=[];c.pos.forEach((p,i)=>{let r=98-(occupied.filter(x=>Math.abs(diff9(x,p))<13).length%3)*15;occupied.push(p);let v=xy(p,r),a=xy(p,111);s+=`<path d="M${a.join(' ')}L${v.join(' ')}" stroke="#aa8299"/><text x="${v[0]}" y="${v[1]+4}" text-anchor="middle" font-size="14" fill="#634e62">${glyph9[i]}</text>`;});if(c.known){let a=xy(c.asc,110),b=xy(c.asc,76);s+=`<path d="M${a.join(' ')}L${b.join(' ')}" stroke="#ad658b" stroke-width="3"/>`;}return s+'<text x="150" y="145" text-anchor="middle" font-size="12" fill="#65776a">natal archive</text><text x="150" y="164" text-anchor="middle" font-size="12" fill="#a17089">'+(c.known?'asc '+glyphs9[Math.floor(c.asc/30)]:'utc 12:00')+'</text></svg>';}
function aspectList9(a,b,same=false){let out=[];a.pos.forEach((x,i)=>b.pos.forEach((y,j)=>{if(same&&i>=j)return;let d=Math.abs(diff9(x,y));let asp=aspects9.find(k=>Math.abs(d-k[0])<=k[2]);if(asp)out.push({i,j,asp,orb:Math.abs(d-asp[0])});}));return out.sort((a,b)=>a.orb-b.orb);}
function posLabel9(p){return `${signs9[Math.floor(p/30)]} ${Math.floor(p%30)}° ${Math.floor((p%1)*60)}′`;}
function card9(title,body){return `<article class="astro-card"><h4>${esc(String(title).toLowerCase())}</h4>${body}</article>`;}
function txt9(v){return `<p>${esc(String(v).toLowerCase())}</p>`;}
function natal9(c){if(c.error)return card9(c.name,txt9(c.error));const A=window.ASTRO,base=Math.floor(c.asc/30)*30,sg=p=>Math.floor(p/30),hs=p=>c.known?Math.floor(norm9(p-base)/30):null;
const note=c.known?'Часовой пояс определён по городу, планеты рассчитаны по суточным эфемеридам. Дома — цельнознаковые.':'Без точного времени и города из списка положения показаны на полдень: Луна и планеты на границе знаков могут отличаться, асцендент и дома не считаются.';
const S0=A.SIGN[sg(c.pos[0])];
const body=i=>{const s=sg(c.pos[i]);let t=i===0?S0.p+' Тень: '+S0.shadow:i===1?A.MOON[s]:i===2?A.MERCURY[s]:i===3?A.VENUS[s]:i===4?A.MARS[s]:i===5?A.JUPITER[s]:i===6?A.SATURN[s]:A.OUTER[i-7]+' Здесь это '+A.SIGN_KEY[s]+'.';const h=hs(c.pos[i]);return txt9(t)+(h!==null?txt9('Ярче всего это проявляется '+A.HOUSE[h]+'.'):'');};
const big=card9('Главное о человеке',txt9('Солнце в знаке '+signs9[sg(c.pos[0])]+', Луна в знаке '+signs9[sg(c.pos[1])]+(c.known?', асцендент в знаке '+signs9[sg(c.asc)]:'')+'. Солнце — кто он по сути, Луна — что ему нужно для покоя'+(c.known?', асцендент — каким его видят с первого взгляда.':'.'))+txt9(S0.p)+txt9('Внутри: '+A.MOON[sg(c.pos[1])])+(c.known?txt9(A.ASC[sg(c.asc)]):''));
const love=card9('Как он любит',txt9(A.VENUS[sg(c.pos[3])])+txt9('В желании и в ссоре: '+A.MARS[sg(c.pos[4])])+txt9(S0.love+' '+S0.need));
const asp=aspectList9(c,c,true).slice(0,10).map(a=>`<h4>${esc((planet9[a.i]+' — '+planet9[a.j]+' · '+a.asp[1]).toLowerCase())}</h4>`+txt9(A.natalAspect(a.i,a.j,a.asp[1]))).join('')||txt9('Нет точных аспектов в выбранных орбисах.');
return `<section class="natal-report"><div class="astro-hero"><h3>${esc(c.name)} · натальная карта</h3>${txt9(note)}${wheel9(c)}${c.known?txt9('Асцендент: '+posLabel9(c.asc)):''}</div><div class="planet-table">${c.pos.map((p,i)=>`<div><span>${glyph9[i]} ${planet9[i]}</span><b>${posLabel9(p)}</b>${c.known?`<small>дом ${Math.floor(norm9(p-base)/30)+1}</small>`:''}</div>`).join('')}</div>${big}${love}${c.pos.map((p,i)=>card9(A.PLANET_TITLE[i]+' · '+signs9[sg(p)],body(i))).join('')}${card9('Аспекты · как планеты ладят между собой',asp)}${c.known?card9('Двенадцать домов',A.HOUSE_NAME.map((h,i)=>txt9(`${i+1} дом · ${h}: знак ${signs9[(sg(c.asc)+i)%12]}. Здесь проявляются ${A.SIGN_KEY[(sg(c.asc)+i)%12]}.`)).join('')):''}</section>`;}
const arc9=['','Маг','Жрица','Императрица','Император','Иерофант','Влюблённые','Колесница','Справедливость','Отшельник','Колесо Фортуны','Сила','Повешенный','Трансформация','Умеренность','Дьявол','Башня','Звезда','Луна','Солнце','Суд','Мир','Шут'];
const arcThemes9=['','инициатива','интуиция','созидание','структура','ценности','выбор и близость','движение','справедливость','самопознание','перемены','выдержка','новый взгляд','обновление','баланс','привязанности','перестройка','надежда','воображение','радость','переосмысление','целостность','свобода'];
function r229(n){while(n>22)n=String(n).split('').reduce((a,b)=>a+Number(b),0);return n||22;}
function mv9(c){let p=c.p,a=r229(p.d),b=p.mo,d=r229(String(p.y).split('').reduce((s,v)=>s+Number(v),0)),e=r229(a+b+d),f=r229(a+b+d+e);return [a,b,d,e,f];}
function matrix9(c){const A=window.ASTRO,v=mv9(c);return `<section class="astro-hero"><h3>${esc(c.name)} · матрица 22 арканов</h3><svg viewBox="0 0 280 230" class="natal-wheel"><g fill="none" stroke="#8fa68e"><path d="M140 20L250 115L140 210L30 115Z M140 20V210 M30 115H250"/><circle cx="140" cy="115" r="62" stroke-dasharray="3 4"/></g>${[[30,115],[140,20],[250,115],[140,210],[140,115]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="18" fill="${i===4?'#e4b9d0':'#f6f5e9'}" stroke="#8c9f89"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="15" fill="#526c59">${v[i]}</text>`).join('')}</svg>${txt9('Слева — день рождения, сверху — месяц, справа — год, снизу — их сумма, в центре — сумма всех четырёх точек. Каждое число от 1 до 22 — один из старших арканов.')}${['характер','внутренний ресурс','социальные задачи','личный путь','центр матрицы'].map((t,i)=>{const x=A.arcanaCard(i,v[i]);return card9(t+' · '+v[i]+' '+arc9[v[i]],`<p><i>${esc(x[0])}</i></p>`+txt9(x[1]));}).join('')}</section>`;}
astroShow=function(mode){const A=window.ASTRO;let a=chartData9(0),b=chartData9(1),out=document.getElementById('astroOut');if(!out)return;document.querySelectorAll('.astro-tabs button').forEach(x=>x.classList.toggle('on',x.getAttribute('onclick')?.includes("'"+mode+"'")));let cs=[a,b],valid=cs.filter(c=>!c.error),both=valid.length===2;const sg=p=>Math.floor(p/30),h4=t=>`<h4>${esc(t)}</h4>`;
if(mode==='chart'){out.innerHTML=cs.map(natal9).join('');return;}
if(mode==='matrix'){let pair='';if(both){const n=r229(mv9(a)[4]+mv9(b)[4]);pair=card9('Аркан вашей пары · '+n+' '+arc9[n],`<p><i>${esc('сумма центров двух матриц: общая энергия, которая появляется, когда вы вместе.')}</i></p>`+txt9(A.arcanaPair(n)));}out.innerHTML=cs.map(c=>c.error?card9(c.name,txt9(c.error)):matrix9(c)).join('')+pair;return;}
if(mode==='numbers'){let pair='';if(both){const n=reduceNum(a.n+b.n);pair=card9('Число вашей пары · '+n,txt9(A.PAIR_NUM[n]||''));}out.innerHTML=cs.map(c=>{if(c.error)return card9(c.name,txt9(c.error));const N=A.NUM[c.n];if(!N)return card9(c.name+' · число пути '+c.n,txt9(LIFE[c.n]||''));return card9(c.name+' · число пути '+c.n,txt9(N.core)+h4('в отношениях')+txt9(N.love)+h4('дар')+txt9(N.gift)+h4('урок')+txt9(N.lesson));}).join('')+pair;return;}
if(mode==='zodiac'){let pair='';if(both){const x=sg(a.pos[0]),y=sg(b.pos[0]);pair=card9(signs9[x]+' + '+signs9[y]+' · стихии пары',txt9(A.elementText(x,y)));}out.innerHTML=cs.map(c=>{if(c.error)return card9(c.name,txt9(c.error));const Z=A.SIGN[sg(c.pos[0])];return card9(c.name+' · '+signs9[sg(c.pos[0])]+' · стихия '+A.ELEMENT[sg(c.pos[0])%4],txt9(Z.p)+h4('в любви')+txt9(Z.love)+h4('что ему нужно')+txt9(Z.need)+h4('тень')+txt9(Z.shadow)+h4('как его любить')+txt9(Z.how));}).join('')+pair;return;}
if(!both){out.innerHTML=txt9('Для совместимости нужны обе даты рождения.');return;}
let aa=aspectList9(a,b),pers=aa.filter(x=>x.i<=4&&x.j<=4),soft=pers.filter(x=>A.aspectKind(x.asp[1])!=='hard').length,hard=pers.length-soft;
let tone=!pers.length?'Между личными планетами мало точных аспектов: вы не слишком влияете друг на друга «автоматически», и отношения во многом зависят от вашего выбора.':soft>=hard*2?'В вашей паре преобладают гармоничные связи: вам естественно и легко вместе, многое получается без усилий. Берегите эту лёгкость и не принимайте её как должное.':hard>soft?'В вашей паре много напряжённых аспектов. Это не про «не подходите», а про сильное притяжение и рост: такие пары самые живые, если учатся договариваться.':'В вашей паре поровну лёгкого и искрящего: есть и взаимопонимание, и то, что не даёт заскучать. Хороший баланс для долгих отношений.';
let shown=new Set();
out.innerHTML=`<div class="astro-hero"><h3>синастрия · ${esc(a.name)} + ${esc(b.name)}</h3>${txt9('Наложение двух натальных карт: как планеты одного человека встречаются с планетами другого. '+(!a.known||!b.known?'Без точного времени рождения аспекты Луны приблизительны.':''))}${txt9(tone)}</div>${card9(signs9[sg(a.pos[0])]+' + '+signs9[sg(b.pos[0])]+' · стихии пары',txt9(A.elementText(sg(a.pos[0]),sg(b.pos[0]))))}${[['Характеры',[0]],['Эмоции и безопасность',[1]],['Общение',[2]],['Нежность и влечение',[3]],['Страсть и совместные дела',[4]],['Надолго ли · рост и опора',[5,6]],['Глубинные темы',[7,8,9]]].map(([t,keys])=>{let as=aa.filter(x=>(keys.includes(x.i)||keys.includes(x.j))&&!shown.has(x.i+'-'+x.j)).slice(0,4);as.forEach(x=>shown.add(x.i+'-'+x.j));if(!as.length)return keys[0]>6?'':card9(t,txt9('Точных аспектов в этой теме нет. Она складывается у вас свободно, без подсказок звёзд.'));return card9(t,as.map(x=>h4(`${planet9[x.i]} (${a.name}) — ${planet9[x.j]} (${b.name}) · ${x.asp[1]}`.toLowerCase())+txt9(A.pairText(x.i,x.j,x.asp[1]))).join(''));}).join('')}${(()=>{const n=r229(mv9(a)[4]+mv9(b)[4]);return card9('Аркан вашей пары · '+n+' '+arc9[n],txt9(A.arcanaPair(n)));})()}${card9('Число вашей пары · '+reduceNum(a.n+b.n),txt9(A.PAIR_NUM[reduceNum(a.n+b.n)]||LIFE[reduceNum(a.n+b.n)]||''))}`;};

cityListHTML=function(id='city-list'){return `<datalist id="${id}">${cities9.map(c=>`<option value="${esc(c[0])}"></option>`).join('')}</datalist>`;};
const oldRenderV8 = render;
  render = function(){
    oldRenderV8();
    document.querySelectorAll('.diary-entry,.wcard').forEach(el=>{if(!el.querySelector('.retro-controls'))el.insertAdjacentHTML('afterbegin','<span class="retro-controls" aria-hidden="true"><span>−</span><span>□</span><span>×</span></span>');});
    document.querySelectorAll('form[data-form="profile"]').forEach(form=>{
      const hidden = form.querySelector('input[name="birthday"]');
      const ui = form.querySelector('input[name="birthday_ui"]');
      if(hidden && ui && !hidden.value && ui.value) hidden.value = inputToRu(ui.value);
      const applyFilter = () => {
        const gender = form.querySelector('[name="gender"]')?.value || '';
        const options = [...form.querySelectorAll('[data-avatar-option]')];
        options.forEach(opt=>opt.classList.toggle('hidden-by-gender', !!gender && opt.dataset.gender!==gender));
        const checked = form.querySelector('input[name="avatar"]:checked');
        if(checked && gender && META[checked.value] && META[checked.value].gender!==gender){
          const first = options.find(opt=>!opt.classList.contains('hidden-by-gender'))?.querySelector('input[name="avatar"]');
          if(first) first.checked = true;
        }
        options.forEach(opt=>opt.classList.toggle('active', !!opt.querySelector('input:checked'))); const picked=form.querySelector('input[name=avatar]:checked')?.value; const badge=form.closest('.profile-panel')?.querySelector('.profile-avatar-mini');if(badge)badge.innerHTML=avatarImg({name:form.querySelector('[name=name]')?.value,profile:{avatar:picked}});
      };
      applyFilter();
      form.querySelectorAll('input[name="avatar"]').forEach(inp=>inp.addEventListener('change', applyFilter));
      form.querySelector('[name="gender"]')?.addEventListener('change', applyFilter);
      ui?.addEventListener('change', ()=>{ hidden.value = inputToRu(ui.value); });
    });
  };

  document.addEventListener('change', function(e){
    const avatar = e.target.closest('input[name="avatar"]');
    if(avatar){
      const wrap = avatar.closest('[data-avatar-picker]');
      wrap?.querySelectorAll('[data-avatar-option]').forEach(opt=>opt.classList.toggle('active', !!opt.querySelector('input:checked')));
    }
    if(e.target.matches('input[name="birthday_ui"]')){
      const form = e.target.closest('form');
      const hidden = form?.querySelector('input[name="birthday"]');
      if(hidden) hidden.value = inputToRu(e.target.value);
    }
  }, true);


})();
