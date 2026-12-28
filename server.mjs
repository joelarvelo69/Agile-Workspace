import http from 'node:http';
import {randomBytes, createHash, timingSafeEqual} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const dataDir=resolve(process.env.DATA_DIR||join(root,'data'));
const host=process.env.HOST||'127.0.0.1', port=Number(process.env.PORT||3030);
mkdirSync(dataDir,{recursive:true,mode:0o700});
const secretFile=join(dataDir,'admin-key.txt'), dbFile=join(dataDir,'workspace.json');
function random(n=24){return randomBytes(n).toString('base64url')}
if(!existsSync(secretFile))writeFileSync(secretFile,random(24)+'\n',{mode:0o600});
const adminKey=readFileSync(secretFile,'utf8').trim();
if(adminKey.length<20)throw Error('La clave administrativa debe contener al menos 20 caracteres.');
const digest=s=>createHash('sha256').update(String(s)).digest('hex');
const equal=(a,b)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));
let db=existsSync(dbFile)?JSON.parse(readFileSync(dbFile,'utf8')):{version:1,rooms:[]};
function save(){const temp=dbFile+'.tmp';writeFileSync(temp,JSON.stringify(db,null,2),{mode:0o600});renameSync(temp,dbFile)}
const admins=new Map(), streams=new Map(), attempts=new Map();
const templates={classic:['¿Qué salió bien?','¿Qué podemos mejorar?','Acciones propuestas'],start:['Comenzar','Detener','Continuar'],mood:['Mad · Molesto','Sad · Triste','Glad · Feliz'],four:['Liked · Me gustó','Learned · Aprendí','Lacked · Me faltó','Longed · Deseé']};
const defaultScale=['0','1','2','3','5','8','13','21','34','55','89','?','☕'];
const phases=['write','discuss','vote','actions'];
class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new HttpError(status,message)};
function str(v,max=200,required=true){if(typeof v!=='string')fail(400,'Texto inválido.');v=v.trim();if(v.length>max||required&&!v)fail(400,`Introduce un texto de ${required?'1 a ': 'hasta '}${max} caracteres.`);return v}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))}
async function body(req){let parts=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>45000)fail(413,'Solicitud demasiado grande.');parts.push(chunk)}try{const v=JSON.parse(Buffer.concat(parts).toString()||'{}');if(!v||Array.isArray(v)||typeof v!=='object')throw Error();return v}catch{fail(400,'JSON inválido.')}}
function token(req){return (req.headers.authorization||'').replace(/^Bearer /,'')}
function admin(req){const t=token(req), exp=admins.get(t);if(!exp||exp<Date.now())fail(401,'Inicia sesión como facilitador.');return t}
function roomBy(id){const r=db.rooms.find(x=>x.id===id);if(!r)fail(404,'Sala no encontrada.');return r}
function auth(req,r){const t=token(req);if(admins.get(t)>Date.now())return {host:true,id:'host',name:r.facilitator};const p=r.people.find(p=>p.tokenHash===digest(t));if(!t||!p)fail(401,'Vuelve a entrar con tu enlace de invitación.');return {host:false,id:p.id,name:p.name}}
function rate(req,key,max,windowMs){const addr=req.socket.remoteAddress||'local';const k=addr+':'+key;let a=attempts.get(k);if(!a||Date.now()-a.since>windowMs)a={since:Date.now(),count:0};a.count++;attempts.set(k,a);if(a.count>max)fail(429,'Demasiados intentos. Inténtalo más tarde.')}
function onlyHost(v){if(!v.host)fail(403,'Solo el facilitador puede realizar esta acción.')}
function memberName(r,id){return id==='host'?r.facilitator:r.people.find(p=>p.id===id)?.name||'Participante'}
function online(r,id){return [...(streams.get(r.id)||[])].some(s=>s.viewer.id===id)}
function state(r,v){const base={id:r.id,type:r.type,title:r.title,squad:r.squad,sprint:r.sprint,facilitator:r.facilitator,createdAt:r.createdAt,closed:r.closed,viewer:v,people:[{id:'host',name:r.facilitator,host:true,online:online(r,'host')},...r.people.map(({id,name})=>({id,name,online:online(r,id)}))],timer:r.timer};if(v.host)base.code=r.code;
 if(r.type==='retro'){const hidden=r.hideNotes&&r.phase==='write';return {...base,phase:r.phase,columns:r.columns,anonymous:r.anonymous,hideNotes:r.hideNotes,voteLimit:r.voteLimit,notes:r.notes.filter(n=>!hidden||v.host||n.author===v.id).map(n=>({id:n.id,column:n.column,text:n.text,mine:n.author===v.id,author:r.anonymous?'Anónimo':memberName(r,n.author),votes:n.votes.length,voted:n.votes.includes(v.id)})),noteCount:r.notes.length,votesUsed:r.notes.filter(n=>n.votes.includes(v.id)).length,actions:r.actions};}
 const votes=r.poker.votes;return {...base,scale:r.scale,issues:r.poker.issues,activeId:r.poker.activeId,revealed:r.poker.revealed,votes:Object.fromEntries(Object.entries(votes).map(([id,value])=>[id,r.poker.revealed||id===v.id?value:true])),round:r.poker.round};}
