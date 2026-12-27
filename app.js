import { api, store, DEMO } from './api.js';
import { GIFTS, CATS } from './gifts.js';
import { THUMBS } from './thumbs.js';
import { sound, sfx } from './music.js';
import { stage, PAPERS, RIBBONS, paperImage } from './scene.js';

const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const REACT = ['ضحّكتني', 'كفو عليك', 'دفّيتني', 'راح أردها إلك'], GOT = ['ضحك من گلبه', 'گالك كفو', 'دفّت گلبه', 'راح يردها إلك'];
const ERR = { net: 'النت ضعيف. دگ مرة ثانية.', slow: 'محاولات هواي. انتظر شوية وجرّب.', closed: 'الكرة مسدودة هسه، ما تستقبل هدايا.', wrong: 'كلمة السر مو صحيحة.', short: 'خلّي كلمة السر ٦ حروف أو أكثر.', code: 'هذا الرابط مستخدم أو خلصت مدته. سجّل بكلمة السر.', locked: 'هاي تنفتح ليلة راس السنة.' };
const say = e => ERR[e.message] || 'صار خلل. جرّب مرة ثانية.';
const NY = Date.parse('2027-01-01T00:00:00+03:00');
let state = { name: '', open: true, count: 0, boxes: [] }, screen = 'home', paper = 0, ribbon = 0, step = 'paper', closed = false, busy = false, token = store.get('token', null), inbox = [], filter = 0, current = null;
let sent = store.get('sent', []);

// ---------- words
const plural = n => n === 1 ? 'هدية وحدة' : n === 2 ? 'هديتين' : n <= 10 ? `${n} هدايا` : `${n} هدية`;
function ago(t) { const m = Math.max(0, (Date.now() - new Date(t)) / 6e4); if (m < 2) return 'هسه'; if (m < 60) return `قبل ${m | 0} دقيقة`; const h = m / 60 | 0; if (h < 24) return h === 1 ? 'قبل ساعة' : h === 2 ? 'قبل ساعتين' : `قبل ${h} ${h <= 10 ? 'ساعات' : 'ساعة'}`; const d = h / 24 | 0; return d === 1 ? 'البارحة' : d === 2 ? 'قبل يومين' : `قبل ${d} ${d <= 10 ? 'أيام' : 'يوم'}`; }
let toastT, bubT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); };
stage.hooks.say = t => { $('bubble').textContent = t; $('bubble').classList.add('on'); clearTimeout(bubT); bubT = setTimeout(() => $('bubble').classList.remove('on'), 1700); };
stage.hooks.crack = v => { if (v) drawCrack(); $('crack').classList.toggle('on', v); };
function drawCrack() { const cx = 200, cy = 330, rays = [], n = 15; for (let i = 0; i < n; i++) { let a = i / n * 6.283 + Math.random() * .25, r = 8, p = [[cx, cy]]; while (r < 90 + Math.random() * 330) { a += (Math.random() - .5) * .22; r += 26 + Math.random() * 38; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } rays.push(p); }
  let h = ''; rays.forEach((p, i) => { h += `<polyline fill="none" points="${p.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}"/>`; const b = rays[(i + 1) % n]; [1, 2, 4].forEach(k => { if (p[k] && b[k] && Math.random() > .22) h += `<path fill="none" d="M${p[k].map(v => v.toFixed(1))}L${b[k].map(v => v.toFixed(1))}"/>`; }); if (i % 4 === 0 && p[2] && b[1]) h += `<path class="f" d="M${p[1]}L${p[2]}L${b[1]}Z"/>`; }); $('crack').innerHTML = h; }

