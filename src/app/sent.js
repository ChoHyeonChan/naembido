// 이 기기에서 보낸 추천서. 누구에게, 며칠에 보냈는지만 적는다. 이름과 글은 적지 않는다.
const KEY = 'naembi-sent';

export function list() {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(rows) ? rows.filter((r) => typeof r?.to === 'string' && /^[a-z]+$/.test(r.to) && typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day)) : [];
  } catch {
    return [];
  }
}
export function add(to, day) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...list().filter((r) => r.to !== to || r.day !== day), { to, day }].slice(-40)));
  } catch {
    // 저장을 막아 둔 브라우저에서는 안 적는다.
  }
}
export function clear() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 적은 적이 없으니 지울 것도 없다.
  }
}