function broadcast(r){const list=streams.get(r.id);if(list)for(const s of list){try{if(s.expires&&s.expires<Date.now()){s.res.end();continue}s.res.write('event: state\ndata: '+JSON.stringify(state(r,s.viewer))+'\n\n')}catch{list.delete(s)}}}
function persist(r){save();broadcast(r)}
function roomSummary(r){return {id:r.id,title:r.title,squad:r.squad,sprint:r.sprint,type:r.type,closed:r.closed,createdAt:r.createdAt,people:r.people.length+(online(r,'host')?1:0),actions:r.type==='retro'?r.actions.filter(a=>!a.done).length:0,progress:r.type==='poker'?{done:r.poker.issues.filter(i=>i.estimate!==null).length,total:r.poker.issues.length}:null}}
function currentIssue(r){const i=r.poker.issues.find(x=>x.id===r.poker.activeId);if(!i)fail(409,'Selecciona una historia antes de votar.');return i}
function resetPoker(r){r.poker.votes={};r.poker.revealed=false;r.poker.round++}
function mutate(r,v,b){if(r.closed)fail(409,'La sala está cerrada.');const op=b.op;
 if(op==='close'){onlyHost(v);r.closed=true;r.timer=null;return}
 if(op==='rotateCode'){onlyHost(v);r.code=random(12);return}
 if(op==='timer'){onlyHost(v);if(b.minutes===0){r.timer=null;return}const n=Number(b.minutes);if(!Number.isInteger(n)||n<1||n>120)fail(400,'Duración de 1 a 120 minutos.');r.timer=Date.now()+n*60000;return}
 if(r.type==='retro'){
 const note=()=>{const n=r.notes.find(x=>x.id===b.id);if(!n)fail(404,'Tarjeta no encontrada.');return n};
 const action=()=>{const a=r.actions.find(x=>x.id===b.id);if(!a)fail(404,'Compromiso no encontrado.');return a};
 switch(op){
 case 'phase':onlyHost(v);if(!phases.includes(b.phase))fail(400,'Fase inválida.');r.phase=b.phase;r.timer=null;break;
 case 'addNote':if(r.phase!=='write'&&!v.host)fail(409,'La escritura ha finalizado.');if(!r.columns.some(c=>c.id===b.column))fail(400,'Columna inválida.');if(r.notes.length>=300)fail(409,'Límite de 300 tarjetas.');r.notes.push({id:random(8),column:b.column,text:str(b.text,500),author:v.id,votes:[]});break;
 case 'editNote':{const n=note();if(!(v.host||n.author===v.id&&r.phase==='write'))fail(403,'No puedes editar esta tarjeta.');n.text=str(b.text,500);break}
 case 'deleteNote':{const n=note();if(!(v.host||n.author===v.id&&r.phase==='write'))fail(403,'No puedes eliminar esta tarjeta.');r.notes=r.notes.filter(x=>x.id!==n.id);break}
 case 'moveNote':{onlyHost(v);const n=note();if(!r.columns.some(c=>c.id===b.column))fail(400,'Columna inválida.');n.column=b.column;break}
 case 'voteNote':{if(r.phase!=='vote')fail(409,'La votación aún no está abierta.');const n=note();if(n.votes.includes(v.id))n.votes=n.votes.filter(x=>x!==v.id);else{if(r.notes.filter(n=>n.votes.includes(v.id)).length>=r.voteLimit)fail(409,'Has utilizado todos tus votos.');n.votes.push(v.id)}break}
 case 'addAction':onlyHost(v);if(r.actions.length>=150)fail(409,'Límite de compromisos.');r.actions.push({id:random(8),text:str(b.text,500),owner:str(b.owner||'',100,false),date:str(b.date||'',30,false),done:false});break;
 case 'updateAction':{onlyHost(v);const a=action();if(typeof b.done==='boolean')a.done=b.done;if(b.text!==undefined)a.text=str(b.text,500);if(b.owner!==undefined)a.owner=str(b.owner,100,false);if(b.date!==undefined)a.date=str(b.date,30,false);break}
 case 'deleteAction':onlyHost(v);r.actions=r.actions.filter(a=>a.id!==action().id);break;
 case 'renameColumn':{onlyHost(v);const c=r.columns.find(c=>c.id===b.id);if(!c)fail(404,'Columna no encontrada.');c.name=str(b.name,50);break}
 default:fail(400,'Acción inválida.');}
 }else{
 switch(op){
 case 'addIssue':onlyHost(v);if(r.poker.issues.length>=200)fail(409,'Límite de 200 historias.');{const i={id:random(8),key:str(b.key||'',40,false),title:str(b.title,200),description:str(b.description||'',1500,false),estimate:null};r.poker.issues.push(i);if(!r.poker.activeId){r.poker.activeId=i.id;resetPoker(r)}}break;
 case 'selectIssue':onlyHost(v);if(!r.poker.issues.some(i=>i.id===b.id))fail(404,'Historia no encontrada.');if(r.poker.activeId!==b.id){r.poker.activeId=b.id;resetPoker(r)}break;
 case 'deleteIssue':onlyHost(v);r.poker.issues=r.poker.issues.filter(i=>i.id!==b.id);if(r.poker.activeId===b.id){r.poker.activeId=r.poker.issues[0]?.id||null;resetPoker(r)}break;
 case 'castVote':currentIssue(r);if(r.poker.revealed)fail(409,'La ronda ya fue revelada.');if(b.value===null)delete r.poker.votes[v.id];else{if(!r.scale.includes(b.value))fail(400,'Estimación inválida.');r.poker.votes[v.id]=b.value}break;
 case 'reveal':onlyHost(v);currentIssue(r);if(!Object.keys(r.poker.votes).length)fail(409,'No hay votos.');r.poker.revealed=true;r.timer=null;break;
 case 'reset':onlyHost(v);currentIssue(r);resetPoker(r);break;
 case 'finalize':{onlyHost(v);const i=currentIssue(r);if(!r.poker.revealed)fail(409,'Revela los votos antes de registrar el consenso.');if(!r.scale.includes(b.value)||!/^\d+(\.\d+)?$/.test(b.value))fail(400,'Selecciona un valor numérico de la escala.');i.estimate=b.value;i.result={round:r.poker.round,time:new Date().toISOString(),votes:r.poker.revealed?Object.entries(r.poker.votes).map(([id,value])=>({name:memberName(r,id),value})):[]};break}
 default:fail(400,'Acción inválida.');}
 }}