// ---------- Mustafa
let spk = 0; function speak(t, sec = 1) { const b = $('speech'), id = ++spk; if (!t) return b.classList.remove('on'); b.replaceChildren(...t.split(' ').map((w, i, a) => { const s = el('span', '', w + ' '); s.style.animationDelay = i / a.length * sec * .8 + 's'; return s; })); b.classList.add('on'); b.classList.toggle('small', screen === 'pick' || screen === 'wrap'); const i = ['أول شي', 'غلّفها', 'ذبّها'].findIndex(q => t.includes(q)); if (i >= 0) [...$('dots').children].forEach((d, k) => d.className = k <= i ? 'on' : ''); return id; }
stage.hooks.speak = speak; stage.hooks.follow = ([x, y]) => { const b = $('speech'); if (!b.classList.contains('on')) return; const w = b.offsetWidth / 2, h = b.offsetHeight, q = Math.min(innerWidth - w - 10, Math.max(w + 10, x)); b.style.left = q + 'px'; b.style.top = Math.max(screen === 'guide' ? 12 : 66, y - h - 20) + 'px'; b.style.setProperty('--tail', Math.min(w * 2 - 34, Math.max(20, x - q + w - 10)) + 'px'); };
async function meet() { show('guide'); [...$('dots').children].forEach(d => d.className = ''); $('skip').hidden = false; const ok = await stage.guide.intro(true); if (ok && screen === 'guide') show('home'); }
$('skip').onclick = () => { sfx('tick'); stage.guide.stop(); stage.guide.leave(); show('home'); };
const tips = {}; const tip = (k, t, p) => { if (tips[k] || store.get('tip-' + k)) return; tips[k] = 1; store.set('tip-' + k, 1); setTimeout(() => { if (screen === k) stage.guide.peek(t, p); }, 900); };

// ---------- moving between screens
const STAGE = { guide: 'guide', home: 'home', done: 'home', gate: 'home', inbox: 'home', pick: 'pick', wrap: 'wrap', opened: 'open' };
function show(name, keepStage) {
  screen = name; document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== name); const slot = $(name).querySelector('.slot');
  keepStage ? stage.slot(slot) : stage.show(STAGE[name], slot);
  const mine = ['gate', 'inbox', 'opened'].includes(name); $('back').hidden = !['pick', 'wrap', 'opened', 'gate'].includes(name); $('sentBtn').hidden = mine || name === 'wrap'; $('gearBtn').hidden = name !== 'inbox'; $('bubble').classList.remove('on'); document.body.classList.remove('typing');
  $('sentBtn').hidden ||= name === 'guide';
  const G = stage.guide; if (!['guide', 'home', 'done', 'inbox', 'gate'].includes(name)) G.leave(); speak('');
}
$('back').onclick = () => { if (busy) return; sfx('tick'); if (screen === 'wrap' && step === 'card' && !closed) return setStep('paper'); if (screen === 'wrap' && closed) return; if (screen === 'gate') { history.replaceState(null, '', location.pathname + location.search); return show('home'); } show({ pick: 'home', wrap: 'pick', opened: 'inbox' }[screen]); if (screen === 'inbox') renderInbox(); };
$('mute').onclick = () => { const on = sound.toggle(); $('mute').querySelector('use').setAttribute('href', on ? '#i-on' : '#i-off'); $('mute').setAttribute('aria-pressed', !on); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close(); }));
const press = (box, i) => [...box.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));

