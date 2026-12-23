/* GAMERDZ1517 ENGINE v13 — INSTANT SCAN · FULL PAGINATION · OTA SELF-UPDATE · ANTI-STUTTER */
process.env.NODE_TLS_REJECT_UNAUTHORIZED='0';
const express=require('express'),cors=require('cors'),fetch=require('node-fetch'),https=require('https'),fs=require('fs'),fsp=fs.promises,path=require('path'),os=require('os'),crypto=require('crypto'),vm=require('vm');
const ENGINE_VERSION='13.0.0';
const AGENT=new https.Agent({rejectUnauthorized:false,keepAlive:true,maxSockets:16});
const DIR=path.join(os.homedir(),'GAMERDZ1517'),ACC_DIR=path.join(DIR,'accounts'),CACHE_DIR=path.join(DIR,'cache');
fs.mkdirSync(ACC_DIR,{recursive:true});fs.mkdirSync(CACHE_DIR,{recursive:true});
const UA='Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3',VLC='VLC/3.0.9 LibVLC/3.0.9';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>Date.now();
const md5=s=>crypto.createHash('md5').update(String(s)).digest('hex');
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const TOKEN_TTL=600000,URL_TTL=90000,HARD_CAP=2000;

function start(opts){
const STORAGE=opts.storage||'firebase',PORT=opts.port||3000;
const PUBLIC_URL=(opts.publicUrl||'https://xtream.gamerdz1517.com').replace(/\/+$/,'');
const FIREBASE=(opts.firebase||'https://gamerdz-serv-default-rtdb.europe-west1.firebasedatabase.app').replace(/\/+$/,'');
const OTA_MANIFEST=opts.otaManifest||process.env.OTA_MANIFEST||'https://raw.githubusercontent.com/djamekchaouadi/SERVER/main/engine.json';
const OTA_AUTO=(opts.otaAuto!==undefined?opts.otaAuto:(process.env.OTA_AUTO||'1')==='1');
const OTA_EVERY=parseInt(process.env.OTA_EVERY||'900000',10);
const app=express();app.use(cors({origin:'*'}));app.use(express.json({limit:'80mb'}));app.use(express.urlencoded({extended:true,limit:'80mb'}));app.disable('x-powered-by');
const tokenCache=new Map(),urlCache=new Map(),flight=new Map(),memAcc=new Map(),infoCache=new Map(),epCache=new Map(),STATE=new Map(),RESP=new Map(),M3U=new Map();
let activeStreams=0,buildsRunning=0;
const single=(k,fn)=>{if(flight.has(k))return flight.get(k);const p=Promise.resolve().then(fn).finally(()=>flight.delete(k));flight.set(k,p);return p;};
async function jfetch(url,o={}){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),o.timeout||20000);
try{return await fetch(url,{method:o.method||'GET',headers:o.headers||{},body:o.body,redirect:o.redirect||'follow',signal:ac.signal,agent:String(url).startsWith('https')?AGENT:undefined});}finally{clearTimeout(t);}}
function spoof(mac){let h=0;const s=String(mac||'').toLowerCase();for(let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0;}h=Math.abs(h);return `197.${(h%200)+10}.${((h>>8)%200)+10}.${((h>>16)%200)+10}`;}
function sH(server,mac,tk){const h={'User-Agent':UA,'X-User-Agent':'Model: MAG250; Link: WiFi',Referer:server+'/c/',Cookie:`mac=${mac}; stb_lang=en; timezone=Africa/Algiers;`,Accept:'application/json, text/javascript, */*; q=0.01','X-Requested-With':'XMLHttpRequest','X-Forwarded-For':spoof(mac),'X-Real-IP':spoof(mac),'Client-IP':spoof(mac)};if(tk)h.Authorization='Bearer '+tk;return h;}
async function getToken(server,mac,fresh){
const k=server+'|'+mac;
if(!fresh){const c=tokenCache.get(k);if(c&&now()-c.ts<TOKEN_TTL)return c.v;}
return single('tok:'+k,async()=>{
const c=tokenCache.get(k);if(!fresh&&c&&now()-c.ts<TOKEN_TTL)return c.v;
for(let a=0;a<3;a++){
try{const r=await jfetch(`${server}/portal.php?action=handshake&type=stb&token=&JsHttpRequest=1-xml`,{headers:sH(server,mac),timeout:12000});
const j=await r.json().catch(()=>null);const tk=j&&j.js&&j.js.token;
if(tk){tokenCache.set(k,{v:tk,ts:now()});jfetch(`${server}/server/load.php?type=stb&action=get_profile&hd=1&stb_type=MAG250&mac=${mac}&JsHttpRequest=1-xml`,{headers:sH(server,mac,tk),timeout:6000}).catch(()=>{});return tk;}}catch(e){}
await sleep(450*(a+1));}
return null;});}
async function stalker(server,mac,type,action,extra,tk){
let token=tk||await getToken(server,mac);if(!token)return null;
for(let a=0;a<2;a++){
const url=`${server}/server/load.php?type=${type}&action=${action}${extra||''}&mac=${encodeURIComponent(mac)}&JsHttpRequest=1-xml`;
const r=await jfetch(url,{headers:sH(server,mac,token),timeout:22000}).catch(()=>null);
if(!r){await sleep(400);continue;}
const j=await r.json().catch(()=>null);
if(j&&j.js!==undefined)return j;
if(j&&j.error){token=await getToken(server,mac,true);if(!token)return null;continue;}
if(j)return j;
await sleep(350);}
return null;}
function rows(j){let d=j&&j.js&&(j.js.data!==undefined?j.js.data:j.js);if(!d)return[];if(!Array.isArray(d))d=typeof d==='object'?Object.values(d):[];return d.filter(x=>x&&typeof x==='object');}
function normCats(list){const seen={},out=[];list.forEach(c=>{const id=String(c.id!=null?c.id:'').trim();if(!id||id==='undefined'||seen[id])return;seen[id]=1;out.push({id,name:String(c.title||c.name||c.title_orig||c.genre_name||c.category_name||('Group '+id))});});return out;}
async function catList(server,mac,type){
for(let a=0;a<3;a++){
const j=await stalker(server,mac,type,type==='itv'?'get_genres':'get_categories','');
const l=rows(j);if(l.length)return normCats(l);
await sleep(400*(a+1));}
if(type==='series'||type==='vod'){
const alt=type==='series'?'vod':'series';
const j=await stalker(server,mac,alt,'get_categories','');
const l=rows(j);if(l.length)return normCats(l);}
return[];}
/* ========== FULL PAGINATION — لا يفقد أي عنصر ========== */
async function fetchCategoryFull(server,mac,type,catId,onProgress){
const g=type==='itv'?'genre':'category',cq=catId?`&${g}=${encodeURIComponent(catId)}`:'';
const first=await stalker(server,mac,type,'get_ordered_list',`${cq}&p=1&limit=1000`);
if(!first)return{items:[],total:0,complete:false};
const js=first.js||{};const r0=rows(first);
const per=parseInt(js.max_page_items,10)||r0.length||14;
let totalKnown=isFinite(parseInt(js.total_items,10))&&parseInt(js.total_items,10)>0;
let total=totalKnown?parseInt(js.total_items,10):r0.length;
const map=new Map();r0.forEach(it=>{const id=String(it.id||it.cmd||'');if(id&&!map.has(id))map.set(id,it);});
if(onProgress)onProgress(map.size,total);
let p=2,emptyStreak=0;
while(p<=HARD_CAP){
const batch=[];for(let i=0;i<2&&p+i<=HARD_CAP;i++)batch.push(p+i);
const res=await Promise.all(batch.map(pg=>stalker(server,mac,type,'get_ordered_list',`${cq}&p=${pg}&limit=1000`).catch(()=>null)));
let got=0;
for(let i=0;i<res.length;i++){
let r=res[i];
if(!r)r=await stalker(server,mac,type,'get_ordered_list',`${cq}&p=${batch[i]}&limit=1000`).catch(()=>null);
const t=parseInt(r&&r.js&&r.js.total_items,10);
if(isFinite(t)&&t>0){total=Math.max(total,t);totalKnown=true;}
const rr=rows(r);
if(rr.length){got+=rr.length;rr.forEach(it=>{const id=String(it.id||it.cmd||'');if(id&&!map.has(id))map.set(id,it);});}}
if(got===0){emptyStreak++;if(emptyStreak>=2)break;}else emptyStreak=0;
if(onProgress)onProgress(map.size,total);
if(totalKnown&&map.size>=total)break;
p+=batch.length;}
return{items:Array.from(map.values()),total,complete:totalKnown?map.size>=total:true};}
/* ========== LINK RESOLUTION ========== */
function decodeCmd(c){try{const s=String(c).replace(/^(?:ffrt\d*\s+|ffmpeg\s+|auto\s+|solution\s+)/i,'').trim();const d=Buffer.from(s,'base64').toString('utf8');if(d.startsWith('{'))return JSON.parse(d);}catch(e){}return null;}
function cleanCmd(c){let l=String(c||'').trim().replace(/^(?:ffrt\d*\s+|ffmpeg\s+|auto\s+|solution\s+)/i,'').trim();if(l.includes(' ')){const p=l.split(/\s+/).find(x=>/^https?:\/\//.test(x)||x.startsWith('/'));if(p)l=p;}return l;}
function buildPlayUrl(server,mac,ret,fb,type){if(!ret)return null;let l=cleanCmd(ret);if(l.startsWith('/'))l=server+l;
const pt=(l.match(/[?&]play_token=([^&]+)/i)||[])[1],sm=(l.match(/[?&]stream=([^&]+)/i)||[])[1];
if(pt){let sp=sm||(fb+'.mkv');if(!/\.[a-z0-9]{2,4}$/i.test(sp))sp+='.mkv';return `${server}/play/movie.php?mac=${encodeURIComponent(mac)}&stream=${sp}&play_token=${pt}&type=${type==='series'?'series':'movie'}`;}
return /^https?:\/\//.test(l)?l:null;}
async function createLink(server,mac,pt,cmd,extra,type,fb){
const tk=await getToken(server,mac);if(!tk)return null;
const r=await jfetch(`${server}/server/load.php?type=${pt}&action=create_link&cmd=${encodeURIComponent(cmd)}${extra||''}&mac=${encodeURIComponent(mac)}&JsHttpRequest=1-xml`,{headers:sH(server,mac,tk),timeout:12000});
const j=await r.json().catch(()=>null);const rc=j&&j.js&&j.js.cmd;if(!rc)return null;
const p=j.js.play_token||j.js.token_random||'';let u=buildPlayUrl(server,mac,rc,fb,type);
if(u&&p&&!u.includes('play_token='))u+=(u.includes('?')?'&':'?')+'play_token='+p;return u;}
function realIdFrom(it,fb){const d=decodeCmd(it&&it.cmd);if(d&&d.stream_id)return String(d.stream_id);const m=String((it&&it.cmd)||'').match(/(\d{5,})/);if(m)return m[1];const c=String((it&&it.id)||'').replace(/\D/g,'');return c||String(fb);}
async function resolveVod(server,mac,raw,type,fresh){
const k=`v|${server}|${mac}|${type}|${raw}`;
if(!fresh&&urlCache.has(k)&&now()-urlCache.get(k).ts<URL_TTL)return urlCache.get(k).u;
return single(k+(fresh?':f':''),async()=>{
let id=String(raw),ep='';if(id.includes('_')){const p=id.split('_');id=p[0];ep=p[1]||'1';}
const tk=await getToken(server,mac,fresh);if(!tk)throw new Error('no token');
let cmd=null;
for(const pt of ['vod','series']){const j=await stalker(server,mac,pt,'get_ordered_list',`&movie_id=${encodeURIComponent(id)}&p=1`,tk);const it=rows(j)[0];if(it&&it.cmd){cmd=it.cmd;break;}}
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64');const c=[];
if(cmd)c.push(cmd);
if(type==='series')c.push(b64({type:'series',stream_id:Number(id)}),b64({type:'series',stream_id:String(id)}),`/media/file_${id}.mpg`);
else c.push(b64({type:'movie',stream_id:Number(id)}),b64({type:'movie',stream_id:String(id)}),`/media/file_${id}.mpg`,`ffrt http://localhost/ch/${id}`);
for(const pt of ['vod','series'])for(const cc of c){const u=await createLink(server,mac,pt,cc,ep?`&series=${encodeURIComponent(ep)}`:'',type,id).catch(()=>null);if(u){urlCache.set(k,{u,ts:now()});return u;}}
const u=`${server}/play/movie.php?mac=${encodeURIComponent(mac)}&stream=${id}.mkv&type=${type}`;urlCache.set(k,{u,ts:now()});return u;});}
async function resolveLive(server,mac,id,fresh){
const k=`l|${server}|${mac}|${id}`;
if(!fresh&&urlCache.has(k)&&now()-urlCache.get(k).ts<URL_TTL)return urlCache.get(k).u;
return single(k+(fresh?':f':''),async()=>{
const tk=await getToken(server,mac,fresh);let u=null;
if(tk){u=await createLink(server,mac,'itv',`ffmpeg localhost/ch/${id}`,'','live',id).catch(()=>null);if(u&&u.includes('.m3u8'))u=null;}
if(!u)u=`${server}/play/live.php?mac=${encodeURIComponent(mac)}&stream=${id}&extension=ts`;
urlCache.set(k,{u,ts:now()});return u;});}
/* ========== SERIES EPISODES (2-stage, no full scan) ========== */
async function seriesEpisodesData(server,mac,sid){
const ck=`${server}|${mac}|${sid}`;
if(epCache.has(ck)&&now()-epCache.get(ck).ts<21600000)return epCache.get(ck).v;
return single('ep:'+ck,async()=>{
const tk=await getToken(server,mac);if(!tk)return{info:{},seasons:[],cmds:{}};
let sl=[],wt='vod';
for(const pt of ['vod','series']){for(const v of [String(sid),`${sid}:${sid}`]){
const j=await stalker(server,mac,pt,'get_ordered_list',`&movie_id=${encodeURIComponent(v)}&season_id=0&episode_id=0&p=1`,tk);
const r=rows(j);if(r.length){sl=r;wt=pt;break;}}if(sl.length)break;}
const seasons=[],cmds={};
for(let i=0;i<sl.length;i++){
const s=sl[i],sn=parseInt(s.season_number,10)||(i+1),raw=String(s.id||sid);
const ej=await stalker(server,mac,wt,'get_ordered_list',`&movie_id=${encodeURIComponent(sid)}&season_id=${encodeURIComponent(raw)}&episode_id=0&p=1`,tk);
const er=rows(ej);const eps=[];
if(er.length&&(er[0].cmd||String(er[0].id)!==raw)){
er.forEach((ep,idx)=>{const n=parseInt(ep.series_number||ep.episode_num,10)||(idx+1);
const rid=realIdFrom(ep,`${raw.replace(/\D/g,'')}_${n}`);
if(!/^\d+$/.test(rid))cmds[rid]={cmd:ep.cmd||'',ep:String(n),sid:raw};
eps.push({id:rid,episode_num:n,title:ep.name||('Episode '+n),cover:s.screenshot_uri||''});});
}else{
const nums=Array.isArray(s.series)&&s.series.length?s.series:[1];
const cs=raw.replace(/\D/g,'')||String(sid).replace(/\D/g,'');
nums.forEach((v,idx)=>{const n=parseInt(v,10)||(idx+1);const cid=`${cs}_${n}`;
cmds[cid]={cmd:s.cmd||'',ep:String(n),sid:raw};
eps.push({id:cid,episode_num:n,title:'Episode '+n,cover:s.screenshot_uri||''});});}
seasons.push({season_number:sn,name:s.name||('Season '+sn),cover:s.screenshot_uri||'',episode_count:eps.length,episodes:eps});}
const m=sl[0]||{};
const out={info:{name:m.o_name||m.name||'Series',cover:m.screenshot_uri||'',plot:m.description||'',genre:m.genres_str||'',rating:String(m.rating_imdb||'5')},seasons,cmds};
epCache.set(ck,{v:out,ts:now()});return out;});}
/* ========== ANTI-STUTTER RELAY ========== */
async function pipeCare(req,res,ctx){
activeStreams++;
try{
let attempt=0,sent=0,rs=0;const rm=String(req.headers.range||'').match(/bytes=(\d+)-/);if(rm)rs=parseInt(rm[1],10)||0;
const max=ctx.isLive?6:4;
while(attempt<=max){
if(req.destroyed||res.writableEnded)return;
let url;try{url=await ctx.resolve(attempt>0);}catch(e){attempt++;await sleep(300*attempt);continue;}
const st=ctx.isLive?0:rs+sent,h={'User-Agent':ctx.ua||VLC,Accept:'*/*',Connection:'keep-alive'};
if(st>0||req.headers.range)h.Range=`bytes=${st}-`;
const ac=new AbortController();let up;
try{up=await fetch(url,{headers:h,redirect:'follow',signal:ac.signal,timeout:15000,agent:String(url).startsWith('https')?AGENT:undefined});}
catch(e){attempt++;if(ctx.fresh)ctx.fresh();await sleep(250*attempt);continue;}
if(up.status===429){try{up.body.destroy();}catch(e){}if(!res.headersSent)res.status(429).end('Too Many Connections');return;}
if(!up.ok&&up.status!==206){try{up.body.destroy();}catch(e){}attempt++;if(ctx.fresh)ctx.fresh();await sleep(250*attempt);continue;}
if(!res.headersSent){
res.status(up.status);
res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Methods','GET, HEAD, OPTIONS');
res.setHeader('Access-Control-Allow-Headers','Content-Type, Range, Accept-Ranges');
res.setHeader('Access-Control-Expose-Headers','Content-Range,Accept-Ranges,Content-Length,Content-Type,X-Stream-Path');
res.setHeader('X-Stream-Path','PROXY');res.setHeader('X-Accel-Buffering','no');
const ct=up.headers.get('content-type');res.setHeader('Content-Type',ct||(ctx.isLive?'video/mp2t':'video/mp4'));
const cr=up.headers.get('content-range');if(cr)res.setHeader('Content-Range',cr);
res.setHeader('Accept-Ranges','bytes');
if(attempt===0&&st===0){const cl=up.headers.get('content-length');if(cl)res.setHeader('Content-Length',cl);}
if(ctx.isLive)res.setHeader('Cache-Control','no-store');
if(res.socket)res.socket.setNoDelay(true);
res.flushHeaders();}
const body=up.body;let stall=null,fin=false;
const arm=()=>{clearTimeout(stall);stall=setTimeout(()=>{if(!fin)ac.abort();},ctx.isLive?12000:20000);};arm();
await new Promise(r=>{
body.on('data',c=>{arm();sent+=c.length;if(!res.write(c)){body.pause();res.once('drain',()=>body.resume());}});
body.on('end',()=>{fin=true;clearTimeout(stall);r();});
body.on('error',()=>{clearTimeout(stall);r();});
req.on('close',()=>{fin=true;clearTimeout(stall);ac.abort();r();});});
clearTimeout(stall);try{body.destroy();}catch(e){}
if(fin){if(!res.writableEnded)res.end();return;}
attempt++;if(ctx.fresh)ctx.fresh();await sleep(200*attempt);}
if(!res.headersSent)res.status(503).end('Stream unavailable');else if(!res.writableEnded)res.end();
}finally{activeStreams=Math.max(0,activeStreams-1);}}
const NATIVE_RX=/vlc|exo|exoplayer|iptv|smarters|tivimate|kodi|ott|stb|mag2|mag3|lavf|ffmpeg|okhttp|dalvik|nsplayer|mxplayer|gse|ibo|perfect|duplex|nanomid|stagefright|libvlc|mpv|potplayer|jellyfin|emby|plex/i;
function isBrowserUA(ua){const s=String(ua||'');if(NATIVE_RX.test(s))return false;return /mozilla|chrome|safari|firefox|edg|opr/i.test(s);}
function chooseMode(req,url){const q=String(req.query.mode||'').toLowerCase();if(q==='direct'||q==='proxy')return q;const ua=req.headers['user-agent']||'';if(!isBrowserUA(ua))return 'direct';return String(url).startsWith('https')?'direct':'proxy';}
function sendDirect(req,res,url){res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Cache-Control','no-store');res.setHeader('X-Stream-Path','DIRECT');return res.redirect(302,url);}
/* ========== STORAGE ========== */
const accFile=p=>path.join(ACC_DIR,String(p).replace(/[^a-z0-9]/gi,'')+'.json');
const cacheFile=p=>path.join(CACHE_DIR,String(p).replace(/[^a-z0-9]/gi,'')+'.json');
const shardDir=p=>path.join(CACHE_DIR,'sh_'+String(p).replace(/[^a-z0-9]/gi,''));
const idxFile=path.join(ACC_DIR,'_index.json');
const fpOf=a=>md5(a.mac+'|'+a.server+'|'+JSON.stringify(a.selections||{}));
function idxGet(fp){try{return JSON.parse(fs.readFileSync(idxFile,'utf8'))[fp]||null;}catch(e){return null;}}
async function idxSet(fp,pass){let j={};try{j=JSON.parse(await fsp.readFile(idxFile,'utf8'));}catch(e){}j[fp]=pass;await fsp.writeFile(idxFile,JSON.stringify(j)).catch(()=>{});}
async function loadAcc(p){if(!p)return null;if(memAcc.has(p)&&now()-memAcc.get(p).ts<300000)return memAcc.get(p).v;
let v=null;
if(STORAGE==='local'){try{v=JSON.parse(await fsp.readFile(accFile(p),'utf8'));}catch(e){}}
else{try{const r=await jfetch(`${FIREBASE}/accounts/${p}.json`,{timeout:10000});v=await r.json();}catch(e){}}
if(v&&v.mac&&v.server)memAcc.set(p,{v,ts:now()});return v&&v.mac?v:null;}
async function saveAcc(p,d){memAcc.set(p,{v:d,ts:now()});
if(STORAGE==='local')await fsp.writeFile(accFile(p),JSON.stringify(d));
else await jfetch(`${FIREBASE}/accounts/${p}.json`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),timeout:20000});}
async function patchAcc(p,o){const c=(await loadAcc(p))||{};const m=Object.assign({},c,o);memAcc.set(p,{v:m,ts:now()});
if(STORAGE==='local')await fsp.writeFile(accFile(p),JSON.stringify(m)).catch(()=>{});
else await jfetch(`${FIREBASE}/accounts/${p}.json`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(o),timeout:20000}).catch(()=>{});}
async function readCache(p,fp){try{const j=JSON.parse(await fsp.readFile(cacheFile(p),'utf8'));if(j.fp===fp&&j.complete)return j.data;}catch(e){}return null;}
function numMapper(d){return r=>{const n=parseInt(r,10);if(Number.isFinite(n)&&n>0&&!d.revmap[n]){d.revmap[n]=String(r);return n;}if(d.idmap[r])return d.idmap[r];const nn=d.nextNum++;d.idmap[r]=nn;d.revmap[nn]=String(r);return nn;};}
/* ========== FULL BUILD ========== */
async function buildLists(acc,pass,force){
const fp=fpOf(acc);
if(!force){const c=await readCache(pass,fp);if(c)return c;}
return single('build:'+pass,async()=>{
if(!force){const c=await readCache(pass,fp);if(c)return c;}
buildsRunning++;
const S={status:'building',phase:'categories',percent:1,done:0,total:0,counts:{live:0,vod:0,series:0},expected:{live:0,vod:0,series:0},ts:now()};
STATE.set(pass,S);RESP.clear();M3U.clear();
try{
const tk=await getToken(acc.server,acc.mac,true);
if(!tk){S.status='error';S.error='MAC blocked / portal offline';throw new Error(S.error);}
const sel=acc.selections||{l:[],v:[],s:[]};
const data={cats:{live:[],vod:[],series:[]},live:[],vod:[],series:[],catNames:{},idmap:{},revmap:{},nextNum:900000001};
const plan=[],known=new Map();
for(const [type,key,ids] of [['itv','live',sel.l||[]],['vod','vod',sel.v||[]],['series','series',sel.s||[]]]){
if(!ids.length)continue;
let cats=await catList(acc.server,acc.mac,type);
if(!ids.includes('ALL'))cats=cats.filter(x=>ids.includes(x.id));
known.set(key,new Set(cats.map(c=>String(c.id))));
data.cats[key]=cats.map(x=>({category_id:x.id,category_name:x.name,parent_id:0}));
(ids.includes('ALL')?cats.map(x=>x.id):ids).forEach(cid=>plan.push({type,key,cid,cname:(cats.find(x=>x.id===String(cid))||{}).name||('Group '+cid)}));}
S.total=plan.length;S.phase='fetch';
const catNames=new Map();
for(const k of ['live','vod','series'])for(const c of (data.cats[k]||[]))catNames.set(String(c.category_id),c.category_name);
const sd=shardDir(pass);await fsp.mkdir(sd,{recursive:true});
for(const job of plan){
S.phase=job.key;
const shard=path.join(sd,`${job.key}_${String(job.cid).replace(/[^a-z0-9]/gi,'_')}.json`);
let items=null;
if(!force){try{items=JSON.parse(await fsp.readFile(shard,'utf8'));}catch(e){}}
if(!items){
const full=await fetchCategoryFull(acc.server,acc.mac,job.type,job.cid,(got,tot)=>{S.liveHint=got;S.totalHint=tot;S.ts=now();});
S.expected[job.key]+=full.total||full.items.length;
items=[];
for(const it of full.items){
const id=String(it.id||it.cmd||'');if(!id)continue;
const name=String(it.name||it.cmd||'Unknown');
if(/porn|xxx|adult|18\+|erotic|sex/i.test(name))continue;
let icon=it.logo||it.screenshot_uri||'';
if(icon&&!String(icon).startsWith('http'))icon=acc.server.replace(/\/+$/,'')+(String(icon).startsWith('/')?'':'/')+icon;
const rc=String(it.tv_genre_id||it.category_id||it.genre_id||job.cid||'0');
const nm=(rc===String(job.cid))?job.cname:(catNames.get(rc)||String(it.tv_genre_name||it.genre_name||it.category_name||job.cname));
if(nm&&!catNames.has(rc))catNames.set(rc,nm);
const o={id,name,icon:String(icon||''),cat:rc,catName:String(nm||('Group '+rc)),type:job.key};
if(job.key==='vod')o.rating=String(it.rating||it.rating_imdb||'5');
items.push(o);}
await fsp.writeFile(shard,JSON.stringify(items)).catch(()=>{});}
const arr=data[job.key],seen=new Set(arr.map(x=>x.id));
for(const it of items){const rc=String(it.cat||job.cid);if(!catNames.has(rc))catNames.set(rc,it.catName||job.cname||('Group '+rc));if(!it.catName)it.catName=catNames.get(rc);if(!seen.has(it.id)){seen.add(it.id);arr.push(it);}}
S.counts={live:data.live.length,vod:data.vod.length,series:data.series.length};
S.done++;S.percent=Math.min(99,Math.round((S.done/Math.max(1,S.total))*100));S.ts=now();}
const numId=numMapper(data);
['live','vod','series'].forEach(k=>data[k].forEach(x=>{x.num=numId(x.id);}));
for(const k of ['live','vod','series']){
const present=new Map();
for(const x of data[k]){const c=String(x.cat||'0');if(!present.has(c))present.set(c,x.catName||catNames.get(c)||('Group '+c));}
data.cats[k]=Array.from(present,([id,name])=>({category_id:id,category_name:name,parent_id:0})).sort((a,b)=>String(a.category_name).localeCompare(String(b.category_name)));}
data.catNames=Object.fromEntries(catNames);
await fsp.writeFile(cacheFile(pass),JSON.stringify({ts:now(),fp,complete:true,data}));
await fsp.rm(sd,{recursive:true,force:true}).catch(()=>{});
RESP.clear();M3U.clear();
S.status='ready';S.percent=100;S.phase='done';S.ts=now();
console.log(`[BUILD ${pass}] ✅ live=${data.live.length} vod=${data.vod.length} series=${data.series.length}`);
return data;
}catch(e){const s=STATE.get(pass);if(s&&s.status!=='ready'){s.status='error';s.error=e.message;}throw e;}
finally{buildsRunning=Math.max(0,buildsRunning-1);}});}
const realOf=(l,id)=>{const s=String(id);return l&&l.revmap&&l.revmap[s]?l.revmap[s]:s;};
async function seriesInfo(acc,pass,sid){
const ck=pass+'|s|'+sid;
if(infoCache.has(ck)&&now()-infoCache.get(ck).ts<21600000)return infoCache.get(ck).v;
const d=await seriesEpisodesData(acc.server,acc.mac,sid);
const seasons=[],episodes={};
d.seasons.forEach((s,i)=>{
const k=String(s.season_number||i+1);
seasons.push({air_date:'',episode_count:s.episodes.length,id:i+1,name:s.name,overview:'',season_number:s.season_number,cover:s.cover,cover_big:s.cover});
episodes[k]=s.episodes.map(e=>({id:e.id,episode_num:e.episode_num,title:e.title,container_extension:'mkv',info:{movie_image:e.cover||d.info.cover,plot:d.info.plot,duration_secs:2700,duration:'00:45:00'},custom_sid:'',added:'1600000000',season:s.season_number,direct_source:''}));});
if(!seasons.length){seasons.push({air_date:'',episode_count:0,id:1,name:'Season 1',overview:'',season_number:1,cover:'',cover_big:''});episodes['1']=[];}
const out={seasons,episodes,info:{name:d.info.name,cover:d.info.cover,plot:d.info.plot,cast:'',director:'',genre:d.info.genre,releaseDate:'',rating:d.info.rating,rating_5based:5.0,backdrop_path:[],youtube_trailer:'',episode_run_time:'45',category_id:'1'}};
infoCache.set(ck,{v:out,ts:now()});
if(Object.keys(d.cmds||{}).length)patchAcc(pass,{series_cmds:d.cmds}).catch(()=>{});
return out;}
async function vodInfo(acc,id){
const ck=acc.mac+'|v|'+id;
if(infoCache.has(ck)&&now()-infoCache.get(ck).ts<21600000)return infoCache.get(ck).v;
const tk=await getToken(acc.server,acc.mac);let it=null;
for(const pt of ['vod','series']){const j=await stalker(acc.server,acc.mac,pt,'get_ordered_list',`&movie_id=${encodeURIComponent(id)}&p=1`,tk);const r=rows(j);if(r.length){it=r[0];break;}}
const out={info:{movie_image:it?(it.screenshot_uri||it.logo||''):'',backdrop_path:[],youtube_trailer:'',genre:it?(it.genres_str||''):'',plot:it?(it.description||it.name||''):'',cast:it?(it.actors||''):'',rating:String((it&&it.rating_imdb)||'5'),director:it?(it.director||''):'',releasedate:it?(it.year||''):'',duration_secs:5400,duration:'01:30:00'},movie_data:{stream_id:parseInt(id,10)||id,name:it?(it.name||'Movie'):'Movie',added:'1600000000',category_id:String((it&&it.category_id)||'1'),container_extension:'mkv',custom_sid:'',direct_source:''}};
infoCache.set(ck,{v:out,ts:now()});return out;}
function sendCached(req,res,key,mk,age){
let e=RESP.get(key);
if(!e||now()-e.ts>age*1000){const body=JSON.stringify(mk());e={body,tag:`W/"v13-${key}-${body.length}"`,ts:now()};if(RESP.size>150)RESP.clear();RESP.set(key,e);}
res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Cache-Control',`public, max-age=${age}, stale-while-revalidate=86400`);res.setHeader('ETag',e.tag);
if(req.headers['if-none-match']===e.tag)return res.status(304).end();
res.type('application/json').send(e.body);}
const fb=a=>a==='get_series_info'?{seasons:[],episodes:{},info:{}}:(a==='get_short_epg'||a==='get_simple_data_table')?{epg_listings:[]}:a==='get_vod_info'?{info:{},movie_data:{}}:[];
const hostOf=req=>(req.headers['x-forwarded-host']||req.get('host')||'').split(':')[0];
function resolveFor(acc,l,id,type){
const real=realOf(l,id);
if(type==='live')return f=>resolveLive(acc.server,acc.mac,real,f);
if(type==='series'&&String(real).includes('_')){
const e=(acc.series_cmds||{})[real];
return async f=>{if(e&&e.cmd){const u=await createLink(acc.server,acc.mac,'vod',e.cmd,`&series=${encodeURIComponent(e.ep)}`,'series',e.sid).catch(()=>null);if(u)return u;}return resolveVod(acc.server,acc.mac,real,'series',f);};}
return f=>resolveVod(acc.server,acc.mac,real,type==='series'?'series':'movie',f);}
/* ================= ROUTES ================= */
app.post('/create_account',async(req,res)=>{try{
const{mac,server,selections,password,prebuilt}=req.body||{};
if(!mac||!server)return res.json({success:false,error:'Missing Data'});
const data={mac:String(mac).trim(),server:String(server).trim().replace(/\/c\/?$/i,'').replace(/\/+$/,''),selections:selections||{l:[],v:[],s:[]},created:new Date().toISOString()};
const fp=fpOf(data);
let pass=password&&/^[a-z0-9]{6,12}$/i.test(password)?password:idxGet(fp);
if(!pass){const ch='abcdefghijklmnopqrstuvwxyz0123456789';pass='';for(let i=0;i<8;i++)pass+=ch[Math.floor(Math.random()*ch.length)];}
const old=await loadAcc(pass);
if(!old||old.mac!==data.mac||old.server!==data.server)await saveAcc(pass,data);
await idxSet(fp,pass);
if(prebuilt&&prebuilt.live){
const d={cats:prebuilt.cats||{live:[],vod:[],series:[]},live:prebuilt.live||[],vod:prebuilt.vod||[],series:prebuilt.series||[],catNames:{},idmap:{},revmap:{},nextNum:900000001};
const numId=numMapper(d),cn=new Map();
['live','vod','series'].forEach(k=>{
d[k].forEach(x=>{x.num=numId(x.id);const c=String(x.cat||'0');if(x.catName&&!cn.has(c))cn.set(c,x.catName);});
(d.cats[k]||[]).forEach(c=>{if(!cn.has(String(c.category_id)))cn.set(String(c.category_id),c.category_name);});
const present=new Map();d[k].forEach(x=>{const c=String(x.cat||'0');if(!present.has(c))present.set(c,x.catName||cn.get(c)||('Group '+c));});
d.cats[k]=Array.from(present,([id,name])=>({category_id:id,category_name:name,parent_id:0})).sort((a,b)=>String(a.category_name).localeCompare(String(b.category_name)));});
d.catNames=Object.fromEntries(cn);
await fsp.writeFile(cacheFile(pass),JSON.stringify({ts:now(),fp,complete:true,data:d}));
RESP.clear();M3U.clear();
STATE.set(pass,{status:'ready',percent:100,phase:'done',done:1,total:1,counts:{live:d.live.length,vod:d.vod.length,series:d.series.length},expected:{live:d.live.length,vod:d.vod.length,series:d.series.length},ts:now()});
return res.json({success:true,password:pass,reused:true});}
const cached=await readCache(pass,fp);
if(cached){STATE.set(pass,{status:'ready',percent:100,phase:'done',done:1,total:1,counts:{live:cached.live.length,vod:cached.vod.length,series:cached.series.length},expected:{live:cached.live.length,vod:cached.vod.length,series:cached.series.length},ts:now()});return res.json({success:true,password:pass,reused:true});}
STATE.set(pass,{status:'building',phase:'categories',percent:1,done:0,total:0,counts:{live:0,vod:0,series:0},expected:{live:0,vod:0,series:0},ts:now()});
buildLists(data,pass,false).catch(e=>console.log('[BUILD '+pass+'] '+e.message));
res.json({success:true,password:pass,reused:!!old});
}catch(e){res.json({success:false,error:e.message});}});
app.get('/api/build_status',async(req,res)=>{
const p=String(req.query.password||'');const S=STATE.get(p);
if(S)return res.json(Object.assign({},S,{idle_ms:now()-(S.ts||now())}));
const acc=await loadAcc(p);if(!acc)return res.status(404).json({status:'unknown'});
const c=await readCache(p,fpOf(acc));
if(c)return res.json({status:'ready',percent:100,phase:'done',done:1,total:1,counts:{live:c.live.length,vod:c.vod.length,series:c.series.length},expected:{live:c.live.length,vod:c.vod.length,series:c.series.length}});
res.json({status:'building',percent:2,phase:'categories',done:0,total:0,counts:{live:0,vod:0,series:0},expected:{live:0,vod:0,series:0}});});
app.post('/api/build_resume',async(req,res)=>{
const p=(req.body||{}).password;const acc=await loadAcc(p);if(!acc)return res.json({success:false,error:'not found'});
const S=STATE.get(p);if(S&&S.status==='building')return res.json({success:true,already:true});
STATE.set(p,{status:'building',phase:'resume',percent:2,done:0,total:0,counts:{live:0,vod:0,series:0},expected:{live:0,vod:0,series:0},ts:now()});
buildLists(acc,p,false).catch(e=>{const T=STATE.get(p)||{};T.status='error';T.error=e.message;STATE.set(p,T);});
res.json({success:true});});
app.post('/refresh_account',async(req,res)=>{
const p=(req.body||{}).password;const acc=await loadAcc(p);if(!acc)return res.json({success:false,error:'not found'});
STATE.delete(p);RESP.clear();M3U.clear();
buildLists(acc,p,true).then(d=>res.json({success:true,live:d.live.length,vod:d.vod.length,series:d.series.length})).catch(e=>res.json({success:false,error:e.message}));});
app.get('/api/account_info',async(req,res)=>{
const acc=await loadAcc(req.query.password);if(!acc)return res.json({success:false});
const c=await readCache(req.query.password,fpOf(acc));
res.json({success:true,storage:STORAGE,version:ENGINE_VERSION,complete:!!c,live:c?c.live.length:0,vod:c?c.vod.length:0,series:c?c.series.length:0,groups:c?{live:c.cats.live.length,vod:c.cats.vod.length,series:c.cats.series.length}:null});});
/* ===== INSTANT SCAN: type-by-type ===== */
app.get('/api/scan_one',async(req,res)=>{
const server=String(req.query.server||'').replace(/\/c\/?$/i,'').replace(/\/+$/,''),mac=req.query.mac,type=String(req.query.type||'itv');
try{
const tk=await getToken(server,mac);
if(!tk)return res.json({success:false,type,error:'الماك محظور أو السيرفر لا يستجيب'});
const cats=await catList(server,mac,type);
res.json({success:true,type,count:cats.length,categories:cats.map(c=>({id:c.id,title:c.name}))});
}catch(e){res.json({success:false,type,error:e.message});}});
app.get('/api/scan',async(req,res)=>{
const server=String(req.query.server||'').replace(/\/c\/?$/i,'').replace(/\/+$/,''),mac=req.query.mac;
try{
const tk=await getToken(server,mac);
if(!tk)return res.json({success:false,error:'الماك محظور أو السيرفر لا يستجيب'});
const l=await catList(server,mac,'itv');
const v=await catList(server,mac,'vod');
const s=await catList(server,mac,'series');
const f=a=>a.map(c=>({id:c.id,title:c.name}));
res.json({success:true,partial:!(l.length&&v.length),categories:{live:f(l),vod:f(v),series:f(s)}});
}catch(e){res.json({success:false,error:e.message});}});
/* ===== FULL ITEMS PER CATEGORY ===== */
app.post('/api/get_items',async(req,res)=>{
const{server,mac,type,selectedCats}=req.body||{};
try{
const tk=await getToken(server,mac);if(!tk)return res.json({success:false,error:'MAC Blocked'});
const cats=await catList(server,mac,type);
const out=[],seen=new Set(),perCat=[];let expected=0,complete=true;
for(const cid of (selectedCats||[])){
const cname=(cats.find(c=>c.id===String(cid))||{}).name||('Group '+cid);
const full=await fetchCategoryFull(server,mac,type,cid);
expected+=full.total||full.items.length;if(!full.complete)complete=false;
let added=0;
for(const it of full.items){
const id=String(it.id||it.cmd||'');if(!id||seen.has(id))continue;seen.add(id);added++;
out.push({id,name:it.name||it.cmd||'',logo:it.logo||it.screenshot_uri||'',cat:String(cid),catName:cname});}
perCat.push({cat:String(cid),name:cname,count:added,total:full.total,complete:full.complete});}
res.json({success:true,data:out,count:out.length,expected,complete,perCat});
}catch(e){res.json({success:false,error:e.message});}});
app.get('/api/series_episodes',async(req,res)=>{
const server=String(req.query.server||'').replace(/\/c\/?$/i,'').replace(/\/+$/,''),mac=req.query.mac,sid=req.query.series_id;
if(!server||!mac||!sid)return res.json({success:false,error:'Missing params'});
try{const d=await seriesEpisodesData(server,mac,sid);res.json({success:true,info:d.info,seasons:d.seasons});}
catch(e){res.json({success:false,error:e.message});}});
app.get('/proxy_stream',async(req,res)=>{
let{server,mac,stream_id,type,resolve_only,mode}=req.query;
if(!server||!mac||!stream_id)return res.status(400).send('Missing params');
server=String(server).replace(/\/c\/?$/i,'').replace(/\/+$/,'');if(!server.startsWith('http'))server='http://'+server;
const isLive=!(type==='vod'||type==='movie'||type==='series');
const resolve=f=>isLive?resolveLive(server,mac,stream_id,f):resolveVod(server,mac,stream_id,type==='series'?'series':'movie',f);
if(resolve_only==='1'){try{const u=await resolve(false);return res.json({success:true,stream_url:u,type,https:String(u).startsWith('https'),suggest:chooseMode(req,u)});}catch(e){return res.json({success:false,error:e.message});}}
if(String(mode||'').toLowerCase()==='direct'){try{const u=await resolve(false);return sendDirect(req,res,u);}catch(e){return res.status(503).send('Resolve failed');}}
await pipeCare(req,res,{isLive,ua:UA,resolve,fresh:()=>tokenCache.delete(server+'|'+mac)});});
app.get('/get.php',async(req,res)=>{
const pass=String(req.query.password||''),acc=await loadAcc(pass);
if(!acc||acc.mac.toLowerCase()!==String(req.query.username||'').toLowerCase())return res.status(403).send('Unauthorized');
const o=String(req.query.output||'ts').toLowerCase(),key=pass+'|'+o;
let body=M3U.get(key);
if(!body){
const l=await buildLists(acc,pass,false).catch(()=>null);if(!l)return res.status(403).send('MAC Blocked');
const le=o==='m3u8'?'m3u8':'ts',ve=o==='mp4'?'mp4':'mkv';
const cn=(k,id)=>{const c=(l.cats[k]||[]).find(x=>x.category_id===String(id));return c?c.category_name:((l.catNames&&l.catNames[String(id)])||('Group '+id));};
const parts=['#EXTM3U\n'];
for(const c of l.live)parts.push(`#EXTINF:-1 tvg-id="" tvg-name="${c.name}" tvg-logo="${c.icon}" group-title="${cn('live',c.cat)} by GAMERDZ1517",${c.name}\n${PUBLIC_URL}/live/${acc.mac}/${pass}/${c.num}.${le}\n`);
for(const v of l.vod)parts.push(`#EXTINF:-1 tvg-id="" tvg-name="${v.name}" tvg-logo="${v.icon}" group-title="${cn('vod',v.cat)} by GAMERDZ1517",${v.name}\n${PUBLIC_URL}/movie/${acc.mac}/${pass}/${v.num}.${ve}\n`);
body=parts.join('');M3U.set(key,body);}
res.setHeader('Content-Type','application/vnd.apple.mpegurl; charset=utf-8');
res.setHeader('Content-Disposition',`attachment; filename="GAMERDZ1517_${pass}.m3u"`);res.send(body);});
app.all(['/player_api.php','/panel_api.php'],async(req,res)=>{
const q=Object.assign({},req.query,req.body),user=String(q.username||'').trim(),pass=String(q.password||'').trim(),action=String(q.action||''),cat=q.category_id?String(q.category_id):null,sid=q.series_id?String(q.series_id):null,vid=(q.stream_id||q.vod_id)?String(q.stream_id||q.vod_id):null,host=hostOf(req);
const acc=await loadAcc(pass),ok=acc&&acc.mac.toLowerCase()===user.toLowerCase();
if(action===''){
if(!ok)return sendCached(req,res,'bad',()=>({user_info:{auth:0,status:'Inactive'},server_info:{url:host,port:'443',https_port:'443',server_protocol:'https'}}),60);
return res.json({user_info:{username:user,password:pass,message:'Logged In Successfully',auth:1,status:'Active',exp_date:'1999999999',is_trial:'0',active_cons:'0',max_connections:'1000',created_at:'1600000000',allowed_output_formats:['m3u8','ts','rtmp','mkv','mp4']},server_info:{url:host,port:'443',https_port:'443',rtmp_port:'1935',server_protocol:'https',timezone:'Africa/Algiers',timestamp_now:Math.floor(now()/1000),time_now:new Date().toISOString().replace('T',' ').substring(0,19),version:'2.9.0'}});}
if(!ok)return sendCached(req,res,'fb'+action,()=>fb(action),60);
try{
if(action==='get_short_epg'||action==='get_simple_data_table')return sendCached(req,res,'epg',()=>({epg_listings:[]}),86400);
const lists=await buildLists(acc,pass,false);
if(action==='get_vod_info'&&vid)return res.json(await vodInfo(acc,realOf(lists,vid)));
if(action==='get_series_info'&&sid)return res.json(await seriesInfo(acc,pass,realOf(lists,sid)));
const vc=cat&&!['0','*','null','undefined','all'].includes(cat);
sendCached(req,res,`${action}|${pass}|${cat||'all'}`,()=>{
const byC=a=>vc?a.filter(x=>x.cat===cat):a;
if(action==='get_live_categories')return lists.cats.live;
if(action==='get_vod_categories')return lists.cats.vod;
if(action==='get_series_categories')return lists.cats.series;
if(action==='get_live_streams')return byC(lists.live).map(c=>({num:c.num,name:c.name,stream_type:'live',stream_id:c.num,stream_icon:c.icon,epg_channel_id:'',added:'1600000000',category_id:c.cat,custom_sid:'',tv_archive:0,direct_source:'',tv_archive_duration:0}));
if(action==='get_vod_streams')return byC(lists.vod).map(v=>({num:v.num,name:v.name,stream_type:'movie',stream_id:v.num,stream_icon:v.icon,epg_channel_id:'',added:'1600000000',category_id:v.cat,container_extension:'mkv',custom_sid:'',direct_source:'',rating:v.rating||'5',rating_5based:5.0}));
if(action==='get_series')return byC(lists.series).map(s=>({num:s.num,name:s.name,series_id:s.num,cover:s.icon,plot:'',cast:'',director:'',genre:s.catName||'',releaseDate:'',last_modified:'1600000000',rating:'5',rating_5based:5.0,backdrop_path:[],youtube_trailer:'',episode_run_time:'45',category_id:s.cat}));
return fb(action);},14400);
}catch(e){return sendCached(req,res,'err'+action,()=>fb(action),60);}});
app.get('/xmltv.php',(q,s)=>s.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><tv></tv>'));
async function streamRoute(req,res,type){
const user=decodeURIComponent(req.params.user||'').trim(),pass=decodeURIComponent(req.params.pass||'').trim();
let sid=String(req.params.stream||'');if(sid.includes('.'))sid=sid.split('.')[0];
const acc=await loadAcc(pass);
if(!acc||acc.mac.toLowerCase()!==user.toLowerCase())return res.status(403).send('Unauthorized');
const l=await buildLists(acc,pass,false).catch(()=>null);
const resolve=resolveFor(acc,l,sid,type);
const q=String(req.query.mode||'').toLowerCase();
const mode=(q==='direct'||q==='proxy')?q:(isBrowserUA(req.headers['user-agent']||'')?'proxy':'direct');
if(mode==='direct'){try{const u=await resolve(false);return sendDirect(req,res,u);}catch(e){}}
await pipeCare(req,res,{isLive:type==='live',ua:VLC,resolve,fresh:()=>{tokenCache.delete(acc.server+'|'+acc.mac);urlCache.clear();}});}
app.get(['/live/:user/:pass/:stream','/streaming/live/:user/:pass/:stream'],(q,s)=>streamRoute(q,s,'live'));
app.get(['/movie/:user/:pass/:stream','/streaming/movie/:user/:pass/:stream'],(q,s)=>streamRoute(q,s,'movie'));
app.get(['/series/:user/:pass/:stream','/streaming/series/:user/:pass/:stream'],(q,s)=>streamRoute(q,s,'series'));
app.get('/:user/:pass/:stream',(q,s,n)=>{const p=q.path.split('/')[1];if(['live','movie','series','streaming'].includes(p))return n();if(!q.params.stream.includes('.'))return n();streamRoute(q,s,'live');});
/* ================= OTA SELF-UPDATE ================= */
const OTA={manifest:OTA_MANIFEST,auto:OTA_AUTO,lastCheck:0,available:null,updating:false,lastError:null,applied:null};
const lockFile=path.join(DIR,'ota.lock'),verFile=path.join(DIR,'engine.version.json');
function localVersion(){try{return JSON.parse(fs.readFileSync(verFile,'utf8')).version||ENGINE_VERSION;}catch(e){return ENGINE_VERSION;}}
async function otaCheck(){
OTA.lastCheck=now();
try{
const r=await jfetch(OTA.manifest+'?t='+now(),{timeout:15000,headers:{'Cache-Control':'no-cache'}});
if(!r.ok)throw new Error('manifest HTTP '+r.status);
const m=await r.json();
if(!m||!m.version||!m.files)throw new Error('bad manifest');
OTA.available=(m.version!==localVersion())?m:null;
OTA.lastError=null;
return m;
}catch(e){OTA.lastError=e.message;return null;}}
async function otaApply(force){
if(OTA.updating)return{success:false,error:'already updating'};
const m=await otaCheck();
if(!m)return{success:false,error:OTA.lastError||'manifest unavailable'};
if(m.version===localVersion()&&!force)return{success:true,uptodate:true,version:m.version};
OTA.updating=true;
try{
try{const st=fs.statSync(lockFile);if(now()-st.mtimeMs<300000)return{success:false,error:'locked by another update'};}catch(e){}
fs.writeFileSync(lockFile,String(process.pid));
const targets=['index.js','index1.js'];
const staged=[];
for(const name of targets){
const spec=m.files[name];if(!spec||!spec.url)continue;
const r=await jfetch(spec.url+'?t='+now(),{timeout:30000,headers:{'Cache-Control':'no-cache'}});
if(!r.ok)throw new Error(name+' HTTP '+r.status);
const buf=await r.buffer();
if(spec.sha256&&sha256(buf)!==String(spec.sha256).toLowerCase())throw new Error(name+' checksum mismatch');
if(name.endsWith('.js')){try{new vm.Script(buf.toString('utf8'),{filename:name});}catch(e){throw new Error(name+' syntax: '+e.message);}}
const dest=path.join(__dirname,name);
const tmp=dest+'.new';
await fsp.writeFile(tmp,buf);
staged.push({tmp,dest,name});}
if(!staged.length)throw new Error('no files in manifest');
for(const s of staged){
try{await fsp.copyFile(s.dest,s.dest+'.bak');}catch(e){}
await fsp.rename(s.tmp,s.dest);}
await fsp.writeFile(verFile,JSON.stringify({version:m.version,ts:now(),notes:m.notes||''}));
OTA.applied=m.version;OTA.available=null;
try{fs.unlinkSync(lockFile);}catch(e){}
let waited=0;
while((activeStreams>0||buildsRunning>0)&&waited<60000){await sleep(1000);waited+=1000;}
console.log('[OTA] applied '+m.version+' → restarting');
setTimeout(()=>process.exit(0),1200);
return{success:true,version:m.version,restarting:true};
}catch(e){
OTA.lastError=e.message;
try{fs.unlinkSync(lockFile);}catch(x){}
return{success:false,error:e.message};
}finally{OTA.updating=false;}}
app.get('/api/ota_status',(req,res)=>res.json({success:true,engine:'v'+ENGINE_VERSION,version:localVersion(),storage:STORAGE,port:PORT,publicUrl:PUBLIC_URL,auto:OTA.auto,lastCheck:OTA.lastCheck,available:OTA.available?{version:OTA.available.version,notes:OTA.available.notes||''}:null,updating:OTA.updating,activeStreams,buildsRunning,lastError:OTA.lastError,applied:OTA.applied}));
app.post('/api/ota_check',async(req,res)=>{const m=await otaCheck();res.json({success:!!m,version:m?m.version:null,current:localVersion(),available:!!OTA.available,notes:m?(m.notes||''):'',error:OTA.lastError});});
app.post('/api/ota_apply',async(req,res)=>{const r=await otaApply(!!(req.body&&req.body.force));res.json(r);});
if(OTA.auto){setTimeout(()=>{otaCheck().then(m=>{if(m&&OTA.available)otaApply(false).catch(()=>{});});},20000);setInterval(()=>{otaCheck().then(m=>{if(m&&OTA.available)otaApply(false).catch(()=>{});});},OTA_EVERY);}
app.get('/debug',async(req,res)=>{
const acc=await loadAcc(req.query.password);
if(!acc)return res.json({version:ENGINE_VERSION,storage:STORAGE,error:'no account'});
const l=await readCache(req.query.password,fpOf(acc));
if(req.query.groups)return res.json({groups:l?l.cats:null,counts:l?{live:l.live.length,vod:l.vod.length,series:l.series.length}:null});
try{const u=req.query.type==='live'?await resolveLive(acc.server,acc.mac,req.query.id,true):await resolveVod(acc.server,acc.mac,req.query.id,req.query.type||'movie',true);res.json({ok:true,url:u,https:String(u).startsWith('https')});}
catch(e){res.json({ok:false,error:e.message});}});
app.get('/',(q,s)=>s.send(`✅ GAMERDZ1517 ENGINE v${ENGINE_VERSION} [${STORAGE}] ${PORT} — INSTANT SCAN · FULL PAGES · OTA`));
const srv=app.listen(PORT,'0.0.0.0',()=>console.log(`🚀 ENGINE v${ENGINE_VERSION} [${STORAGE}] ${PORT} | ${PUBLIC_URL} | OTA:${OTA.auto?'on':'off'}`));
srv.requestTimeout=0;srv.headersTimeout=65000;srv.keepAliveTimeout=65000;srv.setTimeout(0);
return srv;}
module.exports={start,ENGINE_VERSION};
if(require.main===module)start({storage:process.env.STORAGE||'firebase',port:parseInt(process.env.PORT||'3000',10),publicUrl:process.env.PUBLIC_URL||'https://xtream.gamerdz1517.com',firebase:process.env.FIREBASE_URL||'https://gamerdz-serv-default-rtdb.europe-west1.firebasedatabase.app'});
