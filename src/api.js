import {io} from 'socket.io-client'
import {categories,defaultLook} from '../shared/chess.js'
export const api=(import.meta.env.VITE_API_URL||(location.hostname==='localhost'||location.hostname==='127.0.0.1'?'http://localhost:3001':'https://random-chess-arena.onrender.com')).replace(/\/$/,'')
export function read(key,def){try{return JSON.parse(localStorage.getItem('rc:'+key))??def}catch{return def}}
export const write=(key,v)=>localStorage.setItem('rc:'+key,JSON.stringify(v))
export const initialProfile=()=>read('profile',{name:'Invitado',avatar:'knight',look:defaultLook(),board:'Clásico verde',rating:Object.fromEntries(categories.map(c=>[c,800]))})
export async function request(path,method='GET',body){
  const r=await fetch(api+'/api/'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(read('token',''))},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(65000)})
  if(!r.ok){const e=Error((await r.json().catch(()=>({}))).error||'No se pudo conectar al servidor');e.status=r.status;throw e}return r.json()
}
let starting
export function session(){if(starting)return starting;starting=(async()=>{
  const get=async()=>{if(read('token','')){return request('me')}const v=await request('session','POST');write('token',v.token);return v.profile}
  const profile=navigator.locks?await navigator.locks.request('rc-session',get):await get()
  return {profile,socket:io(api,{auth:{token:read('token','')},autoConnect:false})}
})().finally(()=>starting=null);return starting}
export const art=id=>'./art/random-chess-'+id+'.webp'
export const clockText=ms=>{const s=Math.ceil(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
export function exportPGN(game,result='*'){game.setHeader('Result',result||'*');const url=URL.createObjectURL(new Blob([game.pgn()],{type:'application/x-chess-pgn'}));const a=document.createElement('a');a.href=url;a.download='random-chess.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
export function beep(type){if(!read('sound',true))return;try{const ac=beep.ctx??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value={move:280,capture:170,check:560,end:400}[type];g.gain.setValueAtTime(.05,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.16);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.18)}catch{}}
