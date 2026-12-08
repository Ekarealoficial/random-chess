const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value, fallback) => typeof value === 'string' && value.length ? value : fallback
export function safeProfile(value = {}) {
  const p = record(value) ? value : {}
  const rating = Object.fromEntries(['Bullet','Blitz','Rapid','Classical'].map(c=>[c,Number.isFinite(p.rating?.[c])?p.rating[c]:800]))
  const look = Object.fromEntries(Object.entries(record(p.look)?p.look:{}).filter(([,v])=>typeof v==='string'))
  for(const type of ['p','r','n','b','q','k'])look[type] ||= 'Clásicas'
  return {...p,name:text(p.name,'Invitado'),avatar:text(p.avatar,'knight'),board:text(p.board,'Clásico verde'),rating,look}
}
function game(v){
  if(!record(v)||typeof v.id!=='string')return false
  if(v.format==='random-chess')return v.schema===1&&Array.isArray(v.players)&&Array.isArray(v.pieces)&&Array.isArray(v.tiles)
  return record(v.w)&&record(v.b)&&typeof v.w.name==='string'&&typeof v.b.name==='string'&&typeof v.pgn==='string'
}
export function restoreValue(key,value,fallback){
  if(value==null)return fallback
  if(key==='profile')return safeProfile(value)
  if(['history','local-history'].includes(key))return Array.isArray(value)?value.filter(game):fallback
  if(['last-online','local','review'].includes(key))return game(value)?value:fallback
  if(['sound','premove'].includes(key))return typeof value==='boolean'?value:fallback
  if(key==='pending-profile')return record(value)?value:fallback
  if(key==='theme')return ['dark','light'].includes(value)?value:fallback
  if(key==='token')return typeof value==='string'&&/^[0-9a-f]{64}$/.test(value)?value:fallback
  return value
}