function csvCell(v){let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function csv(r){let rows=[['Squad',r.squad],['Sprint',r.sprint],['Sesión',r.title],[]];if(r.type==='retro'){rows.push(['Columna','Tarjeta','Autor','Votos']);for(const n of r.notes)rows.push([r.columns.find(c=>c.id===n.column)?.name,n.text,r.anonymous?'Anónimo':memberName(r,n.author),n.votes.length]);rows.push([],['Compromiso','Responsable','Fecha','Estado']);for(const a of r.actions)rows.push([a.text,a.owner,a.date,a.done?'Completado':'Pendiente'])}else{rows.push(['ID','Historia','Descripción','Estimación final','Votos de ronda final']);for(const i of r.poker.issues)rows.push([i.key,i.title,i.description,i.estimate,i.result?.votes?.map(v=>`${v.name}: ${v.value}`).join(' | ')||''])}return '\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')}
const staticFiles={'/':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/favicon.svg':['favicon.svg','image/svg+xml']};
const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
 try{const url=new URL(req.url,'http://local'),path=url.pathname,m=req.method;const origin=req.headers.origin;if(origin&&m!=='GET'&&origin!==`http://${req.headers.host}`&&origin!==`https://${req.headers.host}`)fail(403,'Origen no autorizado.');
 if(m==='GET'&&staticFiles[path]){const [file,type]=staticFiles[path];res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'});return res.end(readFileSync(join(root,'public',file)))}
 if(m==='GET'&&path==='/api/health')return json(res,200,{ok:true,version:'0.1.0'});
 if(m==='POST'&&path==='/api/admin/login'){rate(req,'login',8,60000);const b=await body(req);if(typeof b.key!=='string'||!equal(b.key,adminKey))fail(401,'Clave incorrecta.');const t=random();admins.set(t,Date.now()+24*3600000);return json(res,200,{token:t})}
 if(m==='POST'&&path==='/api/admin/logout'){const t=admin(req);admins.delete(t);for(const l of streams.values())for(const s of l)if(s.token===t)s.res.end();return json(res,200,{ok:true})}
 if(path==='/api/rooms'&&m==='GET'){admin(req);return json(res,200,{rooms:db.rooms.map(roomSummary).reverse()})}
 if(path==='/api/rooms'&&m==='POST'){admin(req);const b=await body(req);if(!['retro','poker'].includes(b.type))fail(400,'Tipo de sesión inválido.');if(db.rooms.length>=1000)fail(409,'Límite de salas.');const r={id:random(9),code:random(12),type:b.type,title:str(b.title,100),squad:str(b.squad,80),sprint:str(b.sprint||'',50,false),facilitator:str(b.facilitator||'Facilitador',60),createdAt:new Date().toISOString(),closed:false,people:[],timer:null};
 if(b.type==='retro'){const votes=Number(b.voteLimit||5);if(!Number.isInteger(votes)||votes<1||votes>20)fail(400,'Votos: 1 a 20.');Object.assign(r,{columns:(templates[b.template]||templates.classic).map((name,i)=>({id:'c'+i,name,color:['mint','peach','sky','lavender'][i]})),phase:'write',anonymous:b.anonymous!==false,hideNotes:b.hideNotes!==false,voteLimit:votes,notes:[],actions:[]})}else{let scale=Array.isArray(b.scale)?[...new Set(b.scale.map(x=>str(x,8)))]:defaultScale;if(scale.length<2||scale.length>20||!scale.some(x=>/^\d+(\.\d+)?$/.test(x)))fail(400,'Escala: 2-20 cartas y al menos un valor numérico.');Object.assign(r,{scale,poker:{issues:[],activeId:null,revealed:false,votes:{},round:0}})}db.rooms.push(r);save();return json(res,201,{id:r.id})}
 const match=path.match(/^\/api\/rooms\/([\w-]+)(?:\/(join|state|events|action|export|delete|reopen))?$/);if(!match)fail(404,'Ruta no encontrada.');const r=roomBy(match[1]),route=match[2];
 if(m==='POST'&&route==='join'){rate(req,'join',40,60000);const b=await body(req);if(!equal(b.code||'',r.code))fail(403,'Enlace o código de acceso incorrecto.');if(r.closed)fail(409,'La sala está cerrada.');if(r.people.length>=80)fail(409,'Se alcanzó el límite de participantes.');const name=str(b.name,60);const t=random(),p={id:random(8),name,tokenHash:digest(t)};r.people.push(p);persist(r);return json(res,200,{token:t,id:r.id})}
 const v=auth(req,r);
 if(m==='GET'&&route==='state')return json(res,200,state(r,v));
 if(m==='GET'&&route==='events'){res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();let list=streams.get(r.id);if(!list){list=new Set();streams.set(r.id,list)}if(list.size>150){res.end();return}const s={res,viewer:v,token:token(req),expires:v.host?admins.get(token(req)):null};list.add(s);broadcast(r);const keep=setInterval(()=>res.write(': heartbeat\n\n'),15000);res.on('close',()=>{clearInterval(keep);list.delete(s);if(!list.size)streams.delete(r.id);broadcast(r)});return}
 if(m==='POST'&&route==='action'){const b=await body(req);mutate(r,v,b);persist(r);return json(res,200,state(r,v))}
 if(m==='POST'&&route==='reopen'){onlyHost(v);r.closed=false;persist(r);return json(res,200,state(r,v))}
 if(m==='POST'&&route==='delete'){onlyHost(v);if(!r.closed)fail(409,'Cierra la sala antes de eliminarla.');for(const s of streams.get(r.id)||[])s.res.end();db.rooms=db.rooms.filter(x=>x.id!==r.id);save();return json(res,200,{ok:true})}
 if(m==='GET'&&route==='export'){onlyHost(v);res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="agile-${r.type}-${r.id}.csv"`,'Cache-Control':'no-store'});return res.end(csv(r))}
 fail(404,'Ruta no encontrada.');
 }catch(e){if(!res.headersSent){json(res,e.status||500,{error:e.status?e.message:'Error interno del servidor.'})}else res.end();if(!e.status)console.error(e)}});
setInterval(()=>{const now=Date.now();for(const [k,v] of attempts)if(now-v.since>60000)attempts.delete(k);for(const [k,exp] of admins)if(exp<now)admins.delete(k)},60000).unref();
server.listen(port,host,()=>{const address=server.address();console.log(`\n  Agile Workspace v0.1.0  |  http://${host}:${address.port}\n  Clave del facilitador: ${adminKey}\n  Datos: ${dataDir}\n  No compartas la clave administrativa. Ctrl+C para detener.\n`)});