// ---------- the globe
function paint() { const n = state.count; $('ownerLine').hidden = !state.name; $('ownerLine').textContent = 'كرة هدايا ' + state.name; $('count').textContent = !state.open ? ERR.closed : n ? `بيها ${plural(n)} لحد هسه` : 'بعدها فارغة. صير أول واحد.'; $('goPick').disabled = !state.open; stage.label(state.name); }
async function load(first) { try { const s = await api.state(); s.name ||= 'مصطفى'; const old = new Set(state.boxes.map(b => b[0])); const fresh = s.boxes.filter(b => !old.has(b[0])); const name = state.name; state = s; if (first) stage.setBoxes(s.boxes); else fresh.slice(-6).forEach((b, i) => setTimeout(() => stage.add(b), i * 500)); if (first || name !== s.name || fresh.length) paint(); $('count').textContent && paintCount(); } catch { if (first) { $('count').textContent = 'النت ضعيف. دنحاول نوصل للكرة…'; setTimeout(() => load(true), 4000); } } }
function paintCount() { paint(); }
setInterval(() => { if (!document.hidden && !busy && ['home', 'done'].includes(screen)) load(); }, 25000);
$('goPick').onclick = () => { sfx('whoosh'); show('pick'); showGift(stage.idx()); tip('pick', 'اسحب وشوف، ودگ عليها تتحرك!'); };
let motion = false;
$('shake').onclick = async () => { stage.shake(1.5); try { if (!motion && window.DeviceMotionEvent?.requestPermission) { if (await DeviceMotionEvent.requestPermission() === 'granted') listen(); } } catch {} };
function listen() { if (motion) return; motion = true; let last = 0; addEventListener('devicemotion', e => { const a = e.acceleration; if (!a || a.x == null || STAGE[screen] !== 'home') return; const f = Math.hypot(a.x, a.y, a.z); if (f > 13 && Date.now() - last > 350) { last = Date.now(); stage.shake(Math.min(1.6, f / 14)); navigator.vibrate?.(25); } }); }
if (window.DeviceMotionEvent && !DeviceMotionEvent.requestPermission) listen();

