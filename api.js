// The bridge to the database. With ?demo (or inside a preview frame) everything stays in this browser.
const URL_ = 'https://bpkulgcrjylrrovlnnuj.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_1t4w_vqxaGWOWP3B5tSQUw_N4MB52Ec';
export const DEMO = /[?&]demo/.test(location.search) || /claude/.test(location.hostname);

async function rpc(fn, body = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(URL_ + fn, { method: 'POST', signal: stop.signal, body: JSON.stringify(body),
      headers: { apikey: KEY, 'Content-Type': 'application/json' } });
    const text = await r.text(), data = text ? JSON.parse(text) : null;
    if (!r.ok) throw new Error(data?.message || 'net');
    if (data?.error) throw new Error(data.error);
    return data;
  } catch (e) { throw e.name === 'AbortError' || e instanceof TypeError ? new Error('net') : e; }
  finally { clearTimeout(timer); }
}

const PRE = DEMO ? 'xgdemo-' : 'xg-';
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch {} },
};

// ---- demo: the same answers, made up in this browser
const NY = Date.parse('2027-01-01T00:00:00+03:00');
const demo = (() => {
  const kinds = ['tea', 'slipper', 'ball', 'duck', 'cup', 'onion', 'bear', 'coal', 'star'];
  let list = kinds.map((kind, i) => ({ id: i + 1, kind, paper: i % 6, ribbon: (i * 2) % 5, at: new Date(Date.now() - (9 - i) * 47e5).toISOString(),
    sender: ['سارة', '', 'علي', 'نور', 'كرار', 'زينب', '', 'حسين', 'مريم'][i], message: 'هاي رسالة تجريبية حتى تشوف شكل البطاقة.', opened: null, reaction: null,
    locked: i === 8 && Date.now() < NY ? new Date(NY).toISOString() : null }));
  let me = { name: 'مصطفى', open: true };
  return {
    xg_state: () => ({ ...me, count: list.length, boxes: list.map(g => [g.id, g.paper, g.ribbon]) }),
    xg_send: b => { const id = list.length + 1; list.push({ ...b, id, at: new Date().toISOString(), opened: null, reaction: null, locked: b.later ? new Date(NY).toISOString() : null });
      return { id, receipt: 'demo' + id, number: list.length }; },
    xg_receipts: b => b.receipts.map(r => { const g = list.find(x => 'demo' + x.id === r); return g && { receipt: r, opened: g.opened, reaction: g.reaction, locked: !!g.locked }; }).filter(Boolean),
    xg_start: b => { me.name = b.name; return { token: 'demo' }; }, xg_login: () => ({ token: 'demo' }), xg_logout: () => null,
    xg_inbox: () => ({ ...me, gifts: [...list].reverse().map(g => g.opened ? g : { ...g, kind: null, message: null }) }),
    xg_open: b => { const g = list.find(x => x.id === b.gift); g.opened ||= new Date().toISOString(); return g; },
    xg_react: b => { list.find(x => x.id === b.gift).reaction = b.reaction; }, xg_remove: b => { list = list.filter(x => x.id !== b.gift); },
    xg_settings: b => { me = { name: b.name, open: b.is_open }; },
  };
})();
const call = (fn, b) => DEMO ? new Promise(r => setTimeout(() => r(structuredClone(demo[fn](b) ?? null)), 250)) : rpc(fn, b);

export const api = {
  state: () => call('xg_state'),
  send: g => call('xg_send', g),
  receipts: receipts => call('xg_receipts', { receipts }),
  start: (code, password, name) => call('xg_start', { code, password, name }),
  login: password => call('xg_login', { password }),
  logout: token => call('xg_logout', { token }),
  inbox: token => call('xg_inbox', { token }),
  open: (token, gift) => call('xg_open', { token, gift }),
  react: (token, gift, reaction) => call('xg_react', { token, gift, reaction }),
  remove: (token, gift) => call('xg_remove', { token, gift }),
  settings: (token, name, is_open) => call('xg_settings', { token, name, is_open }),
};
