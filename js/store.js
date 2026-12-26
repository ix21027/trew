// Локальне сховище. Усе живе в браузері; у кожного профілю — власний набір ключів.
const P = 'trew:';
const GLOBAL = /^(profiles|profile|sym|quotes)$/; // спільне для всіх профілів: їх перелік і кеші бірж
const USER = /^(lists|list|ind|styles|theme|magnet|view|tfs|lang|d:.+)$/; // те, що створила людина

let onFull = () => {};
export const setFullHandler = f => { onFull = f; };

const read = (k, def) => {
  try {
    const raw = localStorage.getItem(k);
    return raw === null ? def : JSON.parse(raw) ?? def;
  } catch { return def; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { onFull(); return false; }
};

let all = read(P + 'profiles', []);
if (!Array.isArray(all)) all = [];
all = all.filter(p => /^p[a-z0-9]+$/.test(p?.id) && typeof p.name === 'string');
const fresh = !all.length;
if (fresh) all = [{ id: 'p1', name: '' }];
let me = read(P + 'profile', all[0].id);
if (!all.some(p => p.id === me)) me = all[0].id;

const path = (key, pid = me) => P + (GLOBAL.test(key) ? key : `${pid}:${key}`);
export const load = (key, def) => read(path(key), def);
export const save = (key, value) => write(path(key), value);
/** f(ключ) — коли ключ цього профілю змінили в іншій половині екрана чи вкладці. */
export const onOther = f => addEventListener('storage', e => { const pre = `${P}${me}:`; if (e.key?.startsWith(pre)) f(e.key.slice(pre.length)); });
const uk = load('lang', 'en') === 'uk'; // словник сюди не підключити: він сам читає мову звідси
if (fresh) all[0].name = uk ? 'Основний' : 'Main';

// ---------------------------------------------------------------- профілі

export const profiles = () => all.map(p => ({ ...p, on: p.id === me }));
const keep = () => write(P + 'profiles', all);
const free = name => {
  let n = name, i = 2;
  while (all.some(p => p.name === n)) n = `${name} ${i++}`;
  return n;
};
const keysOf = pid => Object.keys(localStorage).filter(k => k.startsWith(`${P}${pid}:`));

/** data — готовий вміст профілю; null, якщо в пам’яті браузера забракло місця. */
export function addProfile(name, data = {}) {
  const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: free(name) };
  for (const [k, v] of Object.entries({ lang: load('lang', 'en'), ...data })) {
    if (write(path(k, p.id), v)) continue;
    keysOf(p.id).forEach(x => localStorage.removeItem(x)); // половину профілю не лишаємо
    return null;
  }
  all.push(p); keep();
  return p.id;
}
export function renameProfile(id, name) {
  const p = all.find(x => x.id === id);
  p.name = ''; p.name = free(name); keep();
}
export function removeProfile(id) {
  if (all.length < 2) return;
  all = all.filter(p => p.id !== id); keep();
  keysOf(id).forEach(k => localStorage.removeItem(k));
}
/** Після перемикання сторінку треба перезавантажити. */
export const useProfile = id => write(P + 'profile', id);

// ----------------------------------------------------------- експорт/імпорт

export function contents(pid = me) {
  const pre = `${P}${pid}:`, data = {};
  for (const k of keysOf(pid)) {
    const key = k.slice(pre.length);
    if (USER.test(key)) data[key] = read(k, null);
  }
  return data;
}
export const dump = everyone => ({
  app: 'trew', v: 1,
  profiles: all.filter(p => everyone || p.id === me).map(p => ({ name: p.name, data: contents(p.id) })),
});

/** Перевіряє файл і повертає чистий перелік профілів; кидає помилку, якщо файл чужий. */
export function parse(text) {
  const o = JSON.parse(text);
  if (o?.app !== 'trew' || !Array.isArray(o.profiles) || !o.profiles.length) throw new Error('format');
  return o.profiles.map(p => {
    if (typeof p?.data !== 'object' || !p.data) throw new Error('format');
    return { name: String(p.name || (uk ? 'Профіль' : 'Profile')).slice(0, 80), data: Object.fromEntries(Object.entries(p.data).filter(([k, v]) => USER.test(k) && v !== null)) };
  });
}
/** Долити дані у поточний профіль: списки й малюнки об’єднуються, решта береться з файлу. */
export function merge(data) {
  let ok = true;
  for (const [k, v] of Object.entries(data)) ok = save(k, join(k, load(k, null), v)) && ok;
  return ok;
}
function join(key, mine, theirs) {
  if (!Array.isArray(mine) || !Array.isArray(theirs)) return theirs;
  const out = mine.map(x => ({ ...x }));
  for (const t of theirs) {
    const m = out.find(x => x.id === t.id);
    if (!m) out.push(t);
    // «Мій список» на обох телефонах має той самий id — такі списки зливаються
    else if (key === 'lists') { m.name = t.name; m.items = [...new Set([...m.items, ...t.items])]; }
    else Object.assign(m, t);
  }
  return out;
}