// ---------- choosing
GIFTS.forEach((g, i) => { const b = el('button'); b.style.backgroundImage = `url(${THUMBS[g.id]})`; b.setAttribute('aria-label', g.name); b.onclick = () => stage.go(i); $('strip').append(b); });
CATS.forEach((c, i) => { const b = el('button', '', c); b.onclick = () => stage.go(GIFTS.findIndex(g => g.cat === i)); $('cats').append(b); });
function showGift(i) { const g = GIFTS[i]; $('gName').textContent = g.name; $('gSay').textContent = g.say; $('hint').textContent = g.hint; press($('cats'), g.cat); press($('strip'), i); { const s = $('strip'), b = s.children[i]; s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } $('prev').disabled = !i; $('next').disabled = i === GIFTS.length - 1; for (const e of [$('gName'), $('gSay')]) { e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; } }
stage.hooks.index = showGift; $('prev').onclick = () => stage.go(stage.idx() - 1); $('next').onclick = () => stage.go(stage.idx() + 1); $('hint').onclick = () => stage.tapGift();
addEventListener('keydown', e => { if (screen !== 'pick' || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') stage.go(stage.idx() + 1); if (e.key === 'ArrowRight') stage.go(stage.idx() - 1); });

// ---------- wrapping and the card
PAPERS.forEach(([name], i) => { const b = el('button'); b.setAttribute('aria-label', name); b.onclick = () => { paper = i; press($('papers'), i); stage.dress(paper, ribbon); }; $('papers').append(b); });
RIBBONS.forEach(([name, c], i) => { const b = el('button'); b.style.backgroundColor = c; b.setAttribute('aria-label', 'شريط ' + name); b.onclick = () => { ribbon = i; press($('ribbons'), i); stage.dress(paper, ribbon); }; $('ribbons').append(b); });
function setStep(s) { step = s; $('stepPaper').hidden = s !== 'paper'; $('stepCard').hidden = s !== 'card'; $('wTitle').textContent = s === 'paper' ? 'غلّفها على ذوقك' : 'شتريد تگلّي؟'; }
$('goWrap').onclick = () => { closed = false; $('sendErr').textContent = ''; [...$('papers').children].forEach((b, i) => b.style.backgroundImage ||= `url(${paperImage(i)})`); press($('papers'), paper); press($('ribbons'), ribbon); show('wrap', true); setStep('paper'); stage.toWrap(paper, ribbon); };
$('goCard').onclick = () => { sfx('tick'); $('laterRow').hidden = Date.now() > NY; setStep('card'); };
$('anon').onchange = e => { $('who').disabled = e.target.checked; $('who').placeholder = e.target.checked ? 'واحد من الربع' : 'اسمك'; if (e.target.checked) { $('who').dataset.v = $('who').value; $('who').value = ''; } else $('who').value = $('who').dataset.v || ''; };
$('who').value = store.get('who', '');
for (const f of [$('msg'), $('who')]) { f.onfocus = () => !matchMedia('(min-width:900px) and (min-height:600px)').matches && document.body.classList.add('typing'); f.onblur = () => setTimeout(() => { if (!/^(msg|who)$/.test(document.activeElement?.id)) document.body.classList.remove('typing'); }, 120); }
$('stepCard').onsubmit = async e => { e.preventDefault(); if (busy) return; const anon = $('anon').checked, who = $('who').value.trim(); if (!anon && !who) { $('sendErr').textContent = 'اكتب اسمك، أو خلّيك مجهول.'; $('who').focus(); return; }
  document.activeElement?.blur(); document.body.classList.remove('typing'); busy = true; $('sendErr').textContent = ''; $('send').disabled = true; $('send').textContent = 'دنغلّفها…'; const kind = GIFTS[stage.idx()].id;
  const go = api.send({ kind, paper, ribbon, sender: anon ? '' : who, message: $('msg').value, later: $('later').checked && Date.now() < NY }); go.catch(() => {});
  try { if (!closed) { await stage.close(); closed = true; } const r = await go; if (!anon) store.set('who', who); sent.unshift({ receipt: r.receipt, kind, at: Date.now() }); sent = sent.slice(0, 60); store.set('sent', sent); state.count = r.number; state.boxes.push([r.id, paper, ribbon]); $('doneLine').textContent = r.number === 1 ? 'هديتك أول وحدة توصل.' : `هديتك رقم ${r.number}. محد يعرف شنو بيها.`;
    $('wrap').querySelector('.foot').style.visibility = $('wrap').querySelector('.head').style.visibility = 'hidden'; stage.slot($('home').querySelector('.slot')); show('done', true); $('done').classList.add('wait'); $('done').querySelector('.head').style.visibility = $('done').querySelector('.foot').style.visibility = 'hidden';
    await stage.drop([r.id, paper, ribbon]); for (const s of ['wrap', 'done']) for (const p of ['.head', '.foot']) { const x = $(s).querySelector(p); x.style.visibility = ''; } $('done').hidden = true; $('done').offsetWidth; $('done').hidden = false; $('msg').value = ''; $('later').checked = false; closed = false; countSent(); paint();
  } catch (x) { $('sendErr').textContent = say(x); } busy = false; $('send').disabled = false; $('send').textContent = 'ذبّها بالكرة'; };
$('again').onclick = () => { show('pick'); showGift(stage.idx()); };

// ---------- their list: what became of the gifts sent from this phone
const countSent = () => { $('sentN').hidden = !sent.length; $('sentN').textContent = sent.length; };
const pic = (kind, p, r) => { const s = el('span', 'pic' + (kind ? '' : ' box')); if (kind) s.style.backgroundImage = `url(${THUMBS[kind]})`; else { s.style.backgroundImage = `url(${paperImage(p)})`; s.style.setProperty('--r', RIBBONS[r][1]); } return s; };
async function openSent() { const ul = $('sentList'); ul.replaceChildren(); $('sent').showModal(); if (!sent.length) { ul.append(el('li', 'empty', 'بعدك ما ذبّيت شي. أول هدية تذبّها تطلع هنا، وتشوف إذا انفتحت.')); return; }
  const rows = sent.map(s => { const li = el('li'), d = el('div'), g = GIFTS.find(x => x.id === s.kind); s.el = el('small', '', 'دنشوف وين وصلت…'); d.append(el('b', '', g.name), s.el); li.append(pic(s.kind), d); return li; }); ul.append(...rows);
  try { const r = new Map((await api.receipts(sent.map(s => s.receipt))).map(x => [x.receipt, x])); sent.forEach(s => { const x = r.get(s.receipt); s.el.className = x?.opened ? 'new' : ''; s.el.textContent = !x ? 'ما موجودة بالكرة بعد.' : x.reaction != null ? 'انفتحت، و' + GOT[x.reaction] + '.' : x.opened ? 'انفتحت ' + ago(x.opened) + '.' : x.locked ? 'تنتظر ليلة راس السنة.' : 'جوه الكرة، بعدها ما انفتحت.'; }); } catch (e) { sent.forEach(s => s.el.textContent = say(e)); } }
$('sentBtn').onclick = $('mySent').onclick = () => { sfx('tick'); openSent(); };

// ---------- my list
let code = null;
function route() { const h = decodeURIComponent(location.hash.slice(1)); code = h.startsWith('start=') ? h.slice(6) : null; if (code || h === 'mine') { $('frost')?.classList.add('off'); setTimeout(() => $('frost')?.remove(), 900); if (!code && token) return enterInbox(); gate(); } }
function gate(err) { show('gate'); $('nameRow').hidden = !code; $('gateTitle').textContent = code ? 'هاي كرتك' : 'هداياي'; $('gateSay').textContent = code ? 'اكتب اسمك واختار كلمة سر، وبس.' : 'هاي القائمة إلك وحدك.'; $('gateGo').textContent = code ? 'افتح كرتي' : 'دخول'; $('oPass').autocomplete = code ? 'new-password' : 'current-password'; $('gateErr').textContent = err || ''; }
$('peek').onclick = () => { const p = $('oPass'); p.type = p.type === 'password' ? 'text' : 'password'; };
$('gateForm').onsubmit = async e => { e.preventDefault(); if (busy) return; sound.unlock(); busy = true; $('gateGo').disabled = true; $('gateErr').textContent = ''; try { const r = code ? await api.start(code, $('oPass').value, $('oName').value) : await api.login($('oPass').value); token = r.token; store.set('token', token); $('oPass').value = ''; code = null; history.replaceState(null, '', location.pathname + location.search + '#mine'); await enterInbox(); } catch (x) { if (x.message === 'code') { code = null; history.replaceState(null, '', '#mine'); gate(say(x)); } else $('gateErr').textContent = say(x); } busy = false; $('gateGo').disabled = false; };
function out(e) { if (e.message !== 'login') return toast(say(e)); token = null; store.set('token', null); gate(); }
async function enterInbox() { show('inbox'); await refresh(); }
async function refresh() { try { const r = await api.inbox(token); inbox = r.gifts; state.name = r.name; state.open = r.open; paint(); renderInbox(); } catch (e) { out(e); if (e.message === 'net') { $('gifts').replaceChildren(el('li', 'empty', say(e))); } } }
setInterval(() => { if (token && !document.hidden && screen === 'inbox' && !document.querySelector('dialog[open]')) refresh(); }, 30000);
function renderInbox() { const fresh = inbox.filter(g => !g.opened), old = inbox.filter(g => g.opened); $('inTitle').textContent = inbox.length ? `عندك ${plural(inbox.length)}` : 'هداياي'; const f = $('filter'); f.replaceChildren(...[`ما مفتوحة ${fresh.length}`, `مفتوحة ${old.length}`].map((t, i) => { const b = el('button', '', t); b.onclick = () => { filter = i; renderInbox(); }; return b; })); press(f, filter); const list = filter ? old : fresh, ul = $('gifts'), top = ul.scrollTop;
  ul.replaceChildren(...list.map(g => { const li = el('li'), b = el('button', 'go'), d = el('div'); d.append(el('b', '', g.sender || 'مجهول')); if (g.opened) { d.append(el('small', '', GIFTS.find(x => x.id === g.kind).name + (g.reaction != null ? '، گلتله: ' + REACT[g.reaction] : ''))); if (g.message) d.append(el('small', 'msg', g.message)); } else d.append(el('small', g.locked ? '' : 'new', g.locked ? 'مقفولة لليلة راس السنة' : 'وصلت ' + ago(g.at) + '، افتحها')); b.append(pic(g.kind, g.paper, g.ribbon), d); b.onclick = () => openGift(g); const x = el('button', 'bin'); x.setAttribute('aria-label', 'احذف الهدية'); x.innerHTML = '<svg viewBox="0 0 24 24"><use href="#i-bin"/></svg>'; x.onclick = () => ask('تحذف هاي الهدية؟', 'تروح من الكرة ومن قائمتك، وما ترجع.', 'احذفها', async () => { try { await api.remove(token, g.id); inbox = inbox.filter(y => y !== g); renderInbox(); const s = await api.state(); s.name ||= state.name; state = s; stage.setBoxes(s.boxes); paint(); } catch (e) { out(e); } }); li.append(b, x); return li; }));
  if (!list.length) ul.append(el('li', 'empty', filter ? 'بعدك ما فتحت شي.' : inbox.length ? 'فتحتهن كلهن.' : 'بعد ما وصلك شي. انسخ الرابط وحطه بالستوري.')); ul.scrollTop = top; }
function ask(t, p, yes, fn) { $('askT').textContent = t; $('askP').textContent = p; $('askYes').textContent = yes; $('askYes').onclick = () => { $('ask').close(); fn(); }; $('ask').showModal(); }
REACT.forEach((t, i) => { const b = el('button', '', t); b.onclick = async () => { press($('reacts'), i); sfx('chime'); const g = current; try { await api.react(token, g.id, i); g.reaction = i; toast('راح يشوفها بقائمته'); } catch (e) { out(e); } }; $('reacts').append(b); });
async function openGift(g) { sound.unlock(); if (g.locked && !g.opened) { stage.shake(.8); return toast(ERR.locked); } current = g; show('opened', true); $('oBody').hidden = true; $('untie').hidden = false; $('untie').textContent = 'فك الشريط'; $('oTitle').textContent = 'هدية من ' + (g.sender || 'مجهول'); await stage.present(g.paper, g.ribbon); }
async function untie() { const g = current; if (busy) return; if (g.kind && stage.state === 'gift') { const n = inbox.find(x => !x.opened && !x.locked); if (n) return openGift(n); show('inbox'); return renderInbox(); } if (stage.state !== 'closed') return; busy = true; $('untie').disabled = true; try { const r = await api.open(token, g.id); Object.assign(g, { kind: r.kind, message: r.message, opened: g.opened || new Date().toISOString(), reaction: r.reaction }); $('untie').hidden = true; await stage.unwrap(g.kind); $('oTitle').textContent = GIFTS.find(x => x.id === g.kind).name; $('oMsg').textContent = g.message || 'ما كتب شي. الهدية تحچي.'; $('oFrom').textContent = 'من ' + (g.sender || 'مجهول'); press($('reacts'), g.reaction ?? -1); $('oBody').hidden = false; $('untie').hidden = false; $('untie').textContent = inbox.some(x => !x.opened && !x.locked) ? 'افتح اللي بعدها' : 'رجوع للقائمة'; } catch (e) { out(e); } busy = false; $('untie').disabled = false; }
$('untie').onclick = untie; stage.hooks.boxTap = untie;
const link = () => location.origin + location.pathname;
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(link()); toast('انتسخ. حطه بملصق الرابط بالستوري.'); } catch { toast(link()); } };
$('gearBtn').onclick = () => { $('sName').value = state.name; $('sOpen').checked = state.open; $('gear').showModal(); };
$('saveSet').onclick = async () => { try { await api.settings(token, $('sName').value, $('sOpen').checked); $('gear').close(); await refresh(); toast('انحفظ'); } catch (e) { out(e); } };
$('logout').onclick = async () => { $('gear').close(); try { await api.logout(token); } catch {} token = null; store.set('token', null); gate(); };
$('mkStory').onclick = async () => { await document.fonts.ready; const c = stage.card(), x = c.getContext('2d'); x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#fff3e2'; x.shadowColor = 'rgba(40,0,8,.45)'; x.shadowBlur = 26; x.font = '700 142px "Aref Ruqaa"'; x.fillText('ذبّلي هدية', 540, 300); x.fillText('بالكرة', 540, 470); x.font = '700 50px "Baloo Bhaijaan 2"'; x.fillText('اختارها وغلّفها، والباقي مفاجأة إلي', 540, 1560); const u = c.toDataURL('image/jpeg', .92); $('storyImg').src = u; $('storySave').href = u; $('gear').close(); $('story').showModal(); };

// ---------- frost on the window: it melts by itself, wiping is quicker
function frost() { const c = $('ice'), x = c.getContext('2d'), k = Math.min(devicePixelRatio || 1, 1.5), w = c.width = innerWidth * k, h = c.height = innerHeight * k; const g = x.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, h * .75); g.addColorStop(0, 'rgba(226,241,246,.86)'); g.addColorStop(.6, 'rgba(238,247,250,.97)'); g.addColorStop(1, '#fbfeff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.lineCap = 'round'; const fern = (px, py, a, len, d) => { if (len < 5 * k || d > 4) return; let q = px, r = py; const n = 9; for (let i = 0; i < n; i++) { const nx = q + Math.cos(a) * len / n, ny = r + Math.sin(a) * len / n; x.strokeStyle = `rgba(${d % 2 ? '255,255,255' : '190,222,232'},${.42 - d * .06})`; x.lineWidth = Math.max(.6, (2 - d * .45) * k * (1 - i / n * .6)); x.beginPath(); x.moveTo(q, r); x.lineTo(nx, ny); x.stroke(); q = nx; r = ny; a += (Math.random() - .5) * .16; if (i) for (const s of [-1, 1]) fern(q, r, a + s * 1.02, len * .36 * (1 - i / n * .75), d + 1); } };
  const S = Math.min(w, h); [[0, 0, .75], [w, 0, 2.4], [0, h, -.75], [w, h, -2.4], [0, h * .5, .1], [w, h * .45, 3.0], [w * .5, 0, 1.6]].forEach(([a, b, t]) => fern(a, b, t, S * (.62 + Math.random() * .25), 0)); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .8})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, Math.random() * 1.8 * k, 0, 7); x.fill(); }
  let on = false, px, py, len = 0, done = false; const end = () => { const f = $('frost'); if (done || !f || f.classList.contains('off')) return; done = true; f.classList.add('off'); meet(); setTimeout(() => $('frost')?.remove(), 1100); }; const rub = e => { x.globalCompositeOperation = 'destination-out'; x.lineWidth = 78 * k; x.lineJoin = 'round'; for (const [q, al] of [[1, .35], [.72, .6], [.45, 1]]) { x.lineWidth = 84 * k * q; x.strokeStyle = `rgba(0,0,0,${al})`; x.beginPath(); x.moveTo(px, py); x.lineTo(e.clientX * k, e.clientY * k); x.stroke(); } len += Math.hypot(e.clientX * k - px, e.clientY * k - py) / k; px = e.clientX * k; py = e.clientY * k; };
  c.onpointerdown = e => { on = true; px = e.clientX * k; py = e.clientY * k; rub(e); }; c.onpointermove = e => { if (on) rub(e); if (len > innerWidth * 2.6) end(); }; c.onpointerup = c.onpointercancel = () => { on = false; if (late) end(); }; let late = false; setTimeout(() => { late = true; if (!on) end(); }, 1500); } // it melts by itself: Mustafa starts without being asked
for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => sound.unlock(), { capture: true, passive: true });
const vv = window.visualViewport, fit = () => document.documentElement.style.setProperty('--h', (vv?.height || innerHeight) + 'px'); vv?.addEventListener('resize', fit); addEventListener('resize', fit); fit(); addEventListener('scroll', () => scrollTo(0, 0));
document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA|IMG/.test(e.target.tagName)) e.preventDefault(); });

try { stage.init($('stage')); } catch (e) { console.error(e); toast('هذا المتصفح ما يدعم الرسم الثلاثي. افتح الرابط من كروم أو سفاري.'); }
frost(); countSent(); show('home'); stage.guide.leave(); load(true); document.fonts.load('700 40px "Aref Ruqaa"', 'هدايا').then(() => stage.label(state.name)).catch(() => {});
addEventListener('hashchange', route); route();
if (DEMO) window.stage = stage;
