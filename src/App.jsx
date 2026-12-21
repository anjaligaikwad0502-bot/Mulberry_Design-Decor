// Extracted React/Babel application code from the supplied HTML.
// All images now come from the Google Drive photo layer below (no demo images).
// This is the original browser-global version; it expects React, ReactDOM,
// Three.js, and declarations from ./legacy-data.js to be loaded globally.

const {useState,useEffect,useRef}=React;
// Tiny event bus: screens report what the client is doing; the assistant listens (all in the browser).
const MB={pkg:null};
const track=(k,v)=>{MB[k]=v;try{window.dispatchEvent(new Event('mb-track'))}catch(e){}};
// ======================================================================
// Google Drive photo layer
// Everything below replaces the old base64 demo images (the old embedded demo-photo arrays).
// Photos come from GET {API}/api/photos and are rendered from `thumbnailLink`.
// ======================================================================

// Keywords used to map a Drive photo to a wedding function. They are matched
// against (in order): photo.category, each folder in photo.folderPath
// (deepest first), then photo.name. Add your own folder names here if needed.
const FN_ALIASES={
 'Simant Pujan':['simant','simantpujan'],
 Engagement:['engagement','ring ceremony','sagai','sagan','betrothal','nischay'],
 Haldi:['haldi','haldee','pithi','ubtan','holud'],
 Mehndi:['mehndi','mehendi','mehandi','henna'],
 Roka:['roka','thaka','tilak'],
 Sangeet:['sangeet','sangit','garba','dandiya','dholki','jaggo'],
 'After Party':['after party','afterparty','cocktail','pool party'],
 Vidhi:['vidhi','mandap','phera','pheras','saptapadi','kanyadaan','wedding ceremony','muhurat','muhurtham','nikah'],
 Varmala:['varmala','jaimala','jaymala','jai mala','milni'],
 Reception:['reception','walima'],
 Mangalashtak:['mangalashtak','mangalashtaka','mangal ashtak']
};
// Decoration-style keywords (same matching rules as above).
const STYLE_ALIASES={
 Traditional:['traditional','classic','heritage','haveli','rajwada','ethnic'],
 Floral:['floral','flower','rose','orchid','marigold','blossom','genda','petal'],
 Modern:['modern','minimal','neon','geometric','boho'],
 Luxury:['luxury','luxe','royal','grand','crystal','chandelier','ivory','opulent'],
 Contemporary:['contemporary','gold frame','gold metal','metal frame']
};
// When a function has no photos of its own, borrow from these related ones.
const FN_FALLBACK={
 'Simant Pujan':['Haldi','Engagement','Vidhi'],Engagement:['Roka','Reception','Varmala'],
 Haldi:['Mehndi','Simant Pujan'],Mehndi:['Haldi','Sangeet'],Roka:['Engagement','Simant Pujan'],
 Sangeet:['After Party','Mehndi','Reception'],'After Party':['Sangeet','Reception'],
 Vidhi:['Mangalashtak','Varmala','Reception'],Varmala:['Vidhi','Reception','Mangalashtak'],
 Reception:['Engagement','Sangeet','Varmala'],Mangalashtak:['Vidhi','Varmala','Reception']
};
const FUNCTION_PHOTO_FOLDERS={
 Engagement:['Stage decore 1','Stage decor 1'],
 Reception:['Stage decore 1','Stage decor 1'],
 Mangalashtak:['Mandap']
};
const EXTRA_DECOR_SECTIONS=[
 {id:'centrepiece',label:'Centrepiece',folders:['Centrepiece']},
 {id:'entrance-arch',label:'Entrance arch',folders:['Entrance arch']},
 {id:'floral-chadar',label:'Floral Chadar',folders:['Floral Chadar']},
 {id:'photobooth',label:'Photobooth & Hospidesk',folders:['Photobooth & Hospidesk']},
 {id:'props-arrangements',label:'Props Arrangements',folders:['Props Arrangements']},
 {id:'welcome-board',label:'Welcome Board',folders:['Welcome Boards','Welcome Board']},
 {id:'sofa-stage',label:'Sofa with Stage',folders:['Small sofa with stage decor','Sofa with Stage']}
];
const AFTER_PARTY_STYLE_PHOTOS={
 Traditional:['01','03','13'],
 Floral:['02','05','08'],
 Modern:['09','10','15'],
 Luxury:['01','06','12','14'],
 Contemporary:['04','07','11']
};
const localAfterPartyPhotos=()=>Array.from({length:15},(_,index)=>{
 const number=String(index+1).padStart(2,'0');
 return {
  id:'local-after-party-'+number,
  name:'After Party '+number,
  category:'After Party',
  folderPath:'After Party',
  thumbnailLink:'assets/after-party/after-party-'+number+'.webp',
  mimeType:'image/webp'
 };
});
// Fixed visual previews for Mandap photos that have no style labels in Drive.
const MANGALASHTAK_STYLE_PHOTOS={
 Traditional:['1uVH9jgd5umhbg8LN7A_1aACCq62Ze3fm','19l5MOdIuRiTlfCIQMSId_kTSYNPRI9_s','19kzGnm14reXgYaJwYdV7eoUKzNFVbbdh'],
 Floral:['1yixKznOFlzFkMyptEqjax6B3Qz2pFibv','1Yh54B2xpiVbBByOsyQ5IAqs6b9VeoLh3','19FiY31nP6AmV79PIjBMiA0QOeYKA_Xg0'],
 Modern:['1I5AifJFpHWDH3T2QnbszON37zlj-Eghh','1VTy8IQFGZyJ588rJlOzOorobfdxwvla9'],
 Luxury:['1c44C2STg_CxoqfaXwOI5HSCEfrIeH1w2','1GMtqT1EDQdKga8XIckFpf-awbgdTsjTS','1HW4WnJdaAndwrk7ruyKJI2o0NXJvYqaf'],
 Contemporary:['1elD5nFuRJ5abqZtGfQSTrmQxHbTTmBMv','1iY5MMjElMN01LUqK559dowhf7MB4V7SX','1WCJsPg8DElxwLv0gEaJKT4Tuov_jvmnE']
};

const hashStr=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const normTxt=s=>String(s==null?'':s).toLowerCase().replace(/\.[a-z0-9]{2,4}$/,'').replace(/[^a-z0-9]+/g,' ').trim();
const matchKey=(text,table)=>{const t=' '+normTxt(text)+' ';let best=null,bl=0;for(const k in table){for(const a of table[k]){if(a.length>bl&&t.includes(' '+a)){best=k;bl=a.length}}}return best};
const detectIn=(p,table)=>{
 let r=matchKey(p.category,table);if(r)return r;
 const segs=String(p.folderPath||'').split(/[\\/>|]+/).reverse();
 for(const s of segs){r=matchKey(s,table);if(r)return r}
 return matchKey(p.name,table)};
const detectStyle=p=>{
 const segs=String(p.folderPath||'').split(/[\\/>|]+/).reverse();
 for(const s of segs){const style=matchKey(s,STYLE_ALIASES);if(style)return style}
 return matchKey(p.category,STYLE_ALIASES)||matchKey(p.name,STYLE_ALIASES);
};
const matchesFunction=(p,f)=>{
 const aliases=FN_ALIASES[f]||[f],parts=[p.category,...String(p.folderPath||'').split(/[\\/>|]+/),p.name];
 return aliases.some(alias=>{const key=normTxt(alias);return parts.some(part=>(' '+normTxt(part)+' ').includes(' '+key+' '))});
};
const functionMatchRank=(p,f)=>{
 const aliases=FN_ALIASES[f]||[f],matches=part=>aliases.some(alias=>(' '+normTxt(part)+' ').includes(' '+normTxt(alias)+' '));
 if(matches(p.category))return 0;
 if(String(p.folderPath||'').split(/[\\/>|]+/).some(matches))return 1;
 return 2;
};
// The same photo saved twice (another folder, "copy", "(1)") has the same name + size.
const photoKey=p=>p.name?normTxt(String(p.name).replace(/\s*\(\d+\)|[\s_-]*copy\b/ig,''))+'|'+(p.size||''):String(p.id);
// Real photographs only: not PNG/GIF files or screenshots / social-media saves.
const photoGood=p=>!/png|gif|bmp/i.test(p.mimeType||'')&&!/screen\s?shot|instagram|whatsapp|snapchat|fb[_-]?img|img-\d{8}-wa/i.test(String(p.name||''));
// Photos from the same shoot look alike. Group by folder + capture time (or file-number run) so we can spread picks.
const photoCluster=p=>{const f=String(p.folderPath||p.category||'');
 const m=String(p.time||'').match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})/);
 if(m)return f+'|'+m[1]+m[2]+m[3]+m[4]+(+m[5]<30?'a':'b');
 const n=String(p.name||'').match(/^(.*?)(\d{3,})\D*$/);return f+'|'+(n?n[1]+Math.floor(+n[2]/25):normTxt(p.name||p.id))};
// Best first: hand-picked (window.MULBERRY_FEATURED), then the sharpest (largest) files.
const photoRank=a=>{const PIN=(window.MULBERRY_FEATURED||[]).map(x=>String(x).toLowerCase()).filter(Boolean);
 const pin=p=>PIN.some(x=>x===String(p.id).toLowerCase()||String(p.name||'').toLowerCase().includes(x));
 const g=a.filter(p=>pin(p)||photoGood(p));return [...(g.length?g:a)].sort((x,y)=>((pin(y)?1e15:0)+(Number(y.size)||0))-((pin(x)?1e15:0)+(Number(x.size)||0)))};
// take(list): the best photo not used yet, preferring a look (shoot) not used yet. strict = never reuse.
function makePicker(){const used=new Set(),seen=new Set(),isUsed=p=>used.has(p.id)||used.has(photoKey(p));
 const take=(arr,r=0,strict=false)=>{const a=photoRank((arr||[]).filter(p=>p&&p.id!=null&&p.thumbnailLink)),fresh=a.filter(p=>!isUsed(p)),diff=fresh.filter(p=>!seen.has(photoCluster(p)));
  const p=diff[r]||diff[0]||fresh[r]||fresh[0]||(strict?null:a[0])||null;
  if(p){used.add(p.id);used.add(photoKey(p));seen.add(photoCluster(p))}return p};
 return {take,isUsed}}

// Prefer the authenticated, resized backend thumbnail; Google thumbnail links may be
// private and otherwise make the browser wait through several failing requests.
function photoSrcs(p,w){const raw=p&&p.thumbnailLink;if(!raw)return [];if(String(p.id).startsWith('local-after-party-'))return [raw];const big=String(raw).replace(/=s\d+(?:-c)?$/i,'=s'+w);
 const proxy=(window.MULBERRY_API_URL||'http://localhost:5000')+'/api/photos/'+encodeURIComponent(p.id)+'/thumb?s='+w;
 return [proxy,...(big!==raw?[big,raw]:[raw])]}
// CSS background with a gradient underneath, so a failed image never leaves a blank/invisible area.
const bgImg=(p,w,c)=>{const g='linear-gradient(135deg,'+((c&&c[0])||'#2f5d46')+','+((c&&c[1])||'#c9a24b')+')';const s=p&&photoSrcs(p,w)[0];return s?'url("'+s+'"),'+g:g};

function makeLib(raw,loading,error,reload){
 const all=(Array.isArray(raw)?raw:[]).filter(p=>p&&p.id&&typeof p.thumbnailLink==='string'&&p.thumbnailLink&&(!p.mimeType||/^image\//.test(p.mimeType)))
  .sort((a,b)=>hashStr(String(a.id))-hashStr(String(b.id))||String(a.id).localeCompare(String(b.id)));
 const byId=new Map(),fnOf=new Map(),byFn={},byLabel={};
 for(const p of all){const id=String(p.id),f=detectIn(p,FN_ALIASES);byId.set(id,p);
  const lab=f||String(p.category||'').trim()||'Other';(byLabel[lab]=byLabel[lab]||[]).push(p);
  if(f){fnOf.set(id,f);(byFn[f]=byFn[f]||[]).push(p)}}
 const cache={},memo=(k,fn)=>k in cache?cache[k]:(cache[k]=fn());
 const uniq=a=>{const s=new Set();return a.filter(p=>p&&!s.has(p.id)&&s.add(p.id))};
 const own=f=>byFn[f]||[];
 const pool=f=>memo('p|'+f,()=>{
  const c=uniq([...own(f),...(FN_FALLBACK[f]||[]).flatMap(own)]);
  const functionSpecific=f==='Mangalashtak'?functionPhotos(f):[];
  return functionSpecific.length?functionSpecific:c.length?c:all
 });
 const styleOf=detectStyle;
 const decorPhotos=sectionId=>memo('decor|'+sectionId,()=>{
  const section=EXTRA_DECOR_SECTIONS.find(item=>item.id===sectionId);
  if(!section)return [];
  const folderNames=section.folders.map(normTxt);
  return photoRank(all.filter(p=>
   p.mimeType&&/^image\//.test(p.mimeType)&&
   [p.category,...String(p.folderPath||'').split(/[\\/>|]+/)]
    .some(part=>folderNames.includes(normTxt(part)))
  ));
 });
 const functionPhotos=f=>memo('fn|'+f,()=>{
  const folders=FUNCTION_PHOTO_FOLDERS[f]||[];
  const inRequestedFolder=p=>folders.some(name=>
   [p.category,...String(p.folderPath||'').split(/[\\/>|]+/)].some(part=>normTxt(part)===normTxt(name)));
  const folderPhotos=folders.length?all.filter(p=>photoGood(p)&&inRequestedFolder(p)):[];
  const ranked=photoRank(folderPhotos.length?folderPhotos:all.filter(p=>photoGood(p)&&matchesFunction(p,f)));
  return ranked.sort((a,b)=>functionMatchRank(a,f)-functionMatchRank(b,f));
 });
 const functionPhotoKeys=f=>functionPhotos(f).map(p=>String(p.id));
 // Show only photos whose Drive labels match both the function and selected style.
 const keys=(f,st)=>memo('k|'+f+'|'+st,()=>{
  const photos=functionPhotos(f);
  const fixedIds=f==='Mangalashtak'?MANGALASHTAK_STYLE_PHOTOS[st]:null;
  const afterPartyIds=f==='After Party'?AFTER_PARTY_STYLE_PHOTOS[st]:null;
  const styled=fixedIds?fixedIds.map(id=>photos.find(p=>String(p.id)===id)).filter(Boolean):
   afterPartyIds?afterPartyIds.map(number=>photos.find(p=>String(p.id)==='local-after-party-'+number)).filter(Boolean):
   photos.filter(p=>styleOf(p)===st);
  return uniq(styled).slice(0,150).map(p=>String(p.id))});
 return {
  all,loading,error,reload,
  missing:all.length?Object.keys(FN_ALIASES).filter(f=>!own(f).length&&!functionPhotos(f).length):[],
  categories:Object.keys(byLabel).map(n=>({name:n,count:byLabel[n].length})).sort((a,b)=>b.count-a.count),
  byLabel:l=>byLabel[l]||[],
  functionPhotos,
  decorPhotos,
  functionPhotoKeys,
  label:p=>fnOf.get(String(p.id))||String(p.category||'').trim()||'Wedding',
  get:k=>{if(k==null||!all.length)return null;if(typeof k==='number')return all[Math.abs(k)%all.length];return byId.get(String(k))||null},
  keys,
  styleImgs:(st,f)=>keys(f||'Reception',st).slice(0,3).map(id=>byId.get(id)).filter(Boolean),
  cover:(f,i=0)=>{const a=pool(f);return a.length?a[i%a.length]:null},
  pool:f=>pool(f),
  // Give each function a distinct cover from its own matched Drive photos.
  uniqueCovers:fns=>memo('u|'+fns.join('|'),()=>{
   const P=makePicker(),out={};
   fns.forEach(f=>{const p=P.take(functionPhotos(f),0,true);if(p)out[f]=p});
   return out}),
  mix:(fns,off=0)=>{const used=new Set();return fns.map(f=>{const a=pool(f);const p=a.slice(off).concat(a.slice(0,off)).find(x=>!used.has(x.id))||null;if(p)used.add(p.id);return p})},
  diverse:n=>memo('d|'+n,()=>{const labs=Object.keys(byLabel),idx={},out=[];let live=true;while(out.length<n&&live){live=false;for(const l of labs){const a=byLabel[l],i=idx[l]||0;if(i<a.length){out.push(a[i]);idx[l]=i+1;live=true;if(out.length>=n)break}}}return out})
 }}

const PhotoCtx=React.createContext(null);
const EMPTY_LIB=makeLib([],true,'',()=>{});
const usePhotos=()=>React.useContext(PhotoCtx)||EMPTY_LIB;

// <Pic p={photoObject}/> or <Pic k={photoId}/>. Shows a pulsing placeholder while
// the library loads, tries the resized backend thumbnail first, and falls back to
// Drive thumbnail links if the backend thumbnail is unavailable.
const Pic=({p,k,w=640,alt='',className='',style,loading='lazy',fetchPriority,...rest})=>{
 const lib=usePhotos(),isMongo=typeof k==='string'&&k.startsWith('mongo:'),mongoId=isMongo?k.slice(6):'',ph=p||(k!=null&&!isMongo?lib.get(k):null),id=isMongo?mongoId:ph?String(ph.id):'',urls=ph?photoSrcs(ph,w):[];
 const [bad,setBad]=useState({id:'',n:0}),n=bad.id===id?bad.n:0;
 const [visible,setVisible]=useState({id:'',ready:false}),imageRef=useRef(null),isVisible=visible.id===id&&visible.ready;
 useEffect(()=>{
  if(!id)return;
  if(loading==='eager'){setVisible({id,ready:true});return}
  const image=imageRef.current;
  if(!image)return;
  if(!('IntersectionObserver' in window)){setVisible({id,ready:true});return}
  const observer=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){setVisible({id,ready:true});observer.disconnect()}
  },{rootMargin:'200px'});
  observer.observe(image);
  return()=>observer.disconnect();
 },[id,loading]);
 if(isMongo){if(n)return <div role="img" aria-label={alt||'Photo unavailable'} className={className+' bg-stone-200'} style={style}/>;return <img ref={imageRef} src={isVisible?apiBase()+'/api/package-images/'+encodeURIComponent(mongoId)+'/file':undefined} alt={alt} loading={loading} fetchPriority={fetchPriority||(loading==='eager'?'high':'low')} decoding="async" onError={()=>setBad({id,n:n+1})} className={className+' bg-stone-200'} style={style} {...rest}/>}
 if(!ph||n>=urls.length)return <div role="img" aria-label={alt||'Photo unavailable'} title={ph?'Photo unavailable':undefined} className={className+' bg-stone-200 '+(!ph&&lib.loading?'animate-pulse':'')} style={style}/>;
 return <img ref={imageRef} src={isVisible?urls[n]:undefined} alt={alt} loading={loading} fetchPriority={fetchPriority||(loading==='eager'?'high':'low')} decoding="async" referrerPolicy="no-referrer" onError={()=>setBad({id,n:n+1})} className={className+' bg-stone-200'} style={style} {...rest}/>};

// ======================================================================
// Login + server API layer
//   Clients: name + email + password   Mulberry staff: username + password
// ======================================================================
const AUTH_KEY='mulberry-auth';
const apiBase=()=>window.MULBERRY_API_URL||'http://localhost:5000';
async function apiCall(path,{method='GET',body,token}={}){
 let r;try{r=await fetch(apiBase()+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined})}
 catch(error){if(error instanceof TypeError)throw new Error('Cannot reach the Mulberry server. Make sure the backend is running, then try again.');throw error}
 let data=null;try{data=await r.json()}catch(e){}
 if(!r.ok||(data&&data.success===false)){const err=new Error((data&&data.message)||'Request failed ('+r.status+')');err.status=r.status;throw err}
 return data}
const AuthCtx=React.createContext({auth:null,api:async()=>{throw new Error('Please log in')},logout:()=>{}});
const useAuth=()=>React.useContext(AuthCtx);

const LoginShell=({title,sub,children})=><div className="max-w-md mx-auto"><div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6"><h2 className="serif text-3xl text-forest-900">{title}</h2><p className="text-sm text-stone-500 mt-1 mb-5">{sub}</p>{children}</div></div>;
const inputCls='w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-forest-800';
// Form checks: each returns '' when fine, otherwise the message to show the user
const phoneDigits=v=>{let d=String(v||'').replace(/\D/g,'');if(d.length===12&&d.startsWith('91'))d=d.slice(2);if(d.length===11&&d.startsWith('0'))d=d.slice(1);return d};
const phoneErr=v=>!String(v||'').trim()?'Enter your mobile number.':phoneDigits(v).length===10?'':'Mobile number must be exactly 10 digits.';
const emailErr=v=>{v=String(v||'').trim();return !v||/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?'':'Enter a valid email address, e.g. name@example.com.'};
const FieldMsg=({m})=>m?<span className="block text-xs text-red-600 mt-1" role="alert">{m}</span>:null;

function ClientLogin({onLogin,title='Client login',sub='Sign in to your account, or create one in a minute. Your enquiries are saved to it.',start='signin'}){
 const [m,setM]=useState(start),[name,setName]=useState(''),[email,setEmail]=useState(''),[pw,setPw]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[tch,setTch]=useState({});
 const up=m==='signup';
 const ne=up&&name.trim().length<2?'Enter your name.':'';
 const ee=!email.trim()?'Enter your email address.':emailErr(email);
 const pe=!pw?'Enter your password.':(up&&pw.length<8?'Password must be at least 8 characters.':'');
 const submit=async()=>{setTch({name:1,email:1,pw:1});if(ne||ee||pe){setErr('');return}
  setBusy(true);setErr('');
  try{const r=await apiCall('/api/auth/client/'+(up?'signup':'login'),{method:'POST',body:up?{name:name.trim(),email:email.trim(),password:pw}:{email:email.trim(),password:pw}});onLogin({token:r.token,...r.user})}
  catch(e){setErr(e.message)}setBusy(false)};
 const sw=x=>{setM(x);setErr('');setTch({})};
 const touch=k=>()=>setTch(t=>({...t,[k]:1}));
 return <LoginShell title={up?'Create your account':title} sub={up?'Just your name, email and a password. Next time, sign in with the same email and password.':sub}>
  <div className="flex gap-1 mb-4 bg-stone-100 rounded-full p-1 text-sm" role="tablist">{[['signin','Sign in'],['signup','Create account']].map(([k,l])=><button type="button" role="tab" aria-selected={m===k} key={k} onClick={()=>sw(k)} className={'flex-1 py-1.5 rounded-full transition '+(m===k?'bg-white shadow text-forest-900 font-medium':'text-stone-500')}>{l}</button>)}</div>
  <form noValidate onSubmit={e=>{e.preventDefault();if(!busy)submit()}}>
   {up&&<><label className="text-xs text-stone-500" htmlFor="ca-name">Your name</label>
   <input id="ca-name" className={inputCls+' mt-1 mb-1'} name="name" autoComplete="name" maxLength={80} value={name} onBlur={touch('name')} onChange={e=>setName(e.target.value)}/>
   <div className="mb-2">{tch.name&&<FieldMsg m={ne}/>}</div></>}
   <label className="text-xs text-stone-500" htmlFor="ca-email">Email address</label>
   <input id="ca-email" className={inputCls+' mt-1 mb-1'} type="email" name="email" autoComplete="username" inputMode="email" placeholder="name@example.com" maxLength={120} value={email} onBlur={touch('email')} onChange={e=>setEmail(e.target.value)}/>
   <div className="mb-2">{tch.email&&<FieldMsg m={ee}/>}</div>
   <label className="text-xs text-stone-500" htmlFor="ca-pw">Password{up?' (at least 8 characters)':''}</label>
   <div className="relative"><input id="ca-pw" className={inputCls+' mt-1 mb-1 pr-16'} type={show?'text':'password'} name="password" autoComplete={up?'new-password':'current-password'} maxLength={72} value={pw} onBlur={touch('pw')} onChange={e=>setPw(e.target.value)}/>
   <button type="button" onClick={()=>setShow(v=>!v)} className="absolute right-3 top-3 text-xs text-stone-500 underline" aria-label={show?'Hide password':'Show password'}>{show?'Hide':'Show'}</button></div>
   <div className="mb-3">{tch.pw&&<FieldMsg m={pe}/>}</div>
   <Btn p type="submit" disabled={busy} className="w-full">{busy?'Please wait…':(up?'Create account':'Sign in')}</Btn>
  </form>
  <p className="text-xs text-stone-500 mt-3 text-center">{up?'Already have an account? ':'New here? '}<button type="button" className="underline" onClick={()=>sw(up?'signin':'signup')}>{up?'Sign in':'Create an account'}</button></p>
  {err&&<p className="text-sm text-red-600 mt-3" role="alert">{err}</p>}
 </LoginShell>}

function StaffLogin({onLogin}){
 const [u,setU]=useState(''),[p,setP]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[showResetForm,setShowResetForm]=useState(false);
 const [resetSecret,setResetSecret]=useState(''),[newUsername,setNewUsername]=useState(''),[newPassword,setNewPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('');
 const [replaceAll,setReplaceAll]=useState(false),[resetBusy,setResetBusy]=useState(false),[resetErr,setResetErr]=useState(''),[resetSuccess,setResetSuccess]=useState('');
 const go=async()=>{setBusy(true);setErr('');setResetSuccess('');setShowResetForm(false);try{const r=await apiCall('/api/auth/staff/login',{method:'POST',body:{username:u,password:p}});onLogin({token:r.token,...r.user})}catch(e){setErr(e.message)}setBusy(false)};
 const reset=async e=>{e.preventDefault();setResetErr('');if(newPassword!==confirmPassword){setResetErr('The new passwords do not match.');return}if(!replaceAll){setResetErr('Confirm that all existing staff logins will be replaced.');return}
  setResetBusy(true);try{const r=await apiCall('/api/auth/staff/reset',{method:'POST',body:{resetSecret,username:newUsername,password:newPassword,replaceAll}});setU(newUsername.trim());setP('');setErr('');setShowResetForm(false);setResetSecret('');setNewUsername('');setNewPassword('');setConfirmPassword('');setReplaceAll(false);setResetSuccess(r.message)}
  catch(e){setResetErr(e.message)}finally{setResetBusy(false)}};
 return <LoginShell title="Mulberry team login" sub="For Mulberry staff only.">
  <form onSubmit={e=>{e.preventDefault();if(u&&p&&!busy)go()}}>
   <label className="text-xs text-stone-500" htmlFor="staff-username">Username</label>
   <input id="staff-username" name="username" className={inputCls+' mt-1 mb-3'} autoComplete="username" value={u} onChange={e=>setU(e.target.value)}/>
   <label className="text-xs text-stone-500" htmlFor="staff-password">Password</label>
   <input id="staff-password" name="password" className={inputCls+' mt-1 mb-3'} type="password" autoComplete="current-password" value={p} onChange={e=>setP(e.target.value)}/>
   <Btn p type="submit" disabled={busy||!u||!p} className="w-full">{busy?'Signing in…':'Sign in'}</Btn>
  </form>
  {resetSuccess&&<p className="text-sm text-green-700 mt-3" role="status">{resetSuccess}</p>}
  {err&&<div className="mt-3">
   <p className="text-sm text-red-600" role="alert">{err}</p>
   <button type="button" className="text-xs text-stone-600 underline mt-2" onClick={()=>{setShowResetForm(v=>!v);setResetErr('')}}>{showResetForm?'Cancel credential reset':'Need to set new staff credentials?'}</button>
   {showResetForm&&<form className="mt-3 p-3 rounded-lg bg-stone-50" onSubmit={reset}>
    <p className="text-xs text-stone-600 mb-3">Enter the server recovery secret and new credentials. This replaces all staff logins, and old staff sessions will stop working.</p>
    <label className="text-xs text-stone-500" htmlFor="staff-reset-secret">Recovery secret</label>
    <input id="staff-reset-secret" className={inputCls+' mt-1 mb-3'} type="password" autoComplete="off" required value={resetSecret} onChange={e=>setResetSecret(e.target.value)}/>
    <label className="text-xs text-stone-500" htmlFor="staff-new-username">New username</label>
    <input id="staff-new-username" className={inputCls+' mt-1 mb-3'} autoComplete="username" maxLength={80} required value={newUsername} onChange={e=>setNewUsername(e.target.value)}/>
    <label className="text-xs text-stone-500" htmlFor="staff-new-password">New password (at least 10 characters)</label>
    <input id="staff-new-password" className={inputCls+' mt-1 mb-3'} type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={newPassword} onChange={e=>setNewPassword(e.target.value)}/>
    <label className="text-xs text-stone-500" htmlFor="staff-confirm-password">Confirm new password</label>
    <input id="staff-confirm-password" className={inputCls+' mt-1 mb-3'} type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/>
    <label className="flex items-start gap-2 text-xs text-stone-600 mb-3">
     <input type="checkbox" className="mt-0.5" checked={replaceAll} onChange={e=>setReplaceAll(e.target.checked)}/>
     <span>I understand this will replace all existing staff accounts and invalidate their sessions.</span>
    </label>
    <button type="submit" disabled={resetBusy} className="w-full rounded-lg bg-forest-800 text-white px-3 py-2 text-sm disabled:opacity-50">{resetBusy?'Resetting credentials…':'Reset all staff credentials'}</button>
    {resetErr&&<p className="text-sm text-red-600 mt-2" role="alert">{resetErr}</p>}
   </form>}
  </div>}
 </LoginShell>}

// ===== Consultation booking =====
const DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmt12=t=>{const [h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM')};
const fmtLong=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const shiftMonth=(m,n)=>{const [y,mo]=m.split('-').map(Number),d=new Date(Date.UTC(y,mo-1+n,1));return d.toISOString().slice(0,7)};
const monthLabel=m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
const BLANK_AVAIL={days:[],start:'',end:'',slotMins:'',breakStart:'',breakEnd:'',minNoticeHours:'',maxAdvanceDays:'',blocked:[]};
const bkCls={Booked:'bg-green-100 text-green-800',Completed:'bg-stone-200 text-stone-700',Cancelled:'bg-red-100 text-red-700'};

function BookingPage({defaultName=''}){
 const {api}=useAuth();
 const [info,setInfo]=useState({today:'',month:'',days:{},maxAdvanceDays:60}),[date,setDate]=useState(''),[slots,setSlots]=useState([]),[time,setTime]=useState(''),[mode,setMode]=useState('Visit'),[name,setName]=useState(defaultName),[cphone,setCphone]=useState(''),[note,setNote]=useState(''),[mine,setMine]=useState([]),[busy,setBusy]=useState(false),[ok,setOk]=useState(''),[err,setErr]=useState(''),[last,setLast]=useState(null);
 const loadMonth=async m=>{try{const r=await api('/api/bookings/availability'+(m?'?month='+m:''));setInfo(r)}catch(e){setErr(e.message)}};
 const loadMine=async()=>{try{setMine((await api('/api/bookings')).data||[])}catch(e){}};
 const loadSlots=async d=>{try{setSlots((await api('/api/bookings/slots?date='+d)).slots||[])}catch(e){setErr(e.message)}};
 useEffect(()=>{loadMonth();loadMine()},[]);
 useEffect(()=>{if(!name&&defaultName)setName(defaultName)},[defaultName]);
 const pickDate=d=>{setDate(d);setTime('');setOk('');setErr('');loadSlots(d)};
 const book=async()=>{setBusy(true);setErr('');setOk('');try{const r=await api('/api/bookings',{method:'POST',body:{date,time,mode,name,phone:cphone.trim(),note}});setOk('Booked! Ref '+r.data.ref+' · '+fmtLong(r.data.date)+' at '+fmt12(r.data.time));setLast(r.data);setTime('');setNote('');loadMine();loadMonth(info.month);loadSlots(date)}catch(e){setErr(e.message);if(e.status===409||e.status===400){loadSlots(date);loadMonth(info.month)}}setBusy(false)};
 const cancel=async b=>{if(!confirm('Cancel your consultation on '+fmtLong(b.date)+' at '+fmt12(b.time)+'?'))return;try{await api('/api/bookings/'+b.id,{method:'PATCH',body:{status:'Cancelled'}});loadMine();loadMonth(info.month);if(date)loadSlots(date)}catch(e){setErr(e.message)}};
 const first=info.month?new Date(info.month+'-01T00:00:00Z').getUTCDay():0,count=info.month?new Date(Date.UTC(+info.month.slice(0,4),+info.month.slice(5),0)).getUTCDate():0;
 const cells=[...Array(first).fill(null),...Array.from({length:count},(_,i)=>info.month+'-'+String(i+1).padStart(2,'0'))];
 const canPrev=info.month&&info.month>info.today.slice(0,7),canNext=info.month&&shiftMonth(info.month,1)<=shiftMonth(info.today.slice(0,7),Math.ceil(info.maxAdvanceDays/28)+1);
 const upcoming=mine.filter(b=>b.status==='Booked'&&b.date>=info.today),past=mine.filter(b=>!(b.status==='Booked'&&b.date>=info.today));
 if(info.configured===false)return <div className="max-w-md mx-auto text-center"><h2 className="serif text-3xl text-forest-900">Book a consultation</h2><p className="text-sm text-stone-600 mt-3">Online consultation booking is not open yet. Please contact Mulberry directly and we will arrange a time with you.</p></div>;
 return <div className="max-w-4xl mx-auto">
  <h2 className="serif text-3xl text-forest-900">Book a consultation</h2>
  <p className="text-sm text-stone-500 mt-1 mb-5">Choose a day and time that suits you. Times are in Indian Standard Time.</p>
  <div className="grid md:grid-cols-2 gap-5">
   <div className="bg-white rounded-2xl border border-stone-200 p-4">
    <div className="flex items-center justify-between mb-3">
     <button type="button" disabled={!canPrev} onClick={()=>loadMonth(shiftMonth(info.month,-1))} className="w-8 h-8 rounded-full border border-stone-200 disabled:opacity-30" aria-label="Previous month">‹</button>
     <div className="font-medium">{info.month?monthLabel(info.month):'Loading…'}</div>
     <button type="button" disabled={!canNext} onClick={()=>loadMonth(shiftMonth(info.month,1))} className="w-8 h-8 rounded-full border border-stone-200 disabled:opacity-30" aria-label="Next month">›</button>
    </div>
    <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-stone-400 mb-1">{DOW.map(d=><div key={d}>{d}</div>)}</div>
    <div className="grid grid-cols-7 gap-1">{cells.map((d,i)=>{if(!d)return <div key={'e'+i}/>;const free=info.days[d],open=free>0,sel=d===date;return <button type="button" key={d} disabled={!open} onClick={()=>pickDate(d)} title={free===0?'Fully booked':free>0?free+' slots free':'Not available'} className={'h-10 rounded-lg text-sm transition '+(sel?'bg-forest-800 text-white':open?'bg-forest-50 hover:bg-forest-100 text-forest-900':free===0?'text-stone-300 line-through':'text-stone-300')}>{+d.slice(8)}</button>})}</div>
    <p className="text-[11px] text-stone-400 mt-3">Highlighted days have free slots.</p>
   </div>
   <div className="bg-white rounded-2xl border border-stone-200 p-4">
    {!date?<p className="text-sm text-stone-500">Select a day to see available times.</p>:<>
     <div className="font-medium mb-2">{fmtLong(date)}</div>
     {!slots.length&&<p className="text-sm text-stone-500">No times available on this day.</p>}
     <div className="grid grid-cols-3 gap-2 mb-4">{slots.map(s=><button type="button" key={s.time} disabled={!s.free} onClick={()=>{setTime(s.time);setOk('')}} className={'py-2 rounded-lg text-sm border transition '+(time===s.time?'bg-forest-800 text-white border-forest-800':s.free?'border-stone-200 hover:border-forest-800':'border-stone-100 text-stone-300 line-through')}>{fmt12(s.time)}</button>)}</div>
     {time&&<>
      <label className="text-xs text-stone-500">How would you like to meet?</label>
      <div className="flex gap-2 mt-1 mb-3">{[['Visit','At our studio'],['Call','Phone call'],['Video','Video call']].map(([k,l])=><button type="button" key={k} onClick={()=>setMode(k)} className={'flex-1 py-2 rounded-lg text-xs border '+(mode===k?'bg-forest-800 text-white border-forest-800':'border-stone-200')}>{l}</button>)}</div>
      <label className="text-xs text-stone-500">Your name</label>
      <input className={inputCls+' mt-1 mb-3'} value={name} onChange={e=>setName(e.target.value)} maxLength={80}/>
      <label className="text-xs text-stone-500">Mobile number (so we can reach you)</label>
      <input className={inputCls+' mt-1'} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={cphone} onChange={e=>setCphone(e.target.value)}/>
      <div className="mb-3">{cphone&&<FieldMsg m={phoneErr(cphone)}/>}</div>
      <label className="text-xs text-stone-500">Anything we should know? (optional)</label>
      <textarea className={inputCls+' mt-1 mb-3'} rows={2} maxLength={300} value={note} onChange={e=>setNote(e.target.value)}/>
      <Btn p disabled={busy||!name.trim()||!!phoneErr(cphone)} onClick={book} className="w-full">{busy?'Booking…':'Confirm '+fmt12(time)+' on '+fmtLong(date)}</Btn>
     </>}
    </>}
    {ok&&<p className="text-sm text-green-700 mt-3" role="status">{ok}</p>}
    {ok&&last&&<ChatBtn className="mt-3 w-full" text={'Hi Mulberry team, I have booked a consultation on '+fmtLong(last.date)+' at '+fmt12(last.time)+' (ref '+last.ref+').'}/>}
    {err&&<p className="text-sm text-red-600 mt-3" role="alert">{err}</p>}
   </div>
  </div>
  <h3 className="serif text-2xl mt-8 mb-2">My consultations</h3>
  {!mine.length&&<p className="text-sm text-stone-500">You have not booked a consultation yet.</p>}
  <div className="space-y-2">{[...upcoming,...past].map(b=><div key={b.id} className={'bg-white rounded-xl border border-stone-200 p-3 flex items-center justify-between gap-3 '+(upcoming.includes(b)?'':'opacity-60')}>
   <div><div className="font-medium text-sm">{fmtLong(b.date)} · {fmt12(b.time)}</div><div className="text-xs text-stone-500">{b.ref} · {b.mode==='Visit'?'At our studio':b.mode==='Call'?'Phone call':'Video call'}</div></div>
   <div className="flex items-center gap-2"><span className={'text-[11px] px-2 py-0.5 rounded-full '+bkCls[b.status]}>{b.status}</span>{upcoming.includes(b)&&<button type="button" className="text-xs underline text-stone-600" onClick={()=>cancel(b)}>Cancel</button>}</div>
  </div>)}</div>
 </div>}

function StaffBookings(){
 const {api}=useAuth();
 const [st,setSt]=useState(null),[cfg,setCfg]=useState(null),[list,setList]=useState([]),[today,setToday]=useState(''),[showPast,setShowPast]=useState(false),[msg,setMsg]=useState(''),[blk,setBlk]=useState('');
 const load=async()=>{try{const [a,b]=await Promise.all([api('/api/bookings/settings'),api('/api/bookings')]);setSt(a.settings||BLANK_AVAIL);setCfg(!!a.settings);setList(b.data||[]);setToday(b.today)}catch(e){setMsg(e.message)}};
 useEffect(()=>{load()},[]);
 const save=async()=>{setMsg('Saving…');try{const r=await api('/api/bookings/settings',{method:'PUT',body:st});setSt(r.settings);setCfg(true);setMsg('Availability saved')}catch(e){setMsg(e.message)}};
 const set=(k,v)=>setSt(s=>({...s,[k]:v}));
 const mark=async(b,status)=>{if(!confirm((status==='Cancelled'?'Cancel':'Mark as completed')+': '+b.name+' on '+fmtLong(b.date)+' at '+fmt12(b.time)+'?'))return;try{await api('/api/bookings/'+b.id,{method:'PATCH',body:{status}});load()}catch(e){setMsg(e.message)}};
 if(!st)return <p className="text-sm text-stone-500">{msg||'Loading…'}</p>;
 const rows=list.filter(b=>showPast?true:(b.status==='Booked'&&b.date>=today));
 return <div className="grid lg:grid-cols-3 gap-5">
  <div className="lg:col-span-2">
   <div className="flex items-center justify-between mb-2"><h3 className="serif text-2xl">Consultations</h3><label className="text-xs text-stone-500 flex items-center gap-1"><input type="checkbox" checked={showPast} onChange={e=>setShowPast(e.target.checked)}/> Show past and cancelled</label></div>
   {!rows.length&&<p className="text-sm text-stone-500">No consultations to show.</p>}
   <div className="space-y-2">{rows.map(b=><div key={b.id} className="bg-white rounded-xl border border-stone-200 p-3 flex items-start justify-between gap-3">
    <div className="min-w-0"><div className="font-medium text-sm">{fmtLong(b.date)} · {fmt12(b.time)} <span className={'ml-1 text-[11px] px-2 py-0.5 rounded-full '+bkCls[b.status]}>{b.status}</span></div>
     <div className="text-sm">{b.name} · <a className="underline" href={'tel:'+b.phone}>{b.phone}</a> <a className="ml-1 text-xs text-green-700 underline" target="_blank" rel="noopener noreferrer" href={waLink(b.phone,'Hello '+b.name+', this is Mulberry about your consultation on '+fmtLong(b.date)+' at '+fmt12(b.time)+' (ref '+b.ref+'). ')}>WhatsApp</a></div>
     <div className="text-[11px] text-stone-400">{b.whatsapp==='sent'?'✓ Confirmation WhatsApp sent':b.whatsapp==='failed'?'Confirmation WhatsApp failed':'Automatic WhatsApp not connected yet'}</div>
     <div className="text-xs text-stone-500">{b.ref} · {b.mode}{b.note?' · '+b.note:''}</div></div>
    {b.status==='Booked'&&<div className="flex gap-3 shrink-0 text-xs"><button type="button" className="underline text-green-700" onClick={()=>mark(b,'Completed')}>Done</button><button type="button" className="underline text-red-600" onClick={()=>mark(b,'Cancelled')}>Cancel</button></div>}
   </div>)}</div>
  </div>
  <div className="bg-white rounded-2xl border border-stone-200 p-4 h-fit">
   <h3 className="serif text-2xl mb-3">Availability</h3>
   {cfg===false&&<div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-2 mb-3">Not set up yet. Enter your real working days and hours, then save. Clients cannot book consultations until you do.</div>}
   <div className="text-xs text-stone-500 mb-1">Working days</div>
   <div className="flex gap-1 mb-3">{DOW.map((d,i)=><button type="button" key={d} onClick={()=>set('days',st.days.includes(i)?st.days.filter(x=>x!==i):[...st.days,i])} className={'flex-1 py-1.5 rounded text-[11px] border '+(st.days.includes(i)?'bg-forest-800 text-white border-forest-800':'border-stone-200 text-stone-500')}>{d}</button>)}</div>
   <div className="grid grid-cols-2 gap-2 mb-3">
    <div><label className="text-xs text-stone-500">Opens</label><input type="time" className={inputCls} value={st.start} onChange={e=>set('start',e.target.value)}/></div>
    <div><label className="text-xs text-stone-500">Closes</label><input type="time" className={inputCls} value={st.end} onChange={e=>set('end',e.target.value)}/></div>
    <div><label className="text-xs text-stone-500">Break from</label><input type="time" className={inputCls} value={st.breakStart} onChange={e=>set('breakStart',e.target.value)}/></div>
    <div><label className="text-xs text-stone-500">Break to</label><input type="time" className={inputCls} value={st.breakEnd} onChange={e=>set('breakEnd',e.target.value)}/></div>
    <div><label className="text-xs text-stone-500">Slot length</label><select className={inputCls} value={st.slotMins} onChange={e=>set('slotMins',e.target.value===''?'':+e.target.value)}><option value="">Select</option>{[30,45,60,90,120].map(m=><option key={m} value={m}>{m} min</option>)}</select></div>
    <div><label className="text-xs text-stone-500">Min. notice (hours)</label><input type="number" min="0" max="168" className={inputCls} value={st.minNoticeHours} onChange={e=>set('minNoticeHours',e.target.value===''?'':+e.target.value)}/></div>
    <div className="col-span-2"><label className="text-xs text-stone-500">Book up to (days ahead)</label><input type="number" min="1" max="365" className={inputCls} value={st.maxAdvanceDays} onChange={e=>set('maxAdvanceDays',e.target.value===''?'':+e.target.value)}/></div>
   </div>
   <div className="text-xs text-stone-500 mb-1">Days off (blocked dates)</div>
   <div className="flex gap-2 mb-2"><input type="date" className={inputCls} value={blk} onChange={e=>setBlk(e.target.value)}/><button type="button" className="px-3 rounded-lg border border-stone-300 text-sm" disabled={!blk} onClick={()=>{if(blk&&!st.blocked.includes(blk))set('blocked',[...st.blocked,blk].sort());setBlk('')}}>Add</button></div>
   <div className="flex flex-wrap gap-1 mb-3">{st.blocked.map(d=><span key={d} className="text-[11px] bg-stone-100 rounded-full px-2 py-0.5">{fmtLong(d)} <button type="button" aria-label="Remove" onClick={()=>set('blocked',st.blocked.filter(x=>x!==d))}>×</button></span>)}</div>
   <Btn p onClick={save} className="w-full">Save availability</Btn>
   {msg&&<p className="text-xs text-stone-500 mt-2" role="status">{msg}</p>}
  </div>
 </div>}

// If the saved price list has no item at all for a function, add the built-in ones so the cart buttons work.
const fillMissingThemes=T=>{const have=new Set(T.map(x=>x.fn)),used=new Set(T.map(x=>x.id));let next=Math.max(-1,...T.map(x=>+x.id||0))+1;const add=[];T0.forEach(x=>{if(!have.has(x.fn)){let id=x.id;if(used.has(id))id=next++;used.add(id);add.push({...x,id})}});return add.length?[...T,...add]:T};

// Click-to-chat WhatsApp link (works today, no WhatsApp Business account needed)
const waLink=(phone,text)=>{let d=String(phone||'').replace(/\D/g,'');if(d.length===10)d='91'+d;return 'https://wa.me/'+d+'?text='+encodeURIComponent(text)};
const chatLink=text=>{const n=String(window.MULBERRY_WHATSAPP||'').replace(/\D/g,'');return n?'https://wa.me/'+(n.length===10?'91'+n:n)+'?text='+encodeURIComponent(text):null};
const ChatBtn=({text,className=''})=>{const h=chatLink(text);return h?<a href={h} target="_blank" rel="noopener noreferrer" className={'inline-flex items-center justify-center gap-2 rounded-xl border border-green-600 text-green-700 hover:bg-green-50 text-sm font-medium px-4 py-2 transition '+className}>Chat with our planning team on WhatsApp</a>:null};
const thankYouText=(name,id)=>'Hello '+(name||'')+', thank you for planning your special day with Mulberry! We have received your enquiry '+id+'. Our team will connect with you soon so we can plan everything together.';

// ===== Mulberry dashboard (staff): enquiries by status, estimated value, popular styles =====
const OPEN_DONE=['Approved','Declined','Closed','Booked'];
function Bars({rows,fmt=v=>v,color='bg-forest-800'}){
 const max=Math.max(1,...rows.map(r=>r[1]));
 if(!rows.length||rows.every(r=>!r[1]))return <p className="text-sm text-stone-400">No data yet.</p>;
 return <div className="space-y-1.5">{rows.map(([l,v])=><div key={l} className="flex items-center gap-2 text-xs"><div className="w-28 shrink-0 truncate text-stone-600" title={l}>{l}</div><div className="flex-1 h-4 bg-stone-100 rounded-full overflow-hidden"><div className={'h-full rounded-full '+color} style={{width:(v/max*100)+'%',minWidth:v?'4px':0}}/></div><div className="w-20 text-right text-stone-700 tabular-nums">{fmt(v)}</div></div>)}</div>};
const Kpi=({label,value,sub})=><Card className="!p-4"><div className="text-xs text-stone-500">{label}</div><div className="serif text-3xl mt-1">{value}</div>{sub&&<div className="text-[11px] text-stone-400 mt-1">{sub}</div>}</Card>;
const topN=(m,n=6)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,n);

function StaffOverview({S}){
 const {api}=useAuth();
 const [range,setRange]=useState('all'),[bk,setBk]=useState(null),[ws,setWs]=useState(null);
 useEffect(()=>{api('/api/bookings').then(setBk).catch(()=>setBk({data:[],today:''}))},[]);
 useEffect(()=>{api('/api/wedding-bookings/stats').then(setWs).catch(()=>setWs(null))},[S.enq.length]);
 const days={all:null,'30':30,'90':90,'365':365}[range],now=Date.now();
 const list=S.enq.filter(e=>!days||!e.createdAt||now-new Date(e.createdAt).getTime()<=days*864e5);
 const val=e=>{try{return enqValue(e,S.T)||0}catch(err){return 0}};
 const total=list.length,approved=list.filter(e=>e.status==='Approved'),pipeline=list.filter(e=>!OPEN_DONE.includes(e.status));
 const sum=a=>a.reduce((t,e)=>t+val(e),0);
 const notViewed=list.filter(e=>e.status==='New'&&!e.viewedAt).length;
 const byStatus=[...ST,'Booked'].map(s=>[s,list.filter(e=>e.status===s).length]);
 // last 6 months (uses all enquiries, not the range filter)
 const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));return d.toISOString().slice(0,7)});
 const perMonth=months.map(m=>[monthLabel(m).replace(/ \d{4}$/,' ’'+m.slice(2,4)),S.enq.filter(e=>e.createdAt&&String(e.createdAt).slice(0,7)===m).length]);
 const styles={},fns={},venues={},cultures={},tiers={};
 list.forEach(e=>{if(e.kind==='package'&&e.tier)tiers[e.tier]=(tiers[e.tier]||0)+1;(e.fns||[]).forEach(f=>{fns[f]=(fns[f]||0)+1;const st=(e.req&&e.req[f]||{}).style;if(st)styles[st]=(styles[st]||0)+1});
  const v=(S.V.find(x=>x.id===e.venue)||{}).name;if(v)venues[v]=(venues[v]||0)+1;if(e.culture)cultures[e.culture]=(cultures[e.culture]||0)+1});
 const upcoming=bk?(bk.data||[]).filter(b=>b.status==='Booked'&&b.date>=bk.today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)):[];
 return <div className="space-y-5">
  <div className="flex items-center justify-between flex-wrap gap-2"><h3 className="serif text-2xl">Overview</h3>
   <select aria-label="Time period" className="border border-stone-300 rounded-lg px-3 py-1.5 text-sm bg-white" value={range} onChange={e=>setRange(e.target.value)}><option value="all">All time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option></select></div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
   <Kpi label="Enquiries" value={total} sub={notViewed?notViewed+' not viewed yet':'All viewed'}/>
   <Kpi label="Approved" value={approved.length} sub={total?Math.round(approved.length/total*100)+'% of enquiries':'—'}/>
   <Kpi label="Approved value" value={R(sum(approved))} sub="Estimated, from quotations"/>
   <Kpi label="Open pipeline" value={R(sum(pipeline))} sub={pipeline.length+' enquiries in progress'}/>
  </div>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
   <Kpi label="Total enquiries" value={ws?ws.totalEnquiries:'…'} sub="All time, counted in the database"/>
   <Kpi label="Total bookings" value={ws?ws.totalBookings:'…'} sub={ws?R(ws.bookedValue)+' confirmed quotations':'Confirmed wedding bookings'}/>
   <Kpi label="New enquiries" value={ws?(ws.byStatus.New||0):'…'}/>
   <Kpi label="In review" value={ws?(ws.byStatus['In Review']||0):'…'}/>
   <Kpi label="Quotes sent" value={ws?(ws.byStatus['Quote Sent']||0):'…'}/>
   <Kpi label="Approved" value={ws?(ws.byStatus.Approved||0):'…'} sub="Approved, not yet confirmed as a booking"/>
   <Kpi label="Pending" value={ws?ws.pending:'…'} sub="New + In review + Quote sent"/>
   <Kpi label="Declined / closed" value={ws?(ws.byStatus.Declined||0)+(ws.byStatus.Closed||0):'…'}/>
  </div>
  {!ws&&<p className="text-[11px] text-stone-400 -mt-3">Live figures could not be loaded; the cards below still work.</p>}
  <p className="text-[11px] text-stone-400 -mt-3">Values are quotation estimates. Online payments are not connected yet, so these are not money received.</p>
  {!total&&<Card className="text-stone-500 text-sm">No enquiries in this period yet.</Card>}
  <div className="grid md:grid-cols-2 gap-4">
   <Card><h4 className="font-semibold text-sm mb-3">Enquiries by status</h4><Bars rows={byStatus}/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Enquiries per month</h4><Bars rows={perMonth} color="bg-gold-500"/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Popular decoration styles</h4><Bars rows={topN(styles)}/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Popular functions</h4><Bars rows={topN(fns,8)}/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Package tiers chosen</h4><Bars rows={topN(tiers,3)} color="bg-gold-500"/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Popular venues</h4><Bars rows={topN(venues)}/></Card>
   <Card><h4 className="font-semibold text-sm mb-3">Cultures</h4><Bars rows={topN(cultures)}/></Card>
  </div>
  <Card><h4 className="font-semibold text-sm mb-3">Upcoming consultations{bk?' ('+upcoming.length+')':''}</h4>
   {!bk&&<p className="text-sm text-stone-400">Loading…</p>}
   {bk&&!upcoming.length&&<p className="text-sm text-stone-400">None booked.</p>}
   <div className="space-y-1.5">{upcoming.slice(0,5).map(b=><div key={b.id} className="text-sm flex justify-between gap-2"><span>{fmtLong(b.date)} · {fmt12(b.time)}</span><span className="text-stone-500 truncate">{b.name} · {b.mode}</span></div>)}</div>
  </Card>
 </div>}

// ======================================================================
// Décor packages (from the "Mulberry Decor Packages" price list)
// Prices are in rupees, GST as applicable. Order: [Premium, Elite, Royal].
// The server holds the same price list and recalculates the price itself.
// ======================================================================
const TIERS=['Premium','Elite','Royal'];
const INDIV=[
 {id:'hm',label:'Haldi/Mehendi',price:[60000,70000,90000]},
 {id:'sangeet',label:'Sangeet',price:[170000,190000,225000]},
 {id:'engagement',label:'Engagement',price:[150000,165000,190000]},
 {id:'vidhi',label:'Vidhi',price:[75000,90000,110000]},
 {id:'reception',label:'Reception',price:[200000,225000,255000]},
 {id:'vcr',label:'Vidhi cum Reception',price:[210000,235000,265000]}];
const COMBOS=[
 {id:'p1',fns:['hm','se','vcr'],price:[275000,299000,349000]},
 {id:'p2',fns:['hm','se','vidhi','reception'],price:[315000,359000,419000]},
 {id:'p3',fns:['se','vcr'],price:[249000,279000,325000]},
 {id:'p4',fns:['se','vidhi','reception'],price:[299000,344000,389000]}];

const hmBase=['Stage 20×12','Haldi / Mehendi décor','Entrance prop','Couple seating sofa','Urli','Sound system','Welcome board'];
const sgBase=['Stage 24×16','Sangeet décor','DJ console with operator','Genset','Entry arch','Welcome board with props'];
const vdCore=['Vidhi stage 12×12','2 Chaurang, 4 Paat, 6 Sankheda','2 Haar','Entry board with props','Sound system – instrumental','Akshata','Stage lights'];
const rcBase=['Reception stage décor','Entry board with props','Entry arch','LED lights for stage','Sound system – instrumental','Couple seating sofa'];
const INC={
 hm:{Premium:hmBase,Elite:[...hmBase,'Ambience décor'],Royal:['Stage 20×12','Haldi / Mehendi décor','Entrance props','Couple seating sofa','Urli','Sound system','Welcome board','Ambience décor','Chair sashay','Table overlay','Entrance arch','Centrepieces']},
 sangeet:{
  Premium:[sgBase[0],sgBase[1],'Sound system JBL – 2 base, 2 top',sgBase[2],sgBase[3],'Lights – 40 nos',sgBase[4],sgBase[5],'Couple seating sofa'],
  Elite:[sgBase[0],sgBase[1],'Sound system JBL – 2 base, 2 top',sgBase[2],sgBase[3],'Lights – 60 nos',sgBase[4],sgBase[5],'Couple seating sofa','Sharpy – 4 nos','Photobooth'],
  Royal:[sgBase[0],sgBase[1],'Sound system JBL VRX – 2 base, 6 top',sgBase[2],sgBase[3],'Lights – 80 nos',sgBase[4],sgBase[5],'Couple seating sofa with backdrop décor','Sharpy – 6 nos','Photobooth','Ambience lighting','Dry-ice entry']},
 engagement:{Premium:[],Elite:[],Royal:[]},
 vidhi:{Premium:[...vdCore,'Vidhi décor – type A'],Elite:[...vdCore,'Vidhi décor – type B'],Royal:[...vdCore,'Vidhi décor – type C']},
 reception:{
  Premium:['Stage for Reception 32×18',...rcBase],
  Elite:['Stage for Reception 32×18',...rcBase,'LED lights for ambience','Chair sashay'],
  Royal:['Stage for Reception 32×18',...rcBase,'LED lights for ambience','Fog entry','Photobooth','Chair sashay','Table overlay','Centre pieces']}};
// Engagement inclusions, in the order of the price list
INC.engagement.Premium=['Stage for engagement 24×16','Engagement stage décor','Entry board with props','2 Haar','LED lights for stage','Sound system – instrumental','2 Chaurang, 4 Paat','Entry arch','Couple seating sofa'];
INC.engagement.Elite=['Stage for engagement 24×16','Engagement stage décor','Entry board with props','2 Haar','LED lights for stage','Sound system – instrumental','2 Chaurang, 4 Paat, 4 Sankheda','Entry arch','Couple seating sofa','LED lights for ambience','Ring platter, pooja thali etc','Chair sashay'];
INC.engagement.Royal=['Stage for engagement 24×16','Engagement stage décor','Entry board with props','2 Haar','LED lights for stage','Sound system – instrumental','2 Chaurang, 4 Paat, 4 Sankheda','Entry arch','Couple seating sofa','LED lights for ambience','Ring platter, pooja thali etc','Chair sashay','Fog entry','Photobooth','Table overlay','Centre pieces'];

const PKG_TERMS=['40% advance payment to confirm the event. The balance is to be cleared 2 days before the event.','In case of cancellation of the event, the booking amount is non-refundable.','The above rates are not applicable for open venues.','GST as applicable.'];

const TIER_UI={
 Premium:{tag:'Elegant essentials',blurb:'A complete, beautifully styled setup for every function.',
  hi:['Stage, décor and sound for each function','Entry arch or board with props','Couple seating sofa'],
  dark:false,head:'bg-gradient-to-br from-forest-50 via-white to-forest-100',ink:'text-forest-900',chip:'bg-forest-100 text-forest-800',border:'border-forest-100',ring:'ring-forest-800',btn:'bg-forest-800 text-white hover:bg-forest-900'},
 Elite:{tag:'Added ambience & styling',blurb:'Everything in Premium, with extra lighting, styling and finishing touches.',
  hi:['Everything in Premium','Ambience décor and LED ambience lighting','Chair sashay, ring platter & photobooth (function-wise)'],
  dark:false,head:'bg-gradient-to-br from-amber-50 via-white to-amber-100',ink:'text-amber-900',chip:'bg-amber-100 text-amber-800',border:'border-gold-400/50',ring:'ring-gold-500',btn:'bg-gold-500 text-forest-950 hover:bg-gold-400',badge:'Popular'},
 Royal:{tag:'The full royal experience',blurb:'Everything in Elite, with grand entries, table styling and the biggest sound & light setups.',
  hi:['Everything in Elite','Fog and dry-ice entries','Table overlays and centrepieces','Largest lighting & sound (Sangeet: 80 lights, JBL VRX)'],
  dark:true,head:'bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800',ink:'text-white',chip:'bg-white/15 text-white',border:'border-forest-900',ring:'ring-gold-400',btn:'bg-gold-400 text-forest-950 hover:bg-gold-500',badge:'Most lavish'}};

const tIdx=t=>TIERS.indexOf(t);
const iPrice=(id,t)=>INDIV.find(x=>x.id===id).price[tIdx(t)];
const selIds=s=>s.mode==='package'?COMBOS.find(c=>c.id===s.comboId).fns.map(f=>f==='se'?s.se:f):s.indiv;
const selPrice=(s,t=s.tier)=>s.mode==='package'?COMBOS.find(c=>c.id===s.comboId).price[tIdx(t)]:s.indiv.reduce((a,id)=>a+iPrice(id,t),0);
const selSeparate=(s,t=s.tier)=>selIds(s).reduce((a,id)=>a+iPrice(id,t),0);
const fnLabel=id=>INDIV.find(x=>x.id===id).label;
const minPkg=t=>Math.min(...COMBOS.map(c=>c.price[tIdx(t)]));
const minIndiv=t=>Math.min(...INDIV.map(x=>x.price[tIdx(t)]));

const TierIcon=({t,className='w-7 h-7'})=>t==='Royal'
 ?<svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/><path d="M5 19h14"/></svg>
 :t==='Elite'
 ?<svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M6 3h12l4 6-10 12L2 9l4-6z"/><path d="M2 9h20M9 3l3 6 3-6M12 21L9 9m3 12l3-12"/></svg>
 :<svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3l2.2 5.3L20 9l-4.3 3.8L17 19l-5-3-5 3 1.3-6.2L4 9l5.8-.7L12 3z"/></svg>;
const Tick=({dark})=><svg viewBox="0 0 20 20" className={'w-4 h-4 shrink-0 mt-0.5 '+(dark?'text-gold-400':'text-forest-800')} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l4 4 8-9"/></svg>;

// ---------- "Package or Customize?" pop-up ----------
function PlanChooser({onClose,onPackage,onCustom}){
 useEffect(()=>{const k=e=>e.key==='Escape'&&onClose();document.addEventListener('keydown',k);return()=>document.removeEventListener('keydown',k)},[]);
 return ReactDOM.createPortal(<div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Choose how to plan" onClick={onClose}>
  <div className="pop relative w-[min(96vw,800px)] max-h-[92vh] overflow-auto rounded-3xl bg-[#fffaf0] border border-gold-400/40 shadow-2xl p-6 md:p-9" onClick={e=>e.stopPropagation()}>
   <button type="button" aria-label="Close" onClick={onClose} className="absolute top-3 right-4 text-3xl leading-none text-stone-400 hover:text-stone-700">×</button>
   <p className="text-center text-[11px] tracking-[.35em] text-gold-500 uppercase">Plan your celebration</p>
   <h3 className="serif text-3xl md:text-5xl text-center text-forest-900 mt-1">How would you like to plan?</h3>
   <p className="text-center text-stone-500 mt-2 text-sm md:text-base">Pick a ready-made décor package, or design your own plan step by step.</p>
   <div className="grid md:grid-cols-2 gap-4 mt-7">
    <button type="button" autoFocus onClick={onPackage} className="group text-left rounded-2xl p-6 bg-white border border-stone-200 hover:border-forest-800 hover:shadow-xl hover:-translate-y-1 transition duration-300">
     <span className="w-12 h-12 rounded-2xl bg-forest-800 text-white flex items-center justify-center"><svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 8h18v4H3zM5 12v8h14v-8M12 8v12M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z"/></svg></span>
     <h4 className="serif text-3xl mt-4 text-forest-900">Package</h4>
     <p className="text-sm text-stone-600 mt-1">Ready-made décor in <b>Premium</b>, <b>Elite</b> and <b>Royal</b>, with clear prices and full inclusions.</p>
     <div className="text-xs text-stone-400 mt-3">Packages from {R(minPkg('Premium'))} + GST</div>
     <span className="mt-4 inline-flex items-center gap-1 text-forest-800 font-medium">Explore packages <span className="group-hover:translate-x-1 transition">→</span></span>
    </button>
    <button type="button" onClick={onCustom} className="group text-left rounded-2xl p-6 bg-white border border-stone-200 hover:border-forest-800 hover:shadow-xl hover:-translate-y-1 transition duration-300">
     <span className="w-12 h-12 rounded-2xl bg-gold-500 text-forest-950 flex items-center justify-center"><svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></span>
     <h4 className="serif text-3xl mt-4 text-forest-900">Customize</h4>
     <p className="text-sm text-stone-600 mt-1">Choose your culture, functions, styles and venue. Get an instant estimate and shape every detail.</p>
     <div className="text-xs text-stone-400 mt-3">Step-by-step planner</div>
     <span className="mt-4 inline-flex items-center gap-1 text-forest-800 font-medium">Build my plan <span className="group-hover:translate-x-1 transition">→</span></span>
    </button>
   </div>
  </div></div>,document.body)}

// ---------- thank-you pop-up after a package enquiry ----------
function PkgThanks({info,onClose}){
 return ReactDOM.createPortal(<div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Enquiry received" onClick={onClose}>
  <div className="pop w-[min(94vw,440px)] rounded-3xl bg-white shadow-2xl p-6 text-center" onClick={e=>e.stopPropagation()}>
   <div className="mx-auto mb-3 w-14 h-14 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center text-2xl">✓</div>
   <h3 className="serif text-3xl text-forest-900">Thank you{info.name?', '+String(info.name).split(' ')[0]:''}!</h3>
   <p className="mt-2 text-stone-600">Thank you for planning your special day with us. Your enquiry <b>{info.id}</b> is with our team, and we will connect with you soon on <b>{info.phone}</b> to plan everything together.</p>
   <ChatBtn className="mt-4 w-full" text={'Hi Mulberry team, I am '+(info.name||'')+'. I just sent enquiry '+info.id+' ('+info.label+') and would like to discuss my plans.'}/>
   <Btn p className="mt-3 w-full" onClick={onClose}>Okay</Btn>
  </div></div>,document.body)}

const TierCard=({t,onPick})=>{const u=TIER_UI[t];
 return <button type="button" onClick={()=>onPick(t)} className={'group text-left rounded-3xl overflow-hidden shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition duration-300 border bg-white '+u.border}>
  <div className={'relative p-6 pb-7 '+u.head+' '+u.ink}>
   {u.badge&&<span className={'absolute top-4 right-4 text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full '+(u.dark?'bg-gold-400 text-forest-950':'bg-forest-800 text-white')}>{u.badge}</span>}
   <span className={'w-12 h-12 rounded-2xl flex items-center justify-center '+(u.dark?'bg-white/15 text-gold-400':'bg-white shadow text-forest-800')}><TierIcon t={t}/></span>
   <h3 className="serif text-4xl md:text-5xl mt-4">{t}</h3>
   <p className={'text-sm mt-1 '+(u.dark?'text-white/75':'text-stone-600')}>{u.tag}</p>
  </div>
  <div className="p-6">
   <div className="text-[11px] uppercase tracking-wider text-stone-400">Packages from</div>
   <div className="serif text-4xl text-forest-900">{R(minPkg(t))}<span className="text-xs font-sans text-stone-400 ml-1">+ GST</span></div>
   <div className="text-xs text-stone-500 mt-0.5">Single functions from {R(minIndiv(t))}</div>
   <p className="text-sm text-stone-600 mt-4">{u.blurb}</p>
   <ul className="mt-3 space-y-1.5">{u.hi.map(h=><li key={h} className="flex gap-2 text-sm text-stone-700"><Tick/>{h}</li>)}</ul>
   <span className={'mt-5 inline-flex items-center gap-1 rounded-full px-5 py-2.5 text-sm font-medium transition '+u.btn}>Choose {t} <span className="group-hover:translate-x-1 transition">→</span></span>
  </div></button>};

const IncludeBox=({id,tier})=>{
 return <div className="rounded-2xl border border-stone-200 bg-white p-4 md:p-5">
  <h4 className="serif text-2xl text-forest-900">{fnLabel(id)} <span className="text-xs font-sans text-stone-400">· {tier}</span></h4>
  {id==='vcr'?<p className="text-sm text-stone-500 mt-2">A combined Vidhi and Reception setup. Our team will share the detailed inclusions with your quotation.</p>
   :<ul className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1.5">{INC[id][tier].map(x=><li key={x} className="flex gap-2 text-sm text-stone-700"><Tick dark={false}/>{x}</li>)}</ul>}
 </div>};

// ---------- Package page ----------
function PackagePage({up,onLogin,goDrafts,goCustom,goBook,initialDraft,onDraftChange,canCompareDrafts}){
 const {auth,api}=useAuth();
 const [stage,setStage]=useState(initialDraft?.stage||'tiers'),[sel,setSel]=useState(initialDraft?.sel||{tier:'Premium',mode:'package',comboId:'p1',se:'sangeet',indiv:[]});
 const [f,setF]=useState(initialDraft?.f||{name:'',phone:'',email:'',date:'',culture:'',venueText:'',guests:'',notes:''}),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[done,setDone]=useState(null),[thanks,setThanks]=useState(false),[tch,setTch]=useState({});
 const [gallery,setGallery]=useState([]),[galleryLoading,setGalleryLoading]=useState(true),[galleryError,setGalleryError]=useState('');
 const [selectedGalleryIds,setSelectedGalleryIds]=useState(initialDraft?.selectedGalleryIds||[]),[upgradeImageIds,setUpgradeImageIds]=useState(initialDraft?.upgradeImageIds||[]),[galleryVisible,setGalleryVisible]=useState({});
 const [photoViewer,setPhotoViewer]=useState(null);
 useEffect(()=>{if(stage==='login'&&auth)setStage('quote')},[auth,stage]);
 useEffect(()=>{if(auth&&auth.role==='client')setF(x=>({...x,name:x.name||auth.name||'',email:x.email||auth.email||''}))},[auth]);
 useEffect(()=>{window.scrollTo({top:0,behavior:'smooth'})},[stage]);
 const ids=selIds(sel),price=selPrice(sel),sep=selSeparate(sel),save=sep-price,u=TIER_UI[sel.tier];
 const label=sel.mode==='package'?'Package '+sel.comboId.slice(1)+': '+ids.map(fnLabel).join(' + '):ids.map(fnLabel).join(' + ');
 const packageCode=sel.mode==='package'?sel.comboId:'all';
 useEffect(()=>{let live=true;setGalleryLoading(true);setGalleryError('');
  apiCall('/api/package-images?packageCode='+encodeURIComponent(packageCode)+'&tier='+encodeURIComponent(sel.tier))
   .then(r=>{if(live)setGallery(r.data||[])})
   .catch(e=>{if(live){setGalleryError(e.message);setGallery([])}})
   .finally(()=>{if(live)setGalleryLoading(false)});
  return()=>{live=false}
 },[packageCode,sel.tier]);
 const functionGallery=id=>gallery.filter(img=>img.functionId===id||(img.functionId==='se'&&(id==='sangeet'||id==='engagement')));
 const allowedImages=new Set(ids.flatMap(id=>functionGallery(id).map(img=>img.id)));
 const allowedUpgrades=new Set(ids.flatMap(id=>functionGallery(id).filter(img=>img.category==='customization').map(img=>img.id)));
 useEffect(()=>{if(galleryLoading)return;setSelectedGalleryIds(xs=>xs.filter(id=>allowedImages.has(id)));setUpgradeImageIds(xs=>xs.filter(id=>allowedUpgrades.has(id)))},[ids.join(','),gallery,galleryLoading]);
 const selectedGallery=selectedGalleryIds.map(id=>gallery.find(img=>img.id===id)).filter(Boolean);
 const selectedUpgrades=upgradeImageIds.map(id=>gallery.find(img=>img.id===id)).filter(img=>img&&img.category==='customization');
 const quoteTotal=price+selectedUpgrades.reduce((sum,img)=>sum+(+img.price||0),0);
 useEffect(()=>{
  if(stage==='tiers'||stage==='done')return;
  onDraftChange({stage,sel,f,selectedGalleryIds,upgradeImageIds,quote:{packagePrice:price,upgradeTotal:quoteTotal-price,total:quoteTotal}});
 },[stage,sel,f,selectedGalleryIds,upgradeImageIds,price,quoteTotal,ids.join(','),onDraftChange]);
 const toggleImage=(list,setList,id)=>setList(xs=>xs.includes(id)?xs.filter(x=>x!==id):[...xs,id]);
 const selectionPayload={tier:sel.tier,mode:sel.mode,comboId:sel.comboId,se:sel.se,indiv:sel.indiv};
 useEffect(()=>{track('pkg',{stage,tier:sel.tier,mode:sel.mode,ids,save:sel.mode==='package'?save:0})},[stage,sel.tier,sel.mode,sel.comboId,sel.se,ids.join()]);
 useEffect(()=>()=>track('pkg',null),[]);
 const togIndiv=id=>setSel(s=>{const has=s.indiv.includes(id);let a=has?s.indiv.filter(x=>x!==id):[...s.indiv,id];if(!has){if(id==='vcr')a=a.filter(x=>x!=='vidhi'&&x!=='reception');if(id==='vidhi'||id==='reception')a=a.filter(x=>x!=='vcr')}return{...s,indiv:a}});
 const start=()=>{if(ids.length)setStage(auth?'quote':'login')};
 const ok=f.name.trim()&&!phoneErr(f.phone)&&!emailErr(f.email)&&f.date&&f.culture;
 const submit=async()=>{setBusy(true);setErr('');try{
  const payload={kind:'package',sel:selectionPayload,selectedImageIds:selectedGallery.map(img=>img.id),upgradeImageIds:selectedUpgrades.map(img=>img.id),name:f.name.trim(),phone:f.phone.trim(),email:f.email.trim(),date:f.date,culture:f.culture,venueText:f.venueText.trim(),guests:f.guests?+f.guests:undefined,notes:f.notes.trim()};
  const r=await api('/api/enquiries',{method:'POST',body:{data:payload}});
  const id=r.data.appId,pkg=r.data.pkg;
  up(s=>({...s,enq:[{kind:'package',tier:pkg.tier,pkg,quote:r.data.quote,selectedImages:selectedGallery,upgrades:selectedUpgrades,selectedImageIds:payload.selectedImageIds,upgradeImageIds:payload.upgradeImageIds,pdfReference:r.data.pdfReference,name:f.name.trim(),phone:f.phone.trim(),email:f.email.trim(),date:f.date,culture:f.culture,venueText:f.venueText.trim(),guests:f.guests?+f.guests:undefined,notes:f.notes.trim(),fns:[],req:{},cart:[],venue:0,adj:0,disc:{t:'%',v:0},id,status:'New',createdAt:new Date().toISOString()},...s.enq]}));
  setDone({id,name:f.name,phone:f.phone,wa:r.data.whatsapp,waTeam:r.data.whatsappNotification,label:pkg.label});setThanks(true);setStage('done')
 }catch(e){setErr(e.message)}setBusy(false)};
 if(stage==='tiers')return <div className="max-w-6xl mx-auto">
  {canCompareDrafts&&<button type="button" className="text-sm text-stone-500 underline mb-3" onClick={goDrafts}>← My saved drafts</button>}
  <div className="text-center mb-8"><p className="text-[11px] tracking-[.35em] text-gold-500 uppercase">Décor packages</p><h2 className="serif text-4xl md:text-6xl text-forest-900 mt-1">Choose your package</h2><p className="text-stone-500 mt-2 max-w-xl mx-auto">Three tiers of thoughtfully designed décor with clear prices. Pick one to see exactly what is included and choose your functions.</p></div>
  <div className="grid md:grid-cols-3 gap-5">{TIERS.map(t=><TierCard key={t} t={t} onPick={t=>{setSel(s=>({...s,tier:t}));setStage('build')}}/>)}</div>
  <p className="text-center text-xs text-stone-400 mt-5">All prices are in rupees and GST is as applicable. Rates are not applicable for open venues.</p>
  <div className="mt-8"><div className="rounded-2xl bg-forest-800 text-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"><div><div className="serif text-2xl">Want something different?</div><p className="text-sm text-white/75 mt-1">Choose your own functions, styles and venue in our step-by-step planner.</p></div><button type="button" onClick={goCustom} className="self-start rounded-full bg-gold-400 text-forest-950 font-medium px-5 py-2 hover:bg-gold-500 transition">Customize my plan →</button></div></div>
 </div>;

 if(stage==='login')return <div className="max-w-md mx-auto"><button type="button" className="text-sm text-stone-500 underline mb-3" onClick={()=>setStage('build')}>← Back to my package</button><p className="text-sm text-stone-600 mb-3 text-center">Please sign in or create an account so we can save your enquiry and share updates with you.</p><ClientLogin onLogin={onLogin}/></div>;

 if(stage==='done')return <div className="max-w-xl mx-auto text-center"><Card><div className="mx-auto mb-3 w-14 h-14 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center text-2xl">✓</div><h2 className="serif text-3xl text-forest-900">Thank you for planning your special day with us</h2><p className="mt-3 text-stone-600">Your enquiry <b>{done&&done.id}</b> has been received. Our team will connect with you soon so we can plan everything together.</p><p className="mt-2 text-sm text-stone-500">You can follow its progress from the profile icon at the top right. Nothing is booked or paid until our team confirms it.</p><div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center"><ChatBtn text={'Hi Mulberry team, my enquiry ID is '+(done&&done.id)+'. I would like to discuss my plans.'}/><Btn p onClick={()=>{setDone(null);setStage('tiers')}}>Explore more packages</Btn><Btn onClick={goCustom}>Explore Customize</Btn>{canCompareDrafts&&<Btn onClick={goDrafts}>Choose between my drafts</Btn>}</div><button type="button" className="mt-3 text-sm underline text-stone-500" onClick={goBook}>Book a consultation</button></Card>{thanks&&done&&<PkgThanks info={done} onClose={()=>setThanks(false)}/>}</div>;

 if(stage==='quote')return <div className="max-w-4xl mx-auto">
  <button type="button" className="text-sm text-stone-500 underline mb-3" onClick={()=>setStage('build')}>← Back to customization</button>
  <Card><p className="text-[11px] tracking-[.3em] uppercase text-gold-500">Final quotation</p><h2 className="serif text-3xl text-forest-900 mt-1">{sel.tier} · {label}</h2>
   <div className="mt-5 space-y-3 text-sm">
    <div className="flex justify-between gap-3 border-b pb-2"><span>Package price</span><b>{R(price)}</b></div>
    <div><h3 className="font-semibold text-forest-900">Included functions and items</h3><div className="space-y-3 mt-2">{ids.map(id=><IncludeBox key={id} id={id} tier={sel.tier}/>)}</div></div>
    {selectedGallery.length>0&&<div><h3 className="font-semibold text-forest-900">Selected decor images</h3><ul className="mt-1 space-y-1">{selectedGallery.map(img=><li key={img.id}>{img.title} · {fnLabel(img.functionId==='se'?sel.se:img.functionId)}</li>)}</ul></div>}
    <div><h3 className="font-semibold text-forest-900">Paid upgrades</h3>{selectedUpgrades.length?<ul className="mt-1 space-y-1">{selectedUpgrades.map(img=><li key={img.id} className="flex justify-between gap-3"><span>{img.title}</span><b>{R(img.price)}</b></li>)}</ul>:<p className="text-stone-500 mt-1">No paid upgrades selected.</p>}</div>
    <div className="border-t pt-3 flex justify-between text-lg font-semibold"><span>Estimated total</span><span>{R(quoteTotal)} <small className="text-xs font-normal text-stone-500">+ GST as applicable</small></span></div>
   </div>
   <div className="mt-5 flex flex-wrap gap-2"><Btn p onClick={()=>setStage('form')}>Continue to enquiry details →</Btn></div>
   <div className="mt-5 border-t border-stone-100 pt-4"><p className="text-sm text-stone-600">Want to compare this with a fully customized plan?</p><div className="flex flex-wrap gap-2 mt-2"><Btn onClick={goCustom}>Explore Customize →</Btn>{canCompareDrafts&&<Btn onClick={goDrafts}>Choose between my drafts</Btn>}</div></div>
   <p className="text-xs text-stone-500 mt-3">Estimate only; GST is as applicable. Nothing is booked or paid until the Mulberry team confirms it.</p>
  </Card>
 </div>;

 if(stage==='form')return <div className="max-w-2xl mx-auto">
  <button type="button" className="text-sm text-stone-500 underline mb-3" onClick={()=>setStage('build')}>← Back to my package</button>
  <div className={'rounded-3xl p-5 mb-4 '+u.head+' '+u.ink+' border '+u.border}><div className="flex items-center gap-3"><span className={'w-10 h-10 rounded-xl flex items-center justify-center '+(u.dark?'bg-white/15 text-gold-400':'bg-white shadow text-forest-800')}><TierIcon t={sel.tier} className="w-6 h-6"/></span><div><div className="serif text-2xl">{sel.tier} · {R(quoteTotal)} <span className="text-xs font-sans opacity-70">+ GST</span></div><div className={'text-xs '+(u.dark?'text-white/75':'text-stone-600')}>{label} · {R(price)} package{selectedUpgrades.length?' + '+R(quoteTotal-price)+' upgrades':''}</div></div></div></div>
  <Card><h2 className="serif text-3xl text-forest-900 mb-1">Your details</h2><p className="text-sm text-stone-500 mb-4">We will contact you on this number to plan your event.</p>
   <div className="grid sm:grid-cols-2 gap-3">
    <label className="block text-sm"><span className="text-stone-600">Your name *</span><input className={inputCls+' mt-1'} value={f.name} maxLength={80} onChange={e=>setF({...f,name:e.target.value})}/></label>
    <label className="block text-sm"><span className="text-stone-600">Mobile number *</span><input className={inputCls+' mt-1'} type="tel" inputMode="tel" aria-invalid={!!tch.phone&&!!phoneErr(f.phone)} value={f.phone} onBlur={()=>setTch(t=>({...t,phone:1}))} onChange={e=>setF({...f,phone:e.target.value})}/>{tch.phone&&<FieldMsg m={phoneErr(f.phone)}/>}</label>
    <label className="block text-sm"><span className="text-stone-600">Email</span><input className={inputCls+' mt-1'} type="email" aria-invalid={!!tch.email&&!!emailErr(f.email)} value={f.email} onBlur={()=>setTch(t=>({...t,email:1}))} onChange={e=>setF({...f,email:e.target.value})}/>{tch.email&&<FieldMsg m={emailErr(f.email)}/>}</label>
    <label className="block text-sm"><span className="text-stone-600">Event date *</span><input className={inputCls+' mt-1'} type="date" min={new Date().toISOString().slice(0,10)} value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></label>
    <label className="block text-sm"><span className="text-stone-600">Culture / tradition *</span><select className={inputCls+' mt-1 bg-white'} value={f.culture} onChange={e=>setF({...f,culture:e.target.value})}><option value="">Select</option>{Object.keys(CU).map(c=><option key={c} value={c}>{c}</option>)}</select></label>
    <label className="block text-sm"><span className="text-stone-600">Approx. guests</span><input className={inputCls+' mt-1'} type="number" min="1" max="5000" value={f.guests} onChange={e=>setF({...f,guests:e.target.value})}/></label>
    <label className="block text-sm sm:col-span-2"><span className="text-stone-600">Venue or city (if decided)</span><input className={inputCls+' mt-1'} maxLength={120} value={f.venueText} onChange={e=>setF({...f,venueText:e.target.value})}/></label>
    <label className="block text-sm sm:col-span-2"><span className="text-stone-600">Anything we should know?</span><textarea className={inputCls+' mt-1'} rows={3} maxLength={500} value={f.notes} onChange={e=>setF({...f,notes:e.target.value})}/></label>
   </div>
   <div className="mt-4 rounded-xl bg-stone-50 border border-stone-200 p-3 text-sm"><div className="flex justify-between"><span>Package</span><b>{R(price)}</b></div>{selectedUpgrades.map(img=><div key={img.id} className="flex justify-between gap-2 text-stone-600"><span>{img.title}</span><span>{R(img.price)}</span></div>)}<div className="flex justify-between border-t mt-2 pt-2 font-semibold"><span>Estimated total + GST</span><span>{R(quoteTotal)}</span></div></div>
   <div className="flex gap-2 mt-4 flex-wrap"><Btn p className="flex-1" disabled={!ok||busy} onClick={submit}>{busy?'Sending…':'Send enquiry'}</Btn></div>
   {err&&<p className="text-sm text-red-600 mt-3" role="alert">{err}</p>}
   <p className="text-[11px] text-stone-400 mt-3">This is an estimate request. Nothing is booked or paid until the Mulberry team confirms it. {PKG_TERMS[0]}</p>
  </Card></div>;

 // stage === 'build'
 const others=TIERS.filter(t=>t!==sel.tier);
 const summary=<div className="rounded-3xl overflow-hidden shadow-lg border border-stone-200 bg-white">
  <div className={'p-5 '+u.head+' '+u.ink}><div className="flex items-center gap-3"><span className={'w-10 h-10 rounded-xl flex items-center justify-center '+(u.dark?'bg-white/15 text-gold-400':'bg-white shadow text-forest-800')}><TierIcon t={sel.tier} className="w-6 h-6"/></span><div><div className="serif text-2xl leading-none">{sel.tier}</div><div className={'text-xs '+(u.dark?'text-white/70':'text-stone-500')}>{u.tag}</div></div></div></div>
  <div className="p-5">
   {ids.length?<ul className="text-sm text-stone-700 space-y-1">{ids.map(id=><li key={id} className="flex justify-between gap-3"><span>{fnLabel(id)}</span>{sel.mode==='individual'&&<span className="text-stone-500">{R(iPrice(id,sel.tier))}</span>}</li>)}</ul>:<p className="text-sm text-stone-400">Select at least one function.</p>}
   <div className="border-t border-stone-100 mt-3 pt-3"><div className="text-[11px] uppercase tracking-wider text-stone-400">Package price</div><div className="serif text-3xl text-forest-900">{R(price)}</div>{selectedUpgrades.map(img=><div key={img.id} className="flex justify-between gap-2 text-xs text-stone-600 mt-1"><span>{img.title}</span><span>{R(img.price)}</span></div>)}<div className="mt-2 border-t pt-2 flex justify-between text-sm font-semibold text-forest-900"><span>Estimated total</span><span>{R(quoteTotal)}</span></div><div className="text-xs text-stone-500">+ GST as applicable</div>{sel.mode==='package'&&save>0&&<div className="mt-2 inline-block text-xs rounded-full bg-green-100 text-green-800 px-3 py-1">You save {R(save)} compared to booking separately</div>}</div>
   {ids.length>0&&<div className="mt-3 text-xs text-stone-500">Same selection in other tiers: {others.map(t=><button type="button" key={t} onClick={()=>setSel(s=>({...s,tier:t}))} className="underline mr-2">{t} {R(selPrice(sel,t))}</button>)}</div>}
   <Btn p className="w-full mt-4" disabled={!ids.length} onClick={start}>View final quotation →</Btn>
   <p className="text-[11px] text-stone-400 mt-2">Nothing is booked or paid until our team confirms your enquiry.</p>
  </div></div>;
 return <div className="max-w-6xl mx-auto pb-24 lg:pb-0">
  {canCompareDrafts&&<button type="button" className="text-sm text-stone-500 underline" onClick={goDrafts}>← My saved drafts</button>}
  <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] tracking-[.35em] text-gold-500 uppercase">Décor packages</p><h2 className="serif text-4xl md:text-5xl text-forest-900">{sel.tier} package</h2></div>
   <div className="inline-flex rounded-full bg-white border border-stone-200 p-1 shadow-sm" role="tablist" aria-label="Package tier">{TIERS.map(t=><button type="button" role="tab" aria-selected={sel.tier===t} key={t} onClick={()=>setSel(s=>({...s,tier:t}))} className={'px-4 py-1.5 rounded-full text-sm font-medium transition '+(sel.tier===t?'bg-forest-800 text-white shadow':'text-forest-800 hover:bg-forest-50')}>{t}</button>)}</div></div>
  <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
   <div className="space-y-6">
    <section><h3 className="serif text-2xl text-forest-900 mb-3">1. What would you like to book?</h3>
     <div className="inline-flex rounded-full bg-white border border-stone-200 p-1 mb-4">{[['package','Package deals'],['individual','Individual functions']].map(([m,l])=><button type="button" key={m} onClick={()=>setSel(s=>({...s,mode:m}))} className={'px-4 py-1.5 rounded-full text-sm font-medium transition '+(sel.mode===m?'bg-gold-500 text-forest-950':'text-stone-600 hover:bg-stone-50')}>{l}</button>)}</div>
     {sel.mode==='package'?<>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-stone-600">Your celebration function: <div className="inline-flex rounded-full bg-white border border-stone-200 p-1">{[['sangeet','Sangeet'],['engagement','Engagement']].map(([k,l])=><button type="button" key={k} onClick={()=>setSel(s=>({...s,se:k}))} className={'px-3 py-1 rounded-full text-xs font-medium transition '+(sel.se===k?'bg-forest-800 text-white':'text-forest-800')}>{l}</button>)}</div></div>
      <div className="grid sm:grid-cols-2 gap-3">{COMBOS.map(c=>{const cids=c.fns.map(x=>x==='se'?sel.se:x),p=c.price[tIdx(sel.tier)],sv=cids.reduce((a,id)=>a+iPrice(id,sel.tier),0)-p,on=sel.comboId===c.id;
       return <button type="button" key={c.id} onClick={()=>setSel(s=>({...s,comboId:c.id}))} aria-pressed={on} className={'text-left rounded-2xl p-4 bg-white border transition hover:shadow-md '+(on?'ring-2 '+u.ring+' border-transparent shadow-md':'border-stone-200')}>
        <div className="flex items-center justify-between"><span className="text-[11px] uppercase tracking-wider text-stone-400">Package {c.id.slice(1)}</span><span className={'w-5 h-5 rounded-full border-2 flex items-center justify-center '+(on?'border-forest-800 bg-forest-800 text-white':'border-stone-300')}>{on&&<svg viewBox="0 0 20 20" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M4 10.5l4 4 8-9"/></svg>}</span></div>
        <div className="flex flex-wrap gap-1.5 mt-2">{cids.map(id=><span key={id} className="text-xs rounded-full bg-forest-50 text-forest-900 px-2.5 py-1">{fnLabel(id)}</span>)}</div>
        <div className="serif text-3xl text-forest-900 mt-3">{R(p)}<span className="text-[11px] font-sans text-stone-400 ml-1">+ GST</span></div>
        {sv>0&&<div className="text-[11px] text-green-700">Saves {R(sv)} vs booking separately</div>}</button>})}</div></>
     :<div className="space-y-2">{INDIV.map(x=>{const on=sel.indiv.includes(x.id);return <button type="button" key={x.id} onClick={()=>togIndiv(x.id)} aria-pressed={on} className={'w-full flex items-center justify-between gap-3 text-left rounded-2xl p-4 bg-white border transition hover:shadow-md '+(on?'ring-2 '+u.ring+' border-transparent shadow-md':'border-stone-200')}><span className="flex items-center gap-3"><span className={'w-5 h-5 rounded border-2 flex items-center justify-center '+(on?'border-forest-800 bg-forest-800 text-white':'border-stone-300')}>{on&&<svg viewBox="0 0 20 20" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M4 10.5l4 4 8-9"/></svg>}</span><span className="font-medium text-forest-900">{x.label}</span></span><span className="serif text-2xl text-forest-900">{R(x.price[tIdx(sel.tier)])}</span></button>})}<p className="text-xs text-stone-400">Vidhi cum Reception replaces booking Vidhi and Reception separately.</p></div>}
    </section>
    {ids.length>0&&<section><h3 className="serif text-2xl text-forest-900 mb-3">2. What is included</h3><div className="space-y-3">{ids.map(id=><IncludeBox key={id} id={id} tier={sel.tier}/>)}</div></section>}
    {ids.length>0&&<section><h3 className="serif text-2xl text-forest-900 mb-1">3. Function decor galleries</h3><p className="text-sm text-stone-500 mb-3">Choose inspiration images for each selected function, or add priced customizations to your cart. Included images are marked clearly.</p>
     {galleryError&&<p className="text-sm text-red-700 mb-3" role="alert">Could not load gallery images: {galleryError}</p>}
     {galleryLoading&&<p className="text-sm text-stone-500">Loading MongoDB gallery images…</p>}
     {!galleryLoading&&ids.map(id=>{const images=functionGallery(id),count=galleryVisible[id]||3;
      return <div key={id} className="rounded-2xl border border-stone-200 bg-white p-4 mb-4"><div className="flex items-start justify-between gap-3 mb-3"><div><h4 className="serif text-xl text-forest-900">{fnLabel(id==='se'?sel.se:id)}</h4><p className="text-xs text-stone-500">{images.length} real gallery image{images.length===1?'':'s'}</p></div></div>
       {!images.length?<p className="text-sm text-stone-400">No active images are assigned to this function yet.</p>:<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{images.slice(0,count).map(img=>{const included=img.category==='inclusion',chosen=selectedGalleryIds.includes(img.id),inCart=upgradeImageIds.includes(img.id);
        return <div key={img.id} className={'rounded-xl overflow-hidden border '+(chosen||inCart?'border-forest-700 ring-1 ring-forest-700':'border-stone-200')}><button type="button" aria-label={'View '+img.title+' full photo'} title="View full photo" onClick={()=>setPhotoViewer({L:images.map(image=>'mongo:'+image.id),i:images.findIndex(image=>image.id===img.id),f:fnLabel(id==='se'?sel.se:id),st:'decor'})} className="block w-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-800"><Pic k={'mongo:'+img.id} alt={img.title} className="w-full h-40 object-cover"/></button><div className="p-3"><div className="flex items-start justify-between gap-2"><b className="text-sm text-forest-900">{img.title}</b><span className={'shrink-0 rounded-full px-2 py-0.5 text-[10px] '+(included?'bg-green-100 text-green-800':'bg-amber-100 text-amber-900')}>{included?'Included':'Customization'}</span></div>{img.description&&<p className="text-xs text-stone-500 mt-1">{img.description}</p>}<p className="text-xs text-stone-600 mt-2">{included?'Included in this package':img.price>0?'Upgrade · '+R(img.price):'No-charge design option'}</p>
         <div className="flex gap-2 mt-3"><Btn className="flex-1" p={chosen} onClick={()=>toggleImage(selectedGalleryIds,setSelectedGalleryIds,img.id)}>{chosen?'✓ Selected':'Select decor'}</Btn>{!included&&<Btn className="flex-1" p={inCart} onClick={()=>toggleImage(upgradeImageIds,setUpgradeImageIds,img.id)}>{inCart?'In cart ✓':'Add to cart'}</Btn>}</div>
        </div></div>})}</div>}
       {count<images.length&&<div className="text-center mt-3"><Btn onClick={()=>setGalleryVisible(v=>({...v,[id]:count+3}))}>Load more images ({Math.min(3,images.length-count)} more)</Btn></div>}
      </div>})}
    </section>}
    <section><h3 className="serif text-2xl text-forest-900 mb-3">Terms & conditions</h3><ul className="rounded-2xl bg-white border border-stone-200 p-5 space-y-2">{PKG_TERMS.map(x=><li key={x} className="flex gap-2 text-sm text-stone-700"><Tick/>{x}</li>)}</ul></section>
    {photoViewer&&<PhotoPopup k={photoViewer.L[photoViewer.i]} label={photoViewer.f+' · '+photoViewer.st+' · photo '+(photoViewer.i+1)+' of '+photoViewer.L.length} onPrev={()=>setPhotoViewer(x=>({...x,i:(x.i-1+x.L.length)%x.L.length}))} onNext={()=>setPhotoViewer(x=>({...x,i:(x.i+1)%x.L.length}))} onClose={()=>setPhotoViewer(null)}/>}
   </div>
   <aside className="hidden lg:block lg:sticky lg:top-28">{summary}</aside>
  </div>
  <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-stone-200 p-3 flex items-center justify-between gap-3" style={{paddingBottom:'calc(.75rem + env(safe-area-inset-bottom,0px))'}}><div><div className="text-[11px] text-stone-400">{sel.tier} · + GST</div><div className="serif text-2xl text-forest-900 leading-none">{R(quoteTotal)}</div></div><Btn p disabled={!ids.length} onClick={start}>Final quotation →</Btn></div>
  <div className="lg:hidden mt-6">{summary}</div>
 </div>}

// ---------- Staff: what a client picked ----------
function PackageSummary({e}){
 const p=e.pkg||{},ids=p.ids||[],tier=e.tier||p.tier,u=TIER_UI[tier]||TIER_UI.Premium,sv=(p.individualTotal||0)-(p.price||0),quote=e.quote||{packagePrice:p.price||0,upgradeTotal:0,total:p.price||0};
 return <div className="mb-3">
  <div className={'rounded-2xl p-4 border '+u.head+' '+u.ink+' '+u.border}><div className="flex items-center justify-between gap-3 flex-wrap"><div className="flex items-center gap-2"><TierIcon t={tier} className="w-6 h-6"/><b className="serif text-2xl">{tier} package</b></div><div className="text-right"><div className="serif text-3xl">{R(quote.total)}</div><div className="text-xs opacity-70">+ GST as applicable</div></div></div><div className={'text-sm mt-1 '+(u.dark?'text-white/80':'text-stone-600')}>{p.label}</div><div className="text-xs mt-2">Package {R(quote.packagePrice)} · Paid upgrades {R(quote.upgradeTotal)}</div>{p.mode==='package'&&sv>0&&<div className="text-xs mt-1 opacity-80">Client saves {R(sv)} compared to booking separately ({R(p.individualTotal)}).</div>}</div>
  {(e.selectedImages||[]).length>0&&<><h4 className="font-semibold text-sm mt-3 mb-1">Selected decor images</h4><ul className="text-sm space-y-1">{e.selectedImages.map(img=><li key={img.id}>{img.title} · {img.functionId==='se'?'Sangeet / Engagement':fnLabel(img.functionId)}</li>)}</ul></>}
  {(e.upgrades||[]).length>0&&<><h4 className="font-semibold text-sm mt-3 mb-1">Paid upgrades</h4><ul className="text-sm space-y-1">{e.upgrades.map(img=><li key={img.id} className="flex justify-between gap-2"><span>{img.title}</span><b>{R(img.price)}</b></li>)}</ul></>}
  <div className="text-sm mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1"><div><b>Venue / city:</b> {e.venueText||'To be discussed'}</div><div><b>Guests:</b> {e.guests||'Not given'}</div>{e.notes&&<div className="sm:col-span-2"><b>Notes:</b> {e.notes}</div>}</div>
  <h4 className="font-semibold text-sm mt-3 mb-1">Inclusions for this tier</h4>
  <div className="space-y-2">{ids.map(id=>INC[id]||id==='vcr'?<IncludeBox key={id} id={id} tier={tier}/>:null)}</div>
  <p className="text-xs text-stone-500 mt-2">Terms: {PKG_TERMS.join(' ')}</p></div>}
const enqValue=(x,T)=>x.kind==='package'?((x.quote&&x.quote.total)||((x.pkg&&x.pkg.price)||0)):calc(x,T).total;
const enqTitle=x=>x.kind==='package'?x.tier+' package · '+((x.pkg&&x.pkg.functions)||[]).join(' + '):((x.fns||[]).join(', ')||'Wedding enquiry');

// ===== Profile circle (top-right): client sees their enquiries and whether Mulberry has viewed / closed them =====
const enqState=e=>{const st=e.status;
 if(st==='Closed'||st==='Declined')return ['Closed','bg-stone-200 text-stone-700'];
 if(st==='Booked')return ['Booked','bg-emerald-100 text-emerald-800'];
 if(st==='Approved')return ['Approved','bg-green-100 text-green-800'];
 if(st==='Quote Sent')return ['Quote sent','bg-purple-100 text-purple-800'];
 if(st==='In Review')return ['In review','bg-amber-100 text-amber-800'];
 return e.viewedAt?['Viewed by Mulberry','bg-blue-100 text-blue-800']:['Submitted · not viewed yet','bg-stone-100 text-stone-600']};
const fmtDate=v=>{const d=v?new Date(v):null;return d&&!isNaN(d)?d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''};

function ClientDrafts({drafts,loading,loadError,message,onContinue,onDelete,onRetry,onRetryLoad}){
 const messageError=/failed|could not/i.test(message),messageTone=messageError?'border-red-200 bg-red-50 text-red-800':/saving/i.test(message)?'border-amber-200 bg-amber-50 text-amber-900':'border-green-200 bg-green-50 text-green-800';
 const cards=[
  {type:'package',title:'Package Draft',description:'Selected package, functions, decor choices and quotation.'},
  {type:'custom',title:'Customize Draft',description:'Selected functions, decor images, items and quotation.'},
 ];
 const details=(type,entry)=>{
  const data=entry&&entry.data;
  if(!data)return null;
  if(type==='package'){
   const ids=data.sel?selIds(data.sel):[];
   const functions=ids.map(id=>fnLabel(id==='se'?(data.sel.se||'sangeet'):id));
   return {primary:[data.sel?.tier,functions.join(', ')||'Choose your functions'].filter(Boolean).join(' · '),
    secondary:(data.selectedGalleryIds||[]).length+' decor images · '+(data.upgradeImageIds||[]).length+' paid upgrades',
    total:data.quote?.total,updatedAt:entry.updatedAt};
  }
  const draft=data.draft||{},quote=data.quote||{};
  const selectedImages=(draft.cart||[]).filter(item=>item.k==='g').length+
   Object.values(draft.req||{}).reduce((count,req)=>count+(Array.isArray(req.sel)?req.sel.length:req.final!=null?1:0),0);
  return {primary:(draft.fns||[]).join(', ')||'Wedding customization',
   secondary:selectedImages+' selected decor images · '+(draft.cart||[]).length+' selected items',
   total:quote.total,updatedAt:entry.updatedAt};
 };
 return <div className="max-w-5xl mx-auto">
  <div className="text-center mb-7"><p className="text-[11px] tracking-[.3em] uppercase text-gold-500">Your saved plans</p><h2 className="serif text-4xl text-forest-900 mt-1">Choose a quotation to continue</h2><p className="text-sm text-stone-500 mt-2">Your Package and Customize plans save separately to your account as you work.</p></div>
  {message&&<div className={'mb-4 rounded-xl border p-3 flex items-center justify-between gap-3 text-sm '+messageTone} role={messageError?'alert':'status'}><span>{message}</span>{/Draft save failed/i.test(message)&&<Btn onClick={onRetry}>Retry saving</Btn>}</div>}
  {loadError&&<div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3 text-sm text-red-800" role="alert"><span>Could not load saved drafts: {loadError}</span><Btn onClick={onRetryLoad}>Retry loading</Btn></div>}
  {loading?<Card className="text-sm text-stone-500">Loading your saved drafts…</Card>:<div className="grid md:grid-cols-2 gap-4">
   {cards.map(({type,title,description})=>{
    const entry=drafts[type],info=details(type,entry);
    return <Card key={type} className="flex flex-col">
     <div><p className="text-[11px] tracking-wider uppercase text-gold-500">{type==='package'?'Decor packages':'Custom planning'}</p><h3 className="serif text-2xl text-forest-900 mt-1">{title}</h3><p className="text-sm text-stone-500 mt-1">{description}</p></div>
     {info?<div className="mt-4 rounded-xl bg-stone-50 border border-stone-100 p-3 text-sm">
      <p className="font-medium text-forest-900">{info.primary}</p><p className="text-stone-600 mt-1">{info.secondary}</p>
      {Number.isFinite(+info.total)&&<p className="mt-2">Estimated total: <b>{R(info.total)}</b> <span className="text-xs text-stone-500">+ applicable taxes</span></p>}
      {info.updatedAt&&<p className="text-[11px] text-stone-400 mt-2">Last saved {fmtDate(info.updatedAt)}</p>}
     </div>:<p className="mt-4 rounded-xl bg-stone-50 p-3 text-sm text-stone-500">No saved draft yet. Start a plan whenever you’re ready.</p>}
     <div className="mt-auto pt-4 flex flex-wrap gap-2"><Btn p onClick={()=>onContinue(type)}>{info?'Review this quotation':'Start a plan'}</Btn>{info&&<Btn onClick={()=>onDelete(type)}>Delete draft</Btn>}</div>
    </Card>
   })}
  </div>}
 </div>
}

function ProfileMenu({auth,enq,syncMsg,logout,goClient,goStaff}){
 const [open,setOpen]=useState(false),box=useRef(null),staff=auth.role==='staff';
 useEffect(()=>{if(!open)return;const h=e=>{if(box.current&&!box.current.contains(e.target))setOpen(false)},k=e=>e.key==='Escape'&&setOpen(false);document.addEventListener('mousedown',h);document.addEventListener('keydown',k);return()=>{document.removeEventListener('mousedown',h);document.removeEventListener('keydown',k)}},[open]);
 const mine=[...enq].sort((a,b)=>String(b.createdAt||b.id).localeCompare(String(a.createdAt||a.id))),unviewed=mine.filter(x=>x.status==='New'&&!x.viewedAt).length,badge=staff?unviewed:mine.length;
 return <div className="relative" ref={box}>
  <button type="button" onClick={()=>setOpen(o=>!o)} aria-label="Profile and my enquiries" aria-expanded={open} className="relative w-10 h-10 rounded-full bg-forest-800 text-white flex items-center justify-center hover:bg-forest-900 transition">
   {staff?<span className="font-semibold text-sm">{(auth.username||'M').slice(0,1).toUpperCase()}</span>:<svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>}
   {badge>0&&<span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-500 text-[10px] leading-[18px] text-white text-center">{badge}</span>}
  </button>
  {open&&<div className="absolute right-0 mt-2 w-80 max-w-[88vw] bg-white rounded-2xl shadow-xl border border-stone-200 z-50 overflow-hidden">
   <div className="px-4 py-3 border-b border-stone-100"><div className="text-sm font-medium">{staff?'Staff: '+auth.username:(auth.name||'My account')}</div>{!staff&&auth.email&&<div className="text-xs text-stone-500 truncate">{auth.email}</div>}{staff&&syncMsg&&<div className="text-xs text-stone-500">{syncMsg}</div>}</div>
   {!staff&&<div className="max-h-[55vh] overflow-auto">
    <div className="px-4 pt-3 text-xs uppercase tracking-wide text-stone-500">My enquiries</div>
    {!mine.length&&<p className="px-4 py-4 text-sm text-stone-500">You have not made an enquiry yet.</p>}
    {mine.map(x=>{const [lab,cls]=enqState(x);return <div key={x.id} className="px-4 py-3 border-b border-stone-100 last:border-0">
     <div className="flex items-center justify-between gap-2"><span className="font-medium text-sm">{x.id}</span><span className={'text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap '+cls}>{lab}</span></div>
     <div className="text-xs text-stone-500 mt-1">{enqTitle(x)}</div>
     <div className="text-xs text-stone-400 mt-0.5">{x.date?'Event '+fmtDate(x.date)+' · ':''}Sent {fmtDate(x.createdAt)}{x.viewedAt?' · Viewed '+fmtDate(x.viewedAt):''}</div>
    </div>})}
   </div>}
   {staff&&<div className="max-h-[55vh] overflow-auto">
    <div className="grid grid-cols-3 gap-2 px-4 pt-3">{[['Total',mine.length],['Not viewed',unviewed],['Open',mine.filter(x=>!['Approved','Declined','Closed'].includes(x.status)).length]].map(([l,n])=><div key={l} className="rounded-xl bg-stone-50 border border-stone-100 text-center py-2"><div className="serif text-xl">{n}</div><div className="text-[10px] text-stone-500">{l}</div></div>)}</div>
    <div className="px-4 pt-3 text-xs uppercase tracking-wide text-stone-500">Latest enquiries</div>
    {!mine.length&&<p className="px-4 py-4 text-sm text-stone-500">No enquiries yet.</p>}
    {mine.slice(0,8).map(x=>{const fresh=x.status==='New'&&!x.viewedAt;return <button type="button" key={x.id} onClick={()=>{setOpen(false);goStaff(x.id)}} className="w-full text-left px-4 py-3 border-b border-stone-100 last:border-0 hover:bg-stone-50">
     <div className="flex items-center justify-between gap-2"><span className="font-medium text-sm">{x.name||x.id}</span><span className={'text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap '+(fresh?'bg-blue-100 text-blue-800':'bg-stone-100 text-stone-700')}>{fresh?'New · not viewed':x.status}</span></div>
     <div className="text-xs text-stone-500 mt-1">{x.id} · {enqTitle(x)}</div>
     <div className="text-xs text-stone-400 mt-0.5">{x.date?'Event '+fmtDate(x.date)+' · ':''}Sent {fmtDate(x.createdAt)}{x.viewedAt?' · Viewed '+fmtDate(x.viewedAt):''}</div>
    </button>})}
   </div>}
   <div className="px-4 py-3 flex justify-between items-center bg-stone-50">
    {!staff?<button type="button" className="text-xs underline text-forest-800" onClick={()=>{setOpen(false);goClient()}}>Open Customize</button>:<button type="button" className="text-xs underline text-forest-800" onClick={()=>{setOpen(false);goStaff()}}>Open Dashboard</button>}
    <button type="button" className="text-xs underline text-stone-600" onClick={logout}>Log out</button>
   </div>
  </div>}
 </div>}

// Filterable, paginated view of the whole Drive library (replaces the old
// "render all 6,746 photos at once" grid).
function DriveCollection(){
 const lib=usePhotos(),[cat,setCat]=useState('All'),[n,setN]=useState(36);
 const list=React.useMemo(()=>cat==='All'?lib.all:lib.byLabel(cat),[lib,cat]);
 return <section className="max-w-6xl mx-auto px-4 py-12">
  <h2 className="serif text-3xl text-center mb-2">Mulberry Wedding Collection</h2>
  <p className="text-center text-sm text-stone-500 mb-6">Real photographs from our wedding collection</p>
  {lib.loading&&<p className="text-center">Loading Google Drive photos...</p>}
  {lib.error&&<div className="text-center text-red-600">Drive connection error: {lib.error} <button type="button" onClick={lib.reload} className="underline ml-2">Retry</button></div>}
  {!lib.loading&&!lib.error&&!lib.all.length&&<p className="text-center text-stone-500">No photos found in the Wedding folder.</p>}
  {!!lib.all.length&&<>
   <div className="flex flex-wrap gap-2 justify-center mb-6">{[{name:'All',count:lib.all.length},...lib.categories].map(c=><button key={c.name} type="button" onClick={()=>{setCat(c.name);setN(36)}} className={(cat===c.name?'bg-forest-800 text-white':'text-forest-800 bg-white hover:bg-forest-100')+' px-3 py-1.5 rounded-full text-xs font-medium border border-stone-200 transition'}>{c.name} ({c.count})</button>)}</div>
   {!lib.loading&&lib.missing.length>0&&<p className="text-center text-xs text-stone-400 mb-4">No photos tagged yet for {lib.missing.join(', ')}. Related photos are shown in those sections.</p>}
   <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{list.slice(0,n).map(photo=><div key={photo.id} className="rounded-2xl overflow-hidden shadow-md bg-white">
    <Pic p={photo} w={640} alt={photo.name||lib.label(photo)} className="w-full h-56 object-cover"/>
    <div className="p-3"><p className="font-medium text-sm">{photo.name}</p><p className="text-xs text-stone-500">Category: {photo.category||lib.label(photo)}</p><p className="text-xs text-stone-400">{photo.folderPath}</p></div></div>)}</div>
   {n<list.length&&<div className="text-center mt-6"><button type="button" onClick={()=>setN(x=>x+36)} className="px-6 py-2 rounded-full bg-forest-800 text-white text-sm font-medium hover:bg-forest-900 transition">Show more ({list.length-n} remaining)</button></div>}
  </>}
 </section>}

const CU={
'Maharashtrian':{f:['Simant Pujan','Engagement','Haldi','Mehndi','Sangeet','Mangalashtak','Vidhi','Varmala','Reception'],a:{'Simant Pujan':'Simant Pujan (bride family welcomes groom)',Engagement:'Sakhar Puda',Haldi:'Halad Chadavane',Mangalashtak:'Antarpat & Mangalashtak verses',Vidhi:'Lagna Vidhi'}},
'Gujarati':{f:['Engagement','Haldi','Mehndi','Sangeet','Vidhi','Varmala','Reception','After Party'],a:{Engagement:'Gol Dhana / Sagai',Haldi:'Pithi',Sangeet:'Garba & Raas',Vidhi:'Phera & Kanyadaan',Varmala:'Jaimala'}},
'Punjabi / Sikh':{f:['Roka','Engagement','Haldi','Mehndi','Sangeet','Varmala','Vidhi','Reception','After Party'],a:{Roka:'Roka / Thaka',Engagement:'Sagan',Haldi:'Vatna',Sangeet:'Jaggo & Ladies Sangeet',Varmala:'Milni & Jaimala',Vidhi:'Anand Karaj / Pheras','After Party':'Cocktail Night'}},
'Marwari / Rajasthani':{f:['Roka','Engagement','Haldi','Mehndi','Sangeet','Varmala','Vidhi','Reception'],a:{Roka:'Tilak / Roka',Haldi:'Pithi Dastoor',Sangeet:'Mahila Sangeet',Varmala:'Jaimala',Vidhi:'Phera'}},
'North Indian (UP / Bihar)':{f:['Roka','Engagement','Haldi','Mehndi','Sangeet','Varmala','Vidhi','Reception'],a:{Roka:'Tilak',Engagement:'Sagai',Haldi:'Ubtan / Haldi',Varmala:'Jaimala',Vidhi:'Saat Phere'}},
'Bengali':{f:['Engagement','Haldi','Vidhi','Varmala','Reception'],a:{Engagement:'Aashirbaad',Haldi:'Gaye Holud',Vidhi:'Shubho Drishti & Saptapadi',Varmala:'Mala Badal',Reception:'Bou Bhaat'}},
'Tamil':{f:['Engagement','Haldi','Mehndi','Vidhi','Varmala','Reception'],a:{Engagement:'Nischayathartham',Haldi:'Nalangu',Vidhi:'Muhurtham',Varmala:'Maalai Maatral'}},
'Telugu':{f:['Engagement','Haldi','Mehndi','Sangeet','Vidhi','Varmala','Reception'],a:{Engagement:'Nischitartham',Haldi:'Pellikuthuru',Vidhi:'Kalyanam'}},
'Kannada':{f:['Engagement','Haldi','Mehndi','Vidhi','Varmala','Reception'],a:{Engagement:'Nischaya Tamboola',Haldi:'Arishina Shastra',Vidhi:'Muhurta'}},
'Malayali':{f:['Engagement','Sangeet','Vidhi','Reception'],a:{Engagement:'Nischayam',Vidhi:'Thalikettu / Muhurtham'}},
'Sindhi':{f:['Engagement','Haldi','Mehndi','Sangeet','Varmala','Vidhi','Reception'],a:{Engagement:'Sagai',Haldi:'Pithi',Sangeet:'Dandiya & Sangeet',Vidhi:'Lavan Phere'}},
'Jain':{f:['Roka','Engagement','Haldi','Mehndi','Sangeet','Varmala','Vidhi','Reception'],a:{Engagement:'Sagai',Vidhi:'Vivah Vidhi'}},
'Muslim':{f:['Engagement','Haldi','Mehndi','Sangeet','Vidhi','Reception'],a:{Engagement:'Mangni',Haldi:'Ubtan',Sangeet:'Dholki',Vidhi:'Nikah',Reception:'Walima'}},
'Christian':{f:['Engagement','Vidhi','Reception','After Party'],a:{Engagement:'Betrothal / Ring Ceremony',Vidhi:'Church Wedding Ceremony',Reception:'Wedding Reception'}},
'Other / Custom':{get f(){return FN},a:{}}};
const askJ=async(sm,prompt,o)=>{if(typeof sm.json==='function'){try{return await sm.json(prompt,o)}catch(e){if(e&&e.code!=='capability_removed'&&e.code!=='invalid_json')throw e}}const r=await sm(prompt,o);const m=String(r.text||'').match(/\{[\s\S]*\}/);if(!m)throw{code:'invalid_json'};return JSON.parse(m[0])};
const XRow=({f,item,defSpec,defQty,d,set})=>{const it=RC.items[item],rows=it?it.r:[],[sp,setSp]=useState(rows.some(r=>r[0]===defSpec)?defSpec:(rows[0]||[''])[0]);if(!it)return null;
 const row=rows.find(r=>r[0]===sp)||rows[0],num=typeof row[2]==='number',has=d.cart.some(c=>c.k==='x'&&c.fn===f&&c.item===item&&c.spec===sp);
 return <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 py-2 text-sm"><div className="w-full sm:w-60"><b>{item}</b>{row[4]&&<div className="text-xs text-stone-500">{row[4]}</div>}</div>
  {rows.length>1?<select value={sp} onChange={e=>setSp(e.target.value)} className="border border-stone-300 rounded-lg px-2 py-1 bg-white max-w-[280px]">{rows.map(r=><option key={r[0]} value={r[0]}>{r[0]||'Standard'}</option>)}</select>:<span className="text-stone-600">{row[0]||'Standard'}</span>}
  <span className="text-xs text-stone-600">{num?R(row[2])+' / '+(row[1]||'unit'):row[2]==='On design'?'On design: rate set by Mulberry':'Rate to be confirmed'}</span>
  <Btn className="ml-auto" p={!has} onClick={()=>has?set({cart:d.cart.filter(c=>!(c.k==='x'&&c.fn===f&&c.item===item&&c.spec===sp))}):set({cart:[...d.cart,{k:'x',fn:f,item,spec:sp,qty:defQty||1}]})}>{has?'Added ✓ (tap to remove)':'+ Add'}</Btn></div>};
const Extras=({d,set,only})=>{const [pk,setPk]=useState({});
 return <div className="mb-4 space-y-3"><div><div className="text-sm font-semibold">{only?'Items for '+only:'Items for each function'} (from the Mulberry rate card)</div><p className="text-xs text-stone-500">Choose a size or specification, then add. Rates marked "on design" or "to be confirmed" are set by Mulberry.</p></div>
 {(only?[only]:d.fns).map(f=>{const L=FI[f]||[];return <details key={f} open className="rounded-2xl border border-stone-200 bg-white p-3"><summary className="cursor-pointer serif text-xl text-forest-900">{f} <span className="text-xs font-sans text-stone-500">· {L.length?L.length+' usual items':'pick items from the full rate card'}</span></summary>
  <div className="mt-2">{L.map(([it,sp,q])=><XRow key={f+it} f={f} item={it} defSpec={sp} defQty={q} d={d} set={set}/>)}
  <div className="mt-2 flex gap-2 items-center flex-wrap text-sm"><span className="text-stone-600">Add another item:</span><select value={pk[f]||''} onChange={e=>setPk({...pk,[f]:e.target.value})} className="border border-stone-300 rounded-lg px-2 py-1 bg-white max-w-[300px]"><option value="">Choose an item...</option>{RC.order.map(n=><option key={n} value={n}>{n}</option>)}</select></div>
  {pk[f]&&<XRow key={f+'x'+pk[f]} f={f} item={pk[f]} d={d} set={set}/>}</div></details>})}</div>};
const Tab=({a,...x})=><button {...x} className={(a?'bg-forest-800 text-white':'text-forest-800 hover:bg-forest-100')+' px-4 py-2 rounded-full text-sm font-medium transition'}/>;
const StyleCard=({st,f,sel,onPick,photoIndex=0})=>{const [o,setO]=useState(false),[i,setI]=useState(0),lib=usePhotos(),photos=lib.functionPhotos(f),L=photos.slice(0,5),preview=L[photoIndex%L.length];
 return <>{o&&L.length>0&&ReactDOM.createPortal(<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={()=>setO(false)}><div className="pop bg-white rounded-2xl shadow-2xl p-2 w-[min(94vw,560px)]" onClick={e=>e.stopPropagation()}><button type="button" onClick={()=>setI(x=>(x+1)%L.length)} aria-label="Show next photo" className="block w-full bg-stone-900 rounded-xl overflow-hidden cursor-pointer"><Pic key={i} p={L[i]} w={1280} alt={st+' style photo '+(i+1)} className="pop w-full object-contain mx-auto" style={{height:'min(70vh,520px)'}}/></button><div className="flex items-center justify-between gap-2 px-2 py-2 flex-wrap"><div><b className="serif text-xl">{st} style</b><div className="text-xs text-stone-500">Photo {i+1} of {L.length} · click the photo to see the next one</div></div><div className="flex gap-2"><Btn p onClick={()=>{onPick();setO(false)}}>Select this style</Btn><Btn onClick={()=>setO(false)}>Close</Btn></div></div></div></div>,document.body)}
  <div className={'rounded-xl overflow-hidden border-2 text-left transition duration-300 hover:shadow-lg '+(sel?'border-forest-800 bg-forest-50':'border-stone-200 bg-white')}>
   <button type="button" disabled={!photos.length} aria-label={'View '+f+' photos'} onClick={()=>{setI(photoIndex%L.length);setO(true)}} className="relative block w-full h-28 overflow-hidden bg-stone-200 cursor-zoom-in disabled:cursor-default"><Pic p={preview} w={480} alt={f+' decoration photos'} className="absolute inset-0 w-full h-full object-cover hover:scale-105 transition duration-500"/><span className="absolute bottom-1 right-1 text-[10px] bg-black/65 text-white rounded-full px-2 py-0.5">{photos.length?`Click to view ${L.length} photo${L.length===1?'':'s'}`:'No Drive photos for '+f}</span></button>
   <button type="button" onClick={onPick} className="block w-full p-2 text-sm font-medium text-left hover:bg-forest-100 transition">{st}{sel?' ✓ Selected':' · tap to select'}</button></div></>};
const Rv=({children,className=''})=>{const r=useRef(null);const [v,setV]=useState(false);useEffect(()=>{if(!window.IntersectionObserver){setV(true);return}const o=new IntersectionObserver(([e])=>{if(e.isIntersecting){setV(true);o.disconnect()}},{threshold:.12});r.current&&o.observe(r.current);return()=>o.disconnect()},[]);return <div ref={r} className={'transition-all duration-700 '+(v?'opacity-100 translate-y-0':'opacity-0 translate-y-6')+' '+className}>{children}</div>};

// ---------- Moving film reel (photos scroll like a film strip; pauses on hover) ----------
const HOME_CSS=`@keyframes mbreel{to{transform:translateX(-50%)}}
.mbreel{display:flex;width:max-content;animation:mbreel 42s linear infinite;will-change:transform}
.mbfilm:hover .mbreel,.mbfilm:focus-within .mbreel{animation-play-state:paused}
@keyframes mbpulse{0%,100%{box-shadow:0 0 0 0 rgba(125,51,64,.35)}50%{box-shadow:0 0 0 12px rgba(125,51,64,0)}}
.mbcta{animation:mbpulse 2.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.mbreel{animation:none}.mbfilm .mbscroll{overflow-x:auto}.mbcta{animation:none}}`;
function FilmStrip({photos}){
 const list=(photos||[]).filter(Boolean);
 if(list.length<4)return null;
 return <div className="np mbfilm relative overflow-hidden py-4" role="region" aria-label="Moving photographs from real Mulberry weddings">
  <div className="mbscroll overflow-hidden"><div className="mbreel" style={{animationDuration:list.length*4+'s'}}>
   {[...list,...list].map((p,i)=><div key={i} aria-hidden={i>=list.length} className="shrink-0 w-[220px] sm:w-[290px] h-[150px] sm:h-[200px] mr-4 sm:mr-5 rounded-2xl overflow-hidden shadow-md bg-stone-200">
    <Pic p={p} w={480} loading={i<4?'eager':'lazy'} alt={i<list.length?'Mulberry wedding photograph':''} className="w-full h-full object-cover hover:scale-105 transition duration-700"/></div>)}
  </div></div>
  <div className="pointer-events-none absolute inset-y-0 left-0 w-8 sm:w-20 bg-gradient-to-r from-[#fdf8ec] to-transparent"/>
  <div className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-20 bg-gradient-to-l from-[#fdf8ec] to-transparent"/>
 </div>}

function Home({pick, drivePhotos = [],onPlan}){
  const lib=usePhotos(),gal=['Reception','Vidhi','Sangeet','Mehndi','Varmala','Haldi','Engagement','After Party','Roka'];
  // Only the best photos are used on this page (ranked below); nothing is shown twice where an alternative exists.
  const cur=React.useMemo(()=>{
   const P=makePicker(),take=(f,r=0)=>P.take(lib.pool(f),r);
   const reelL=['Reception','Vidhi','Sangeet','Mehndi','Haldi','Engagement','Varmala','After Party','Roka','Mangalashtak'];
   const reel=[];for(let r=0;r<2&&reel.length<16;r++)for(const f of reelL){if(reel.length>=16)break;const p=take(f,0);if(p&&!reel.includes(p))reel.push(p)}
   const sv={Engagement:take('Engagement'),Vidhi:take('Vidhi'),Reception:take('Reception')};
   const galP=gal.map(f=>take(f));
   const tile={};FN.forEach(f=>{tile[f]=take(f)});
   return {reel,sv,galP,tile,hero:take('Mehndi')}},[lib.all]);
  const tiles=FN.map(f=>[f,cur.tile[f]]),hero=cur.hero,galP=cur.galP;
 const sv=[['01','Function planning','Plan every function from Roka to Reception, matched to your culture.','Engagement'],['02','Décor and styling','Browse decoration ideas by style, compare your favourites and finalize one.','Vidhi'],['03','Venue and estimate','Preview your venue and receive an itemised estimate without endless back-and-forth.','Reception']];
 return <div className="text-forest-800"><style>{HOME_CSS}</style>
 <section className="text-center px-4 pt-10 md:pt-14">
  <h1 className="serif font-bold uppercase text-4xl md:text-6xl leading-[1.1] max-w-4xl mx-auto fu">Turning your love story into a beautifully planned <span>celebration</span></h1>
  <p className="max-w-xl mx-auto mt-4 text-sm md:text-base text-forest-800/80 fu" style={{animationDelay:".2s"}}>From intimate ceremonies to grand celebrations, we bring together thoughtful planning, elegant décor and heartfelt moments to create weddings that feel uniquely yours.</p>
  <div className="mt-6 flex gap-3 justify-center flex-wrap fu" style={{animationDelay:".4s"}}><button onClick={onPlan} className="mbcta px-7 py-3 rounded-full bg-forest-800 text-white font-medium hover:bg-forest-900 hover:scale-105 transition">Plan your wedding →</button><button onClick={()=>document.getElementById('gallery').scrollIntoView({behavior:'smooth'})} className="px-7 py-3 rounded-full border border-forest-800 hover:bg-forest-100 transition">Explore inspiration</button></div></section>
 <section className="mt-8 fu" style={{animationDelay:".6s"}}><FilmStrip photos={cur.reel}/></section>
 <section id="about" className="scroll-mt-28 text-center px-4 py-16"><Rv><p className="tracking-[.3em] text-xs text-gold-500">ABOUT US</p><div className="display uppercase text-6xl md:text-9xl leading-[.95] mt-3">We create</div><div className="serif font-bold italic text-7xl md:text-[9rem] leading-none" style={{backgroundImage:bgImg(hero,1000),backgroundSize:'cover',backgroundPosition:'center',WebkitBackgroundClip:'text',backgroundClip:'text',color:'transparent'}}>Moments</div><div className="display uppercase text-6xl md:text-9xl leading-[.95]">to remember</div>
  <p className="font-semibold mt-6 tracking-wide">WE TURN YOUR LOVE STORY INTO BEAUTIFUL!</p><p className="max-w-xl mx-auto mt-2 text-sm text-forest-800/80">Mulberry Wedding Planning brings thoughtful planning, elegant décor and heartfelt moments together, so your wedding feels uniquely yours.</p></Rv></section>
 <section className="bg-forest-50 py-16 px-4"><div className="max-w-6xl mx-auto"><Rv><p className="text-center tracking-[.3em] text-xs text-gold-500">EXPLORE SERVICES</p><h2 className="serif font-bold uppercase text-3xl md:text-5xl text-center mt-2 mb-8">Everything you need for a beautifully planned wedding</h2></Rv>
  <div className="grid md:grid-cols-3 gap-4">{sv.map(([n,t,x,k])=><Rv key={n}><div className="group bg-white rounded-2xl overflow-hidden shadow-md h-full hover:-translate-y-1.5 hover:shadow-xl transition duration-300"><div className="overflow-hidden"><Pic p={cur.sv[k]} w={640} alt={t} className="h-56 w-full object-cover group-hover:scale-105 transition duration-700"/></div><div className="p-4"><div className="serif italic text-3xl text-gold-500">{n}</div><div className="font-semibold uppercase tracking-wide">{t}</div><p className="text-sm text-forest-800/80 mt-1">{x}</p></div></div></Rv>)}</div></div></section>
 <section className="px-4 py-16 bg-forest-50">
  <div className="max-w-6xl mx-auto">

    <p className="text-center tracking-[.3em] text-xs text-gold-500">
      REAL WEDDING PHOTOGRAPHS
    </p>

    <h2 className="display uppercase text-5xl md:text-7xl text-center mb-3">
      Mulberry Collection
    </h2>

    <p className="text-center text-sm text-stone-500 mb-8">
      Authentic photographs from our Google Drive wedding collection
    </p>

    {lib.loading?<p className="text-center text-stone-500">Loading Google Drive photos...</p>
    :lib.error?<p className="text-center text-red-600">Drive connection error: {lib.error} <button type="button" onClick={lib.reload} className="underline ml-2">Retry</button></p>
    :!lib.all.length?<p className="text-center text-stone-500">No Google Drive photos found yet.</p>
    :<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">{lib.diverse(24).map(photo=><div key={photo.id} className="bg-white rounded-xl overflow-hidden shadow-md"><Pic p={photo} w={640} alt={photo.name||lib.label(photo)} className="w-full h-52 object-cover"/><div className="p-3"><p className="text-sm font-medium">{lib.label(photo)}</p></div></div>)}</div>}

  </div>
</section><section id="functions" className="scroll-mt-28 max-w-6xl mx-auto px-4 py-16"><Rv><h2 className="display uppercase text-5xl md:text-7xl text-center">Every function</h2><p className="text-center text-forest-800/80 mt-1 mb-8">Tap a function to begin planning it.</p></Rv>
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{tiles.map(([f,n])=><Rv key={f}><button onClick={()=>pick(f)} className="group relative h-56 w-full rounded-2xl overflow-hidden text-left shadow-md"><Pic p={n} w={640} alt={f} className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition duration-700"/><div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-transparent to-transparent"/><div className="absolute bottom-3 left-3 right-3 text-white"><div className="serif text-xl leading-tight">{f}</div><div className="text-xs text-gold-400 opacity-0 group-hover:opacity-100 transition">Plan this function →</div></div></button></Rv>)}</div></section>
 <section id="gallery" className="px-4 py-16"><div className="max-w-6xl mx-auto"><Rv><p className="text-center tracking-[.3em] text-xs text-gold-500">LOVE IN</p><h2 className="display uppercase text-6xl md:text-8xl text-center mb-8">Every frame</h2></Rv>
  <div className="columns-2 md:columns-3 gap-3">{gal.map((f,k)=><Rv key={k} className="mb-3 break-inside-avoid"><div className="group relative overflow-hidden rounded-2xl shadow-md"><Pic p={galP[k]} w={800} alt={f} className="w-full min-h-[12rem] group-hover:scale-105 transition duration-700"/><div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-forest-950/80 to-transparent text-white text-sm opacity-0 group-hover:opacity-100 transition">{f}</div></div></Rv>)}</div><p className="text-center text-xs text-stone-500 mt-3">Real photographs from the Mulberry wedding collection.</p>{lib.error&&<p className="text-center text-sm text-red-600 mt-2">Photos could not be loaded. <button type="button" onClick={lib.reload} className="underline">Try again</button></p>}</div></section>
 </div>}
const R=n=>'₹'+Math.round(n||0).toLocaleString('en-IN');

const ExtraItemsList = ({ items = [], onChange }) => {
  const addItem = () => onChange([...items, { name: '', amount: 0 }]);
  const removeItem = (i) => onChange(items.filter((_, idx) => idx !== i));
  const editItem = (i, fld, val) => {
    const next = [...items];
    next[i] = { ...next[i], [fld]: val };
    onChange(next);
  };
  const total = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);

  return <div className="space-y-2 mt-2">
    {items.map((it, i) => <div key={i} className="flex gap-2 items-center">
      <input className="flex-1 border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-forest-800" placeholder="Item / Requirement" value={it.name} onChange={e => editItem(i, 'name', e.target.value)}/>
      <div className="relative w-32">
        <span className="absolute left-3 top-2 text-stone-400 text-sm">₹</span>
        <input type="number" className="w-full border border-stone-300 rounded-lg pl-6 pr-3 py-2 text-sm focus:outline-none focus:border-forest-800" placeholder="Amount" value={it.amount || ''} onChange={e => editItem(i, 'amount', e.target.value === '' ? 0 : Number(e.target.value))}/>
      </div>
      <button type="button" onClick={() => removeItem(i)} className="p-2 text-red-500 hover:bg-red-50 rounded-full transition" title="Remove item">
        <svg viewBox="0 0 20 20" className="w-5 h-5" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/></svg>
      </button>
    </div>)}
    <div className="flex items-center justify-between mt-3">
      <button type="button" onClick={addItem} className="text-forest-800 text-sm font-semibold hover:underline flex items-center gap-1"><span className="text-lg">+</span> Add More Item</button>
      {items.length > 0 && <div className="text-sm font-semibold text-stone-700">Total additional: <span className="text-forest-900">{R(total)}</span></div>}
    </div>
  </div>;
};

const FN=['Simant Pujan','Engagement','Haldi','Mehndi','Roka','Sangeet','After Party','Vidhi','Varmala','Reception','Mangalashtak'];
const CUSTOMIZE_FN=FN.filter(f=>!['Roka','Varmala'].includes(f));
const CUSTOMIZE_IMAGE_FUNCTIONS=[
 ['simant-pujan','Simant Pujan'],['engagement','Engagement'],['haldi','Haldi'],['mehndi','Mehndi'],
 ['sangeet','Sangeet'],['after-party','After Party'],['vidhi','Vidhi'],['reception','Reception'],['mangalashtak','Mangalashtak']
];
const customizeImageFunctionId=f=>CUSTOMIZE_IMAGE_FUNCTIONS.find(([,label])=>label===f)?.[0]||'';
const raw=[
['Haldi','Marigold Courtyard','Outdoor','Floral',85000,350,['Marigold canopy','Yellow drapes','Brass urli décor','Swing seating'],'#f6c344','#e8892b'],
['Haldi','Poolside Sunshine','Poolside','Modern',110000,420,['Floating florals','Cabana seating','Neon sign','Mocktail counter'],'#fde68a','#34d399'],
['Haldi','Traditional Haveli','Indoor','Traditional',70000,300,['Paper-flower backdrop','Floor cushions','Diyas'],'#fbbf24','#b45309'],
['Mehndi','Boho Mehndi Lounge','Outdoor','Modern',90000,380,['Macramé canopy','Low seating','Lanterns','Henna station'],'#34d399','#047857'],
['Mehndi','Rajasthani Tent','Indoor','Traditional',95000,400,['Printed tent','Charpai seating','Mirror-work décor'],'#f472b6','#be185d'],
['Mehndi','Floral Garden Mehndi','Outdoor','Floral',105000,430,['Floral swing','Green wall','Fairy lights'],'#86efac','#16a34a'],
['Sangeet','Royal Stage Extravaganza','Indoor','Luxury',320000,900,['LED wall','Truss lighting','Crystal chandeliers','Dance floor'],'#a78bfa','#4c1d95'],
['Sangeet','Neon Night Party','Indoor','Modern',240000,700,['Neon signage','Dynamic LEDs','Photo booth','Dance floor'],'#f0abfc','#7e22ce'],
['Sangeet','Poolside Cabaret','Poolside','Luxury',280000,820,['Floating stage','Fire lamps','Lounge seating'],'#67e8f9','#1d4ed8'],
['Vidhi','Classic Mandap','Indoor','Traditional',150000,500,['Carved mandap','Marigold garlands','Brass kalash'],'#fb923c','#9a3412'],
['Vidhi','Lotus Floral Mandap','Outdoor','Floral',210000,650,['Rose & orchid mandap','Aisle florals','Drapes'],'#fda4af','#e11d48'],
['Reception','Grand Ivory Reception','Indoor','Luxury',450000,1200,['Ivory stage','Crystal décor','Floral centrepieces','Entrance arch'],'#fef3c7','#a16207'],
['Reception','Garden Fairytale','Outdoor','Floral',380000,1000,['Floral stage','Fairy-light canopy','Table florals'],'#bbf7d0','#be123c'],
['Reception','Modern Minimal Chic','Indoor','Modern',300000,850,['Geometric backdrop','Warm uplighting','Acrylic signage'],'#e7e5e4','#57534e'],
['Simant Pujan','Sacred Kalash Corner','Indoor','Traditional',60000,250,['Kalash & mango-leaf décor','Rangoli border','Brass diyas','Floor seating'],'#fbbf24','#92400e'],
['Simant Pujan','Marigold Haveli Pujan','Outdoor','Floral',75000,280,['Marigold toran','Floral puja stage','Chowki seating'],'#fb923c','#b45309'],
['Engagement','Rose Gold Ring Ceremony','Indoor','Luxury',180000,700,['Rose-gold stage','Crystal chandeliers','Ring table','Floral entrance'],'#fecdd3','#9f1239'],
['Engagement','Garden Ring Ceremony','Outdoor','Floral',150000,600,['Floral arch','Pastel florals','Fairy-light canopy'],'#fbcfe8','#be185d'],
['Engagement','Minimal Mirror Engagement','Indoor','Modern',130000,550,['Mirror backdrop','Warm uplighting','Acrylic signage'],'#e7e5e4','#44403c'],
['Roka','Intimate Roka Setup','Indoor','Traditional',45000,200,['Sofa seating','Thali décor','Drapes & diyas'],'#fcd34d','#7c2d12'],
['Roka','Floral Roka Lounge','Indoor','Floral',55000,230,['Floral backdrop','Lounge seating','Table florals'],'#fda4af','#9d174d'],
['After Party','Neon Lounge After Party','Indoor','Modern',200000,650,['Neon signage','LED dance floor','Lounge seating','Bar counter'],'#67e8f9','#6d28d9'],
['After Party','Poolside Glow Party','Poolside','Luxury',260000,780,['Floating lights','Cabana lounges','DJ stage','Fire lamps'],'#5eead4','#1e3a8a'],
['Varmala','Golden Ring Varmala Entry','Outdoor','Luxury',140000,300,['Golden ring frame','Cold-pyro effects','Petal shower','Raised stage'],'#fde68a','#b45309'],
['Varmala','Floral Swing Varmala','Outdoor','Floral',110000,250,['Floral swing','Aisle florals','Stage drapes'],'#fbcfe8','#15803d'],
['Mangalashtak','Traditional Mangalashtak Mandap','Indoor','Traditional',90000,320,['Carved mandap','Marigold garlands','Brass kalash','Chowki seating'],'#fb923c','#7c2d12'],
['Mangalashtak','Floral Mangalashtak Stage','Outdoor','Floral',105000,350,['Floral stage','Aisle décor','Drapes','Fairy lights'],'#fda4af','#166534'],
['Simant Pujan','Contemporary Gold Frames','Indoor','Contemporary',70000,280,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Engagement','Contemporary Gold Frames','Indoor','Contemporary',170000,650,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Haldi','Contemporary Gold Frames','Indoor','Contemporary',95000,380,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Mehndi','Contemporary Gold Frames','Indoor','Contemporary',100000,400,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Roka','Contemporary Gold Frames','Indoor','Contemporary',60000,230,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Sangeet','Contemporary Gold Frames','Indoor','Contemporary',260000,780,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['After Party','Contemporary Gold Frames','Indoor','Contemporary',230000,700,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Vidhi','Contemporary Gold Frames','Indoor','Contemporary',160000,520,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Varmala','Contemporary Gold Frames','Indoor','Contemporary',130000,300,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Reception','Contemporary Gold Frames','Indoor','Contemporary',340000,950,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e'],
['Mangalashtak','Contemporary Gold Frames','Indoor','Contemporary',100000,340,['Gold metal frames','Candle & crystal accents','Pastel floral clusters','Mirror-finish floor'],'#fde68a','#92400e']];
const T0=raw.map((r,i)=>({id:i,fn:r[0],name:r[1],loc:r[2],style:r[3],price:r[4],pg:r[5],items:r[6],c:[r[7],r[8]],on:true,desc:`${r[3]} ${r[2].toLowerCase()} concept for ${r[0]}, featuring ${r[6].slice(0,2).join(' and ').toLowerCase()}.`}));
const A=[{n:'Extra floral arch',p:12000},{n:'LED wall panel',p:6500},{n:'Photo booth',p:25000},{n:'Cold-pyro effects (set)',p:18000},{n:'Extra round table setup',p:3500}];
const V0=[{id:0,name:'Big Pool',cap:300,kind:'Poolside',c:['#7dd3fc','#075985']},{id:1,name:'Swimming Pool',cap:200,kind:'Poolside',c:['#7dd3fc','#075985']},{id:2,name:'Vrindavan Lawn',cap:800,kind:'Outdoor lawn',c:['#86efac','#166534']},{id:3,name:'Peshwa Lawn',cap:600,kind:'Outdoor lawn',c:['#86efac','#166534']},{id:4,name:'Regal Hall',cap:400,kind:'Indoor hall',c:['#fcd34d','#92400e']},{id:5,name:'Crystal Hall',cap:350,kind:'Indoor hall',c:['#fcd34d','#92400e']},{id:6,name:'Indraprastha Lawn',cap:1000,kind:'Outdoor lawn',c:['#86efac','#166534']},{id:7,name:'Stone Palace',cap:500,kind:'Heritage palace',c:['#fda4af','#9f1239']},{id:8,name:'Queen Palace',cap:450,kind:'Heritage palace',c:['#fda4af','#9f1239']},{id:9,name:'Radha Krishna Mandir',cap:150,kind:'Temple venue',c:['#fdba74','#9a3412']},{id:10,name:'Imperial Lawn',cap:700,kind:'Outdoor lawn',c:['#86efac','#166534']}];
const mk=(g,loc,style)=>({venue:{Indoor:4,Outdoor:2,Poolside:0}[loc],theme:null,guests:g,loc,style,stage:'Premium',seating:'Round tables',lighting:'Warm',extra:'',extraItems:[]});
const STY=['Traditional','Floral','Modern','Luxury','Contemporary'];
const locOf=v=>/pool/i.test(v.name+v.kind)?'Poolside':/lawn|outdoor/i.test(v.name+v.kind)?'Outdoor':'Indoor';
const DF={Haldi:['Outdoor','Floral'],Mehndi:['Outdoor','Modern'],Sangeet:['Indoor','Luxury'],Reception:['Indoor','Luxury'],Engagement:['Indoor','Luxury'],'After Party':['Indoor','Modern'],Varmala:['Outdoor','Luxury']};
const dflt=(f,g)=>mk(g,...(DF[f]||['Indoor','Traditional']));
const ST=['New','In Review','Quote Sent','Approved','Declined','Closed'];
const seed=[
{id:'ENQ-1001',culture:'Maharashtrian',name:'Aarav & Meera Deshmukh',phone:'+91 98220 11122',email:'meera@example.com',date:'2027-02-14',vpref:'Outdoor lawn',budget:1200000,guests:500,fns:['Haldi','Sangeet','Reception'],req:{Haldi:mk(150,'Outdoor','Floral'),Sangeet:mk(400,'Indoor','Luxury'),Reception:mk(500,'Indoor','Luxury')},cart:[{k:'t',id:0,qty:1},{k:'t',id:6,qty:1},{k:'t',id:11,qty:1},{k:'a',id:1,qty:4}],venue:0,adj:0,disc:{t:'%',v:0},status:'New'},
{id:'ENQ-1002',culture:'Kannada',name:'Rohan Kulkarni',phone:'+91 99700 55631',email:'rohan.k@example.com',date:'2027-01-22',vpref:'Poolside',budget:700000,guests:220,fns:['Mehndi','Vidhi'],req:{Mehndi:mk(200,'Poolside','Modern'),'Vidhi':mk(220,'Indoor','Traditional')},cart:[{k:'t',id:3,qty:1},{k:'t',id:9,qty:1},{k:'a',id:2,qty:1}],venue:2,adj:-5000,disc:{t:'%',v:5},status:'In Review'},
{id:'ENQ-1003',culture:'Maharashtrian',name:'Sneha & Pratik Joshi',phone:'+91 90110 88420',email:'sneha.j@example.com',date:'2026-12-05',vpref:'Indoor hall',budget:500000,guests:300,fns:['Reception'],req:{Reception:mk(300,'Indoor','Modern')},cart:[{k:'t',id:13,qty:1},{k:'a',id:4,qty:6}],venue:1,adj:0,disc:{t:'₹',v:10000},status:'Quote Sent'}];
const blank={step:1,culture:'',cname:'',reg:'',allFn:false,ai:null,name:'',phone:'',email:'',date:'',vpref:'Outdoor lawn',budget:800000,guests:200,fns:[],req:{},sub:0,cart:[],venue:0,adj:0,disc:{t:'%',v:0},cmp:[],showAll:false,done:null};
function calc(d,T){
 const inQ=c=>{if(c.k!=='t'||c.ph==null)return true;const f=T[c.id].fn,cs=d.cart.filter(x=>x.k==='t'&&x.ph!=null&&T[x.id].fn===f);return cs.length===1||(d.req[f]||{}).final===c.ph};
 const lines=d.cart.map((c,ci)=>({c,ci})).filter(o=>inQ(o.c)).map(({c,ci})=>{if(c.k==='t'){const t=T[c.id],g=d.req[t.fn]?.guests||d.guests||100;return{...c,ci,label:c.ph!=null?`${t.fn} décor — ${d.req[t.fn]?.style||t.style} style`:`${t.name} — ${t.fn}`,note:`Package ${R(t.price)} + ${R(t.pg)}/guest × ${g}`,unit:t.price+t.pg*g,amt:(t.price+t.pg*g)*c.qty}}
 if(c.k==='x'){const it=RC.items[c.item],row=it?(it.r.find(r=>r[0]===c.spec)||it.r[0]):null,lr=row&&typeof row[2]==='number'?row[2]:null,od=c.od!==undefined&&c.od!==null&&c.od!==''?+c.od:null,pr=od!==null?od:(lr||0);return{...c,ci,label:c.item+(c.spec?' — '+c.spec:''),note:c.fn+' · '+((row&&row[1])||'unit')+(od===null&&lr===null?' · rate to be confirmed by Mulberry':''),unit:pr,amt:pr*c.qty}}
 if(c.k==='g'){const pr=Math.max(0,+c.price||0);return{...c,ci,label:c.title||'Gallery upgrade',note:(c.fn||'Function')+' · optional gallery upgrade',unit:pr,amt:pr*c.qty}}
 if(c.k==='d')return{...c,ci,label:`${c.fn} · ${c.section}`,note:`Finalized Drive photo: ${c.title}`,unit:0,amt:0};
 const a=A[c.id];return{...c,ci,label:a.n,note:'Variable item',unit:a.p,amt:a.p*c.qty}});

 // Add extra items from requirements
 (d.fns||[]).forEach(f => {
  const r = d.req[f];
  if (r && Array.isArray(r.extraItems)) {
   r.extraItems.forEach((it, idx) => {
    if (it.name || it.amount) {
     lines.push({
      k: 'ei',
      fn: f,
      idx,
      label: it.name || 'Additional requirement',
      note: f + ' · Extra requirement',
      qty: 1,
      unit: Number(it.amount) || 0,
      amt: Number(it.amount) || 0
     });
    }
   });
  }
 });
 const sub=lines.reduce((s,l)=>s+l.amt,0),disc=d.disc.t==='%'?sub*d.disc.v/100:+d.disc.v||0,base=Math.max(0,sub+(+d.adj||0)-disc),extra=base*.03,gst=(base+extra)*.18;
 return{lines,sub,disc,base,extra,gst,total:base+extra+gst}}
const Btn=({p,...x})=><button {...x} className={(p?'bg-forest-800 text-white hover:bg-forest-900':'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50')+' px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40 '+(x.className||'')}/>;
const In=({l,err,...p})=>{const [t,setT]=useState(false);return <label className="block text-sm"><span className="text-stone-600">{l}</span><input {...p} aria-invalid={t&&!!err} onBlur={()=>setT(true)} className="mt-1 w-full border border-stone-300 rounded-lg px-3 py-2 bg-white"/>{t&&<FieldMsg m={err}/>}</label>};
const Sel=({l,o,...p})=><label className="block text-sm"><span className="text-stone-600">{l}</span><select {...p} className="mt-1 w-full border border-stone-300 rounded-lg px-3 py-2 bg-white">{o.map(x=><option key={x}>{x}</option>)}</select></label>;
const Card=({children,className=''})=><div className={'bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-md transition-shadow p-5 '+className}>{children}</div>;
const Swatch=({c,h='h-28',label,imgs,onOpen})=>{const has=!!(imgs&&imgs.some(Boolean)),count=has?Math.min(3,imgs.length):3;return <div className="flex gap-1">{Array.from({length:count},(_,i)=>{const st=has?{backgroundImage:bgImg(imgs[i],480,c)}:{background:`linear-gradient(${120+i*40}deg,${c[0]},${c[1]})`};const cls='flex-1 rounded-lg bg-cover bg-center hover:brightness-110 transition '+h+' flex items-end p-1 text-[9px] text-white/90 [text-shadow:0_1px_2px_#000]';return has?<button type="button" key={i} onClick={()=>onOpen&&onOpen(i)} aria-label={'Enlarge photo '+(i+1)} className={cls+' cursor-zoom-in'} style={st}>{i===0&&'Click to enlarge'}</button>:<div key={i} className={cls} style={st}>{i===0&&(label||'Sample visual')}</div>})}</div>};

function Quote({d,set,T,ed,admin}){
 const q=calc(d,T);
 const setQ=(l,v)=>{
  if(l.k==='ei'){
   const next=[...(d.req[l.fn].extraItems||[])];
   next[l.idx]={...next[l.idx],amount:Number(v)||0};
   set({req:{...d.req,[l.fn]:{...d.req[l.fn],extraItems:next}}});
  } else {
   set({cart:d.cart.map((c,j)=>j===l.ci?{...c,qty:Math.max(1,+v||1)}:c)});
  }
 };
 const remove=(l)=>{
  if(l.k==='ei'){
   set({req:{...d.req,[l.fn]:{...d.req[l.fn],extraItems:d.req[l.fn].extraItems.filter((_,idx)=>idx!==l.idx)}}});
  } else {
   set({cart:d.cart.filter((_,j)=>j!==l.ci),...(l.k==='d'?{decorFinals:Object.fromEntries(Object.entries(d.decorFinals||{}).filter(([key])=>key!==l.id)),decorSelections:Object.fromEntries(Object.entries(d.decorSelections||{}).filter(([key])=>key!==l.id))}:{})});
  }
 };

 return <div className="text-sm">
  <table className="w-full"><thead><tr className="text-left text-stone-500 border-b"><th className="py-2">Item</th><th>Qty</th><th className="text-right">Amount</th></tr></thead><tbody>
  {q.lines.map((l,i)=><tr key={i} className="border-b align-top"><td className="py-2">{l.ph!=null&&<Pic k={l.ph} w={320} alt=""  className="w-12 h-12 rounded-lg object-cover float-left mr-2"/>}<b>{l.label}</b><div className="text-xs text-stone-500">{l.note}</div>{admin&&l.k==='x'&&<input type="number" placeholder="Override rate (₹)" value={l.od??''} onChange={e=>set({cart:d.cart.map((c,j)=>j===l.ci?{...c,od:e.target.value===''?null:+e.target.value}:c)})} className="mt-1 w-36 border border-stone-300 rounded px-2 py-1 text-xs"/>}</td>
   <td>{ed?<span className="flex gap-1 items-center"><input type="number" min="1" value={l.qty} onChange={e=>setQ(l,e.target.value)} className="w-16 border rounded px-2 py-1"/><button title="Remove line" className="text-red-700 px-1" onClick={()=>remove(l)}>✕</button></span>:l.qty}</td><td className="text-right">{R(l.amt)}</td></tr>)}
  </tbody></table>
  <div className="mt-3 space-y-1">
   <div className="flex justify-between"><span>Subtotal</span><span>{R(q.sub)}</span></div>
   <div className="flex justify-between items-center"><span>Manual adjustment (±)</span>{ed?<input type="number" value={d.adj} onChange={e=>set({adj:+e.target.value})} className="w-28 border rounded px-2 py-1 text-right"/>:<span>{R(d.adj)}</span>}</div>
   <div className="flex justify-between items-center"><span>Discount</span>{ed?<span className="flex gap-1"><select value={d.disc.t} onChange={e=>set({disc:{...d.disc,t:e.target.value}})} className="border rounded px-1"><option>%</option><option>₹</option></select><input type="number" min="0" value={d.disc.v} onChange={e=>set({disc:{...d.disc,v:+e.target.value}})} className="w-20 border rounded px-2 py-1 text-right"/></span>:<span>− {R(q.disc)}</span>}</div>
   {ed&&<div className="text-right text-xs text-stone-500">= − {R(q.disc)}</div>}
   <div className="flex justify-between"><span>Logistics & setup (3%)</span><span>{R(q.extra)}</span></div>
   <div className="flex justify-between"><span>GST (18%)</span><span>{R(q.gst)}</span></div>
   <div className="flex justify-between text-lg font-semibold border-t pt-2"><span>Estimated total</span><span>{R(q.total)}</span></div>
  </div>
  <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2 mt-3">ESTIMATE ONLY — not a confirmed booking or final quotation until approved by the company. Rates and tax % are demo values.</p></div>}

function Plan({guests,fn,theme,venue}){
 const n=Math.max(1,Math.min(Math.ceil(guests/8),48)),cols=Math.ceil(Math.sqrt(n*1.7)),rows=Math.ceil(n/cols),cw=540/cols,rh=Math.min(80,280/rows);
 const c=theme?theme.c:['#d6d3d1','#78716c'];
 return <svg viewBox="0 0 620 440" className="w-full rounded-xl border bg-stone-50">
  <defs><linearGradient id="sg"><stop offset="0" stopColor={c[0]}/><stop offset="1" stopColor={c[1]}/></linearGradient></defs>
  <rect x="8" y="8" width="604" height="424" rx="12" fill="#fff" stroke="#a8a29e"/>
  <rect x="190" y="22" width="240" height="46" rx="8" fill="url(#sg)"/><text x="310" y="50" textAnchor="middle" fontSize="12" fill="#fff">STAGE{theme?' · '+theme.name:''}</text>
  <rect x="250" y="78" width="120" height="22" rx="4" fill="#e7e5e4"/><text x="310" y="93" textAnchor="middle" fontSize="10" fill="#57534e">Dance floor / aisle</text>
  {Array.from({length:n},(_,i)=>{const cx=40+cw*(i%cols)+cw/2,cy=125+rh*Math.floor(i/cols)+rh/2;return <g key={i}>
   {Array.from({length:8},(_,k)=><circle key={k} cx={cx+Math.cos(k*Math.PI/4)*19} cy={cy+Math.sin(k*Math.PI/4)*19} r="3.5" fill="#78716c"/>)}
   <circle cx={cx} cy={cy} r="12" fill={c[1]} opacity=".85"/></g>})}
  <text x="20" y="428" fontSize="10" fill="#78716c">ILLUSTRATIVE 2D layout — {n} round tables × 8 seats for {guests} guests ({fn}) · {venue.name}. Not to scale; real venue models/Three.js can replace this later.</text></svg>}

function Scene3D({guests,c,style,kind,vname}){
 const ref=useRef(null);
 useEffect(()=>{
  const el=ref.current,TH=window.THREE;if(!el||!TH)return;
  let r;try{r=new TH.WebGLRenderer({antialias:true})}catch(e){el.textContent='3D view is not supported in this browser. Use the 2D plan.';return}
  const w=el.clientWidth||600,h=420,k=((kind||'')+(vname||'')).toLowerCase();
  const env=/pool/.test(k)?'pool':/lawn|outdoor|garden|resort/.test(k)?'out':'in';
  const n=Math.max(1,Math.min(Math.ceil(guests/8),48)),cols=Math.ceil(Math.sqrt(n*1.4)),rows=Math.ceil(n/cols),sp=4.4,ox=env==='pool'?5:0,W=Math.max(cols*sp+8,26)+ox*2,D=rows*sp+26;
  r.setSize(w,h);el.innerHTML='';el.appendChild(r.domElement);r.domElement.style.display='block';
  const sc=new TH.Scene();sc.background=new TH.Color(env==='in'?'#2b2530':'#bfe3f5');
  const cam=new TH.PerspectiveCamera(50,w/h,.1,400);
  sc.add(new TH.HemisphereLight('#ffffff','#665544',env==='in'?.6:.95));
  const dl=new TH.DirectionalLight('#fff4e0',.6);dl.position.set(10,25,15);sc.add(dl);
  if(env==='in'){const pl=new TH.PointLight('#ffe2b0',.9,80);pl.position.set(0,8,0);sc.add(pl)}
  const M=(col,o)=>new TH.MeshStandardMaterial(Object.assign({color:col,roughness:.7},o||{}));
  const box=(a,b,c2,m,x,y,z)=>{const o=new TH.Mesh(new TH.BoxGeometry(a,b,c2),m);o.position.set(x,y,z);sc.add(o);return o};
  const cyl=(rt,rb,ht,m,x,y,z)=>{const o=new TH.Mesh(new TH.CylinderGeometry(rt,rb,ht,16),m);o.position.set(x,y,z);sc.add(o);return o};
  const sph=(rad,m,x,y,z)=>{const o=new TH.Mesh(new TH.SphereGeometry(rad,12,10),m);o.position.set(x,y,z);sc.add(o);return o};
  const glow=(col)=>M(col,{emissive:col,emissiveIntensity:.9});
  if(env!=='in')box(W+160,.1,D+160,M('#6fae62'),0,-.25,0);
  box(W,.2,D,M(env==='in'?'#8a6a4a':env==='pool'?'#d8cbb0':'#79b36a'),0,-.1,0);
  if(env==='pool')box(8,.05,D-8,M('#3aa3d6',{roughness:.15,metalness:.1}),-W/2+6,.03,0);
  if(env==='in'){const wm=M('#e9dfd0');box(W,10,.3,wm,0,5,-D/2);box(.3,10,D,wm,-W/2,5,0);box(.3,10,D,wm,W/2,5,0)}
  else for(let i=0;i<14;i++){const a=i/14*6.283,q=Math.max(W,D)*.75,x=Math.cos(a)*q,z=Math.sin(a)*q;cyl(.3,.4,3,M('#6b4a2b'),x,1.5,z);const t=new TH.Mesh(new TH.ConeGeometry(2.2,6,10),M('#2f7a3a'));t.position.set(x,5.5,z);sc.add(t)}
  const sz=-D/2+4,sw=Math.min(14,W-6);
  box(sw,.7,5,M('#3b2f2f'),0,.35,sz);box(sw,6.5,.3,M(c[1]),0,3.95,sz-2.4);box(sw-2,5.4,.3,glow(c[0]),0,3.9,sz-2.2);
  box(8,.05,6,M('#1c1917',{emissive:c[1],emissiveIntensity:.35}),0,.03,sz+7);
  const fl=(x,y,z,i)=>sph(.22,glow(['#ffffff',c[0],'#ffd9a0'][i%3]),x,y,z);
  if(style==='Luxury')for(let i=-1;i<=1;i++){sph(.7,glow('#ffe9b0'),i*W/4,6.5,0);cyl(.03,.03,3,M('#aaa'),i*W/4,8.2,0)}
  else if(style==='Floral')for(let i=0;i<40;i++){const x=(i/39-.5)*(sw-1),y=.9+(Math.sin(i*12.9)+1)*2.2;sph(.45,M(['#fff',c[0],c[1]][i%3]),x,y,sz-1.9)}
  else if(style==='Traditional'){[-1,1].forEach(s=>[0,1].forEach(j=>cyl(.25,.25,5,M(c[0]),s*(sw/2-1),3,sz+(j?1.6:-1.6))));box(sw,.5,5,M(c[0]),0,5.7,sz)}
  else for(let i=-3;i<=3;i++)box(.3,.3,D*.6,glow(c[0]),i*W/9,6.5,0);
  for(let z=-D/2+10;z<D/2-3;z+=7)for(let i=0;i<14;i++)fl((i/13-.5)*(W-3),5.2+Math.sin(i)*.3,z,i);
  for(let i=0;i<n;i++){const x=(i%cols-(cols-1)/2)*sp+ox,z=sz+11+Math.floor(i/cols)*sp;
   cyl(.08,.08,.75,M('#444'),x,.38,z);cyl(.95,.95,.8,M(c[1]),x,.4,z);sph(.35,glow(c[0]),x,1.1,z);
   for(let q=0;q<8;q++){const a=q*.785;box(.45,.9,.45,M('#f5efe6'),x+Math.cos(a)*1.45,.45,z+Math.sin(a)*1.45)}}
  const st={th:.45,ph:1.05,rad:Math.max(W,D)*.85};
  const draw=()=>{cam.position.set(st.rad*Math.sin(st.ph)*Math.sin(st.th),st.rad*Math.cos(st.ph)+1,st.rad*Math.sin(st.ph)*Math.cos(st.th));cam.lookAt(0,1.5,0);r.render(sc,cam)};
  let dn=false,lx=0,ly=0;const cv=r.domElement;cv.style.touchAction='none';
  const pd=e=>{dn=true;lx=e.clientX;ly=e.clientY},pu=()=>{dn=false},
   pm=e=>{if(!dn)return;st.th-=(e.clientX-lx)*.008;st.ph=Math.min(1.5,Math.max(.25,st.ph-(e.clientY-ly)*.006));lx=e.clientX;ly=e.clientY;draw()},
   wh=e=>{e.preventDefault();st.rad=Math.min(Math.max(W,D)*1.6,Math.max(8,st.rad*(1+e.deltaY*.001)));draw()};
  cv.addEventListener('pointerdown',pd);window.addEventListener('pointerup',pu);cv.addEventListener('pointermove',pm);cv.addEventListener('wheel',wh,{passive:false});
  draw();
  return()=>{cv.removeEventListener('pointerdown',pd);window.removeEventListener('pointerup',pu);cv.removeEventListener('pointermove',pm);cv.removeEventListener('wheel',wh);r.dispose()};
 },[guests,c[0],c[1],style,kind,vname]);
 return <div><div ref={ref} className='w-full rounded-xl border overflow-hidden cursor-grab bg-stone-200' style={{height:420}}/><p className='text-xs text-stone-500 mt-2'>ILLUSTRATIVE 3D preview: drag to rotate, scroll to zoom. Built from the venue type, guest count and the chosen theme style and colours. It is not a photo or scan of the real venue.</p></div>}

// Photo pop-up for the Inspiration step: opens over the page exactly where you are, page does not move or jump.
function PhotoPopup({k,label,onPrev,onNext,onClose}){
 const fn=useRef({});fn.current={onPrev,onNext,onClose};
 useEffect(()=>{const b=document.body,o=b.style.overflow,pr=b.style.paddingRight,sw=window.innerWidth-document.documentElement.clientWidth;
  b.style.overflow='hidden';if(sw>0)b.style.paddingRight=sw+'px'; // lock the page behind (no scroll jump, no layout shift)
  const h=e=>{if(e.key==='Escape')fn.current.onClose();else if(e.key==='ArrowRight')fn.current.onNext();else if(e.key==='ArrowLeft')fn.current.onPrev()};
  document.addEventListener('keydown',h);
  return()=>{document.removeEventListener('keydown',h);b.style.overflow=o;b.style.paddingRight=pr}},[]);
 return ReactDOM.createPortal(<div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
  <div className="pop bg-white rounded-2xl p-2 w-[min(94vw,640px)]" onClick={e=>e.stopPropagation()}>
   <button type="button" onClick={onNext} aria-label="Show next photo" className="block w-full bg-stone-900 rounded-xl overflow-hidden cursor-pointer"><Pic k={k} w={1200} key={k} alt="Decoration photo" className="pop w-full object-contain" style={{height:'min(72vh,560px)'}}/></button>
   <div className="flex items-center justify-between gap-2 px-2 pt-2 flex-wrap"><div className="text-xs text-stone-500">{label}</div><div className="flex gap-2"><Btn onClick={onPrev} aria-label="Previous photo">←</Btn><Btn onClick={onNext} aria-label="Next photo">→</Btn><Btn p onClick={onClose}>Close</Btn></div></div>
  </div></div>,document.body)}

function Client({S,up,onSignIn,onDrafts,onExplorePackages,canCompareDrafts}){const lib=usePhotos(),{api,auth}=useAuth(),[sending,setSending]=useState(false),[thanks,setThanks]=useState(null);
 const [customizeImages,setCustomizeImages]=useState([]),[customizeImagesError,setCustomizeImagesError]=useState('');
 useEffect(()=>{let live=true;apiCall('/api/package-images?galleryPart=customize')
  .then(r=>{if(live)setCustomizeImages(r.data||[])})
  .catch(e=>{if(live)setCustomizeImagesError(e.message)})
  .finally(()=>{});return()=>{live=false}},[]);
 const d=S.draft,T=S.T;
 const set=p=>up(s=>({...s,draft:{...s.draft,...p}}));
 const setReq=(f,p)=>set({req:{...d.req,[f]:{...d.req[f],...p}}});
 useEffect(()=>{
  const fns=d.fns.filter(f=>CUSTOMIZE_FN.includes(f));
  if(fns.length===d.fns.length)return;
  const removed=new Set(d.fns.filter(f=>!CUSTOMIZE_FN.includes(f)));
  const req=Object.fromEntries(Object.entries(d.req).filter(([f])=>!removed.has(f)));
  const cart=d.cart.filter(item=>{
   const fn=item.k==='t'&&T[item.id]?T[item.id].fn:item.fn;
   return !removed.has(fn);
  });
  set({fns,req,cart,sub:Math.min(d.sub||0,Math.max(fns.length-1,0))});
 },[d.fns,d.req,d.cart]);
 const chooseStyle=(f,style)=>{
  const current=d.req[f]||{};
  if(current.style===style){setReq(f,{style,theme:null});return}
  set({
   req:{...d.req,[f]:{...current,style,theme:null,sel:[],final:null}},
   cart:d.cart.filter(item=>!(item.k==='t'&&item.ph!=null&&T[item.id]&&T[item.id].fn===f))
  });
 };
 useEffect(()=>{
  if(lib.loading||lib.error)return;
  const allowedByFunction=new Map(d.fns.map(fn=>[fn,new Set(lib.functionPhotos(fn).map(photo=>String(photo.id)))]));
  const req={...d.req};let changed=false;
  for(const fn of d.fns){
   const current=req[fn]||{},allowed=allowedByFunction.get(fn);
   if(Array.isArray(current.sel)){
    const sel=current.sel.filter(id=>allowed.has(String(id)));
    if(sel.length!==current.sel.length){req[fn]={...current,sel};changed=true}
   }
   if(current.final!=null&&!allowed.has(String(current.final))){
    req[fn]={...(req[fn]||current),final:null};changed=true
   }
  }
  const cart=d.cart.filter(item=>{
   if(item.k==='g'){changed=true;return false}
   if(item.k!=='t'||item.ph==null)return true;
   const fn=T[item.id]&&T[item.id].fn;
   return !allowedByFunction.has(fn)||allowedByFunction.get(fn).has(String(item.ph));
  });
  if(cart.length!==d.cart.length)changed=true;
  if(changed)set({req,cart});
 },[lib.loading,lib.error,d.fns.join('|'),d.req,d.cart]);
 const [det,setDet]=useState(null);
 const [tab,setTab]=useState(null);
 const steps=['Details','Functions','Requirements','Inspiration','Add more?','Venue','Review','Quotation'];
 const go=n=>set({step:n});
 const toggleFn=f=>{const on=d.fns.includes(f);set({fns:on?d.fns.filter(x=>x!==f):[...d.fns,f],req:on?d.req:{...d.req,[f]:d.req[f]||dflt(f,d.guests)}})};
 const add=id=>!d.cart.some(c=>c.k==='t'&&c.id===id)&&set({cart:[...d.cart,{k:'t',id,qty:1}]});
 const addP=(id,ph)=>!d.cart.some(c=>c.k==='t'&&c.id===id&&c.ph===ph)&&set({cart:[...d.cart,{k:'t',id,ph,qty:1}]});
 const addA=id=>d.cart.some(c=>c.k==='a'&&c.id===id)?null:set({cart:[...d.cart,{k:'a',id,qty:1}]});
 const cmp=id=>set({cmp:d.cmp.includes(id)?d.cmp.filter(x=>x!==id):[...d.cmp.slice(-1),id]});
 const fcur=d.fns[d.sub]||d.fns[0];
 const next=()=>{if(d.step===2){const i=d.fns.findIndex(f=>!(d.req[f]||{}).final);set({step:3,sub:i<0?0:i})}else if(d.step===1){go(2);if(!aiL&&!busy)askAI()}else if(d.step===4&&d.ret)set({step:d.ret,ret:null});else go(d.step+1)};
 const back=()=>{if(d.step===3&&d.sub>0)set({step:5,sub:d.sub-1});else go(d.step-1)};
 const cand=f=>d.cart.filter(c=>c.k==='t'&&c.ph!=null&&T[c.id].fn===f);
 const pend=d.fns.filter(f=>{const L=cand(f);return L.length>1&&!L.some(c=>c.ph===(d.req[f]||{}).final)});
 const styleFinal=fcur&&(d.req[fcur]||{}).final,styleImages=fcur?lib.functionPhotoKeys(fcur):[];
 const ok=[d.name&&!phoneErr(d.phone)&&!emailErr(d.email)&&d.date&&d.culture&&(d.culture!=='Other / Custom'||d.cname),d.fns.length>0,d.fns.length>0,styleFinal!=null&&styleImages.includes(String(styleFinal)),1,1,1,1][d.step-1];
 const hint=['Fill in name, a valid 10-digit phone, a valid email (if given), event date and culture to continue','Select at least one function to continue','Select at least one function first','Finalize one image (use Select, Compare and Finalize) to continue','','',''][d.step-1];
 const maxG=Math.max(d.guests,...d.fns.map(f=>d.req[f]?.guests||0));
 const [pf,setPf]=useState(null);const [vw,setVw]=useState('3d');const [lb,setLb]=useState(null);const [mo,setMo]=useState({});const [cs,setCs]=useState({});const [vc,setVc]=useState({});const [cp,setCp]=useState({});const [ask,setAsk]=useState(null);const [busy,setBusy]=useState(false),[submitError,setSubmitError]=useState('');
 const cn=d.culture==='Other / Custom'?(d.cname||'your culture'):d.culture;const cu=CU[d.culture];const aiL=d.ai&&d.ai.c===cn?d.ai:null;
 const rec=(aiL?aiL.list.map(x=>x.name):(cu?cu.f:CUSTOMIZE_FN)).filter(f=>CUSTOMIZE_FN.includes(f));const aiF=f=>aiL&&aiL.list.find(x=>x.name===f);
 const alias=f=>(aiF(f)&&aiF(f).local)||(cu&&cu.a[f])||'';const vis=CUSTOMIZE_FN.filter(f=>d.allFn||rec.includes(f)),covers=lib.uniqueCovers(vis);
 const askAI=async()=>{setBusy(true);try{const sm=window.claude&&await window.claude.use('sample');if(!sm)return;
  const r=await askJ(sm,'You are an Indian wedding planning assistant. Community: '+cn+(d.reg?', sub-community or region: '+d.reg:'')+'. From ONLY this list of functions: '+CUSTOMIZE_FN.join(', ')+', choose the ones this community traditionally celebrates around a wedding. Reply with ONLY JSON like {"functions":[{"name":"exact name from list","local":"local name of the ritual or empty","why":"max 14 words"}],"note":"one sentence on customs"}',{modelTier:'quick'});
  const list=((r&&r.functions)||[]).filter(x=>CUSTOMIZE_FN.includes(x.name));if(!list.length)throw 0;set({ai:{c:cn,list,note:r.note||''},allFn:false})}
  catch(e){console.warn('AI function suggestions are unavailable:',e&&e.message||e)}finally{setBusy(false)}};
 const selRec=()=>{const add=rec.filter(f=>!d.fns.includes(f));set({fns:[...d.fns,...add],req:{...d.req,...Object.fromEntries(add.filter(f=>!d.req[f]).map(f=>[f,dflt(f,d.guests)]))}})};const pfn=pf&&d.fns.includes(pf)?pf:d.fns[0];
 const customPayload=()=>({kind:'custom',name:d.name,culture:cn,phone:d.phone,email:d.email,date:d.date,fns:d.fns,req:d.req,cart:d.cart,venue:(d.req[d.fns[0]]||{}).venue??d.venue,adj:d.adj,disc:d.disc,quote:calc(d,T)});
 const submitEnquiry=async()=>{
  if(sending)return;
  if(!auth){setSubmitError('Please sign in from the account menu before submitting your enquiry.');return}
  setSending(true);setSubmitError('');
  try{
   const payload=customPayload();
   const r=await api('/api/enquiries',{method:'POST',body:{data:payload}}),id=r.data.appId;
   up(s=>({...s,enq:[{...payload,id,pdfReference:r.data.pdfReference,status:'New',createdAt:new Date().toISOString()},...s.enq],draft:{...s.draft,done:id,pdfReference:r.data.pdfReference}}));
   setThanks({id,phone:payload.phone,name:payload.name,wa:r.data.whatsapp,waTeam:r.data.whatsappNotification});
  }catch(error){setSubmitError('Could not submit your enquiry: '+error.message)}finally{setSending(false)}
 };
 const pth=d.cart.map(c=>c.k==='t'?T[c.id]:null).find(t=>t&&t.fn===pfn);
 if(d.done)return <><Card className="max-w-xl mx-auto text-center"><h2 className="serif text-3xl">Thank you for planning your special day with us</h2><p className="mt-3 text-stone-600">Your enquiry <b>{d.done}</b> has been received. Our team will connect with you soon so we can plan everything together.</p><p className="mt-2 text-sm text-stone-500">You can follow its progress anytime from the profile icon at the top right. This is an estimate request — nothing is booked or paid yet.</p><div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center"><ChatBtn text={'Hi Mulberry team, my enquiry ID is '+d.done+'. I would like to discuss my plans.'}/><Btn p onClick={()=>set({...blank,done:null})}>Plan another event</Btn><Btn onClick={onExplorePackages}>Explore Packages</Btn>{canCompareDrafts&&<Btn onClick={onDrafts}>Choose between my drafts</Btn>}</div></Card>
  {thanks&&ReactDOM.createPortal(<div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Enquiry received" onClick={()=>setThanks(null)}><div className="pop w-[min(94vw,440px)] rounded-3xl bg-white shadow-2xl p-6 text-center" onClick={e=>e.stopPropagation()}><div className="mx-auto mb-3 w-14 h-14 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center text-2xl">✓</div><h3 className="serif text-3xl text-forest-900">Thank you{thanks.name?', '+String(thanks.name).split(' ')[0]:''}!</h3><p className="mt-2 text-stone-600">Thank you for planning your special day with us. Your enquiry <b>{thanks.id}</b> is saved in Mulberry's Admin Portal as a new enquiry. Our team will connect with you soon on <b>{thanks.phone}</b>.</p><ChatBtn className="mt-4 w-full" text={'Hi Mulberry team, I am '+(thanks.name||'')+'. I just sent enquiry '+thanks.id+' and would like to discuss my plans.'}/><Btn p className="mt-3 w-full" onClick={()=>setThanks(null)}>Okay</Btn></div></div>,document.body)}
 </>;
 return <div className="max-w-5xl mx-auto">
  {canCompareDrafts&&<button type="button" className="text-sm text-stone-500 underline mb-3" onClick={onDrafts}>← My saved drafts</button>}
  <div className="np flex gap-1 mb-5 overflow-x-auto">{steps.map((s,i)=><button key={s} onClick={()=>i+1<d.step&&go(i+1)} className={'flex-1 min-w-[84px] text-xs py-2 rounded-lg '+(i+1===d.step?'bg-forest-800 text-white':i+1<d.step?'bg-forest-100 text-forest-900':'bg-stone-200 text-stone-500')}>{i+1}. {s}</button>)}</div>
  <div key={d.step} className="fu">{d.step===1&&<Card><h2 className="serif text-3xl mb-4">Tell us about your celebration</h2><div className="grid sm:grid-cols-2 gap-3">
   <In l="Client name *" value={d.name} onChange={e=>set({name:e.target.value})}/><In l="Phone *" type="tel" err={phoneErr(d.phone)} value={d.phone} onChange={e=>set({phone:e.target.value})}/>
   <In l="Email" type="email" err={emailErr(d.email)} value={d.email} onChange={e=>set({email:e.target.value})}/><In l="Event date *" type="date" value={d.date} onChange={e=>set({date:e.target.value})}/>
   <Sel l="Culture / tradition *" o={['Select culture…',...Object.keys(CU)]} value={d.culture||'Select culture…'} onChange={e=>set({culture:e.target.value==='Select culture…'?'':e.target.value,ai:null})}/>
   {d.culture==='Other / Custom'&&<In l="Describe your community / culture *" value={d.cname||''} onChange={e=>set({cname:e.target.value,ai:null})}/>}
   
   </div></Card>}
  {d.step===2&&<Card><h2 className="serif text-3xl mb-1">Functions for your {cn} celebration</h2>
   <p className="text-sm text-stone-500 mb-3">{aiL?'AI-suggested functions for '+cn+'.':'Functions commonly celebrated in '+cn+' weddings.'} Customs vary by family and region, so your planner will confirm. Selected: {d.fns.length}</p>
   {(busy||aiL)&&<div className="flex flex-wrap gap-2 items-center mb-3 bg-forest-50 rounded-xl p-3 text-sm">{busy&&<span>✨ Personalising functions for {cn}{d.reg?' ('+d.reg+')':''}…</span>}{aiL&&<Btn onClick={()=>set({ai:null})}>Use standard list</Btn>}</div>}
   {aiL&&aiL.note&&<p className="text-sm bg-amber-50 text-amber-900 rounded-lg p-2 mb-3">{aiL.note} <i>(AI-generated suggestion, not a confirmed tradition.)</i></p>}
   <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">{vis.map(f=>{const on=d.fns.includes(f);return <button key={f} onClick={()=>toggleFn(f)} className={'rounded-xl p-4 text-left border-2 transition '+(on?'border-forest-800 bg-forest-50':'border-stone-200 hover:border-forest-700')}><Pic p={covers[f]} w={480} alt={f} className="h-24 w-full object-cover rounded-lg mb-2"/><b>{f}</b>{alias(f)&&<div className="text-xs text-forest-800">{alias(f)}</div>}{aiF(f)&&aiF(f).why&&<div className="text-xs text-stone-500 mt-1">{aiF(f).why}</div>}<div className="text-xs text-stone-500 mt-1">{on?'Selected ✓':rec.includes(f)?'Recommended · tap to add':'Tap to add'}</div></button>})}</div>
   <div className="flex gap-3 items-center flex-wrap mt-4"><Btn onClick={selRec}>Select all recommended</Btn><label className="text-sm"><input type="checkbox" checked={!!d.allFn} onChange={e=>set({allFn:e.target.checked})}/> Show all functions</label></div></Card>}
  {d.step===3&&fcur&&<Card><div className="flex gap-2 mb-3 flex-wrap">{d.fns.map(f=><span key={f} className={'px-3 py-1 rounded-full text-xs '+(f===fcur?'bg-forest-800 text-white':(d.req[f]||{}).final!=null?'bg-forest-100 text-forest-900':'bg-stone-200')}>{(d.req[f]||{}).final!=null&&f!==fcur?'✓ ':''}{f}</span>)}</div>
   <h2 className="serif text-3xl mb-1">{fcur} — requirements</h2><p className="text-sm text-stone-500 mb-3">Function {d.sub+1} of {d.fns.length}. Next you will see decoration ideas for it.</p>{(r=>{if(!r)return null;return <div className="grid sm:grid-cols-2 gap-3">
   <In l="Number of guests" type="number" min="1" value={r.guests} onChange={e=>setReq(fcur,{guests:+e.target.value})}/>
   <Sel l="Venue" o={S.V.map(v=>v.name)} value={(S.V.find(v=>v.id===r.venue)||S.V[0]).name} onChange={e=>{const v=S.V.find(x=>x.name===e.target.value);setReq(fcur,{venue:v.id,loc:locOf(v)})}}/>
   <div className="sm:col-span-2"><span className="text-sm text-stone-600">Decoration style</span><div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-1">{STY.map((st,index)=><StyleCard key={st} st={st} f={fcur} photoIndex={index} sel={r.style===st} onPick={()=>chooseStyle(fcur,st)}/>)}</div>
   <p className="text-xs text-stone-500 mt-1">Photos are shown from the Google Drive folder for {fcur}.</p></div>
   <Sel l="Stage" o={['Basic','Standard','Premium']} value={r.stage==='Standard'||r.stage==='Premium'?r.stage:'Basic'} onChange={e=>setReq(fcur,{stage:e.target.value})}/>
   
   <label className="sm:col-span-2 text-sm"><span className="text-stone-600">Any other requirements (optional)</span><textarea value={r.extra} onChange={e=>setReq(fcur,{extra:e.target.value})} className="mt-1 w-full border border-stone-300 rounded-lg px-3 py-2" rows="2"/></label></div>})(d.req[fcur])}
   </Card>}
  {d.step===3&&!fcur&&<Card>Please select a function first.</Card>}
  {d.step===4&&fcur&&(()=>{const f=fcur,r=d.req[f]||{},st=r.style||'Traditional',t0=T.find(x=>x.on&&x.fn===f&&x.style===st)||T.find(x=>x.on&&x.fn===f);
   const styleMatches=lib.keys(f,st),styleMatchSet=new Set(styleMatches),otherPhotos=lib.functionPhotoKeys(f).filter(id=>!styleMatchSet.has(id)),
    customizeIds=customizeImages.filter(img=>img.functionId===customizeImageFunctionId(f)).map(img=>'mongo:'+img.id),
    all=[...customizeIds,...styleMatches,...otherPhotos],n=vc[f]||3,vis=all.slice(0,n),sel=(r.sel||[]).filter(id=>all.includes(String(id))),fin=all.includes(String(r.final))?r.final:null,cmp=[...new Set([...sel,...d.cart.filter(c=>c.k==='t'&&t0&&c.id===t0.id&&c.ph!=null&&all.includes(String(c.ph))).map(c=>c.ph)])];
   const extraKey=section=>`${f}::${section.id}`;
   const toggleExtra=(section,photoId)=>{
    const key=extraKey(section),current=d.decorSelections||{},selected=current[key]||[];
    const next=selected.includes(photoId)?selected.filter(id=>id!==photoId):[...selected,photoId];
    const decorSelections={...current,[key]:next},decorFinals={...(d.decorFinals||{})};
    let cart=d.cart;
    if(!next.includes(photoId)&&decorFinals[key]===photoId){
     delete decorFinals[key];
     cart=cart.filter(item=>!(item.k==='d'&&item.id===key));
    }
    set({decorSelections,decorFinals,cart});
   };
   const finalizeExtra=(section,photo)=>{
    const key=extraKey(section),current=d.decorSelections||{},selected=current[key]||[];
    const decorSelections={...current,[key]:selected.includes(String(photo.id))?selected:[...selected,String(photo.id)]};
    const item={k:'d',id:key,fn:f,section:section.label,ph:String(photo.id),title:photo.name,qty:1};
    set({
     decorSelections,
     decorFinals:{...(d.decorFinals||{}),[key]:String(photo.id)},
     cart:[...d.cart.filter(entry=>!(entry.k==='d'&&entry.id===key)),item]
    });
   };
   const extraSection=section=>{
    const key=extraKey(section),photos=lib.decorPhotos(section.id),selected=(d.decorSelections||{})[key]||[],final=(d.decorFinals||{})[key],finalized=photos.find(photo=>String(photo.id)===String(final)),count=vc['decor-'+key]||6;
    return <section key={section.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
     <div className="flex items-start justify-between gap-3 flex-wrap mb-3"><div><h4 className="serif text-xl text-forest-900">{section.label}</h4><p className="text-xs text-stone-500">Photos from the {section.folders[0]} Drive folder. Select and finalize one for {f}.</p></div>{finalized&&<span className="text-xs font-medium text-forest-800">✓ Finalized</span>}</div>
     {!photos.length?<p className="text-sm text-stone-500">No photos found in this Drive folder.</p>:<>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{photos.slice(0,count).map((photo,index)=>{
       const photoId=String(photo.id),isSelected=selected.includes(photoId),isFinal=String(final)===photoId;
       return <div key={photoId} className={'rounded-xl overflow-hidden border-2 bg-white '+(isFinal?'border-gold-500':isSelected?'border-forest-700':'border-transparent')}>
        <button type="button" className="block w-full h-36 sm:h-44 overflow-hidden cursor-zoom-in" aria-label={'View '+section.label+' photo '+(index+1)} onClick={()=>setLb({L:photos.map(item=>String(item.id)),i:index,f:section.label,st:'folder'})}><Pic p={photo} w={480} alt={section.label+' inspiration'} className="w-full h-full object-cover"/></button>
        <div className="p-2 flex gap-2 flex-wrap"><Btn className="flex-1 !px-2" p={isSelected} onClick={()=>toggleExtra(section,photoId)}>{isSelected?'✓ Selected':'Select'}</Btn><Btn className="flex-1 !px-2" p={isFinal} disabled={!isSelected} onClick={()=>finalizeExtra(section,photo)}>{isFinal?'★ Finalized':'Finalize'}</Btn></div>
       </div>
      })}</div>
      {count<photos.length&&<div className="text-center mt-3"><Btn onClick={()=>setVc({...vc,['decor-'+key]:count+8})}>Load more {section.label} photos</Btn></div>}
      {finalized&&<div className="text-xs text-stone-600 mt-2">Chosen: {finalized.name}</div>}
     </>}
    </section>
   };
   const inC=k=>!!t0&&d.cart.some(c=>c.k==='t'&&c.id===t0.id&&c.ph===k);
   const togSel=k=>setReq(f,{sel:sel.includes(k)?sel.filter(x=>x!==k):[...sel,k],...(fin===k&&sel.includes(k)?{final:null}:{})});
   const addC=k=>{if(!t0)return;
    if(inC(k)){set({cart:d.cart.filter(c=>!(c.k==='t'&&c.id===t0.id&&c.ph===k)),...(fin===k?{req:{...d.req,[f]:{...r,final:null}}}:{})})}
    else{const cart=[...d.cart,{k:'t',id:t0.id,ph:k,qty:1}];
     set({cart});if(!d.cart.some(c=>c.k==='t'&&c.ph!=null&&c.id===t0.id)&&fin==null&&new Set([...cmp,k]).size<2)setAsk({f,k,stage:'q'})}};
   const finalize=k=>{if(!t0)return;set({req:{...d.req,[f]:{...r,final:k,sel:sel.includes(k)?sel:[...sel,k]}},cart:inC(k)?d.cart:[...d.cart,{k:'t',id:t0.id,ph:k,qty:1}]});setCp({...cp,[f]:false})};
   const dropC=k=>{set({req:{...d.req,[f]:{...r,sel:sel.filter(x=>x!==k),...(fin===k?{final:null}:{})}},cart:d.cart.filter(c=>!(t0&&c.k==='t'&&c.id===t0.id&&c.ph===k))})};
   const card=k=>{const s_=sel.includes(k),isF=fin===k;return <div key={k} className={'bg-white rounded-3xl shadow-md overflow-hidden border-2 transition '+(isF?'border-gold-500':s_?'border-forest-800':'border-transparent')}>
    <button type="button" onClick={()=>setLb({L:vis,i:vis.indexOf(k),f,st})} className="block w-full overflow-hidden cursor-zoom-in" style={{height:'min(46vh,380px)'}}><Pic k={k} w={640} alt={f+' decoration inspiration'}  className="w-full h-full object-cover hover:scale-105 transition duration-700"/></button>
    <div className="p-3"><div className="flex gap-2 flex-wrap"><Btn className="flex-1" p={s_} onClick={()=>togSel(k)}>{s_?'✓ Selected':'Select'}</Btn><Btn className="flex-1" p={inC(k)} disabled={!t0} onClick={()=>addC(k)}>{inC(k)?'In cart ✓':'Add to cart'}</Btn>{s_&&<Btn className="w-full" p={isF} onClick={()=>finalize(k)}>{isF?'★ Final design':'Finalize this'}</Btn>}</div></div></div>};
   return <div><h2 className="serif text-3xl">{f} — decoration ideas</h2><p className="text-sm text-stone-500 mb-4">{st} style · {r.guests} guests. Browse all photos for {f} together, choose the ones you like, compare them side by side, and finalize one.</p>
   {!t0&&<p className="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3 mb-4">No price option is switched on for {f} yet, so images cannot be added to the cart. Mulberry staff can switch one on in Employee Dashboard → Themes &amp; photos.</p>}
   {(lib.error||customizeImagesError)&&<p className="text-sm text-amber-800 bg-amber-50 rounded-lg p-2 mb-3">{lib.error?'Google Drive photos could not load: '+lib.error:'Customize gallery photos could not load: '+customizeImagesError} <button type="button" onClick={()=>{if(lib.error)lib.reload();if(customizeImagesError)window.location.reload()}} className="underline">Retry</button></p>}
   {!all.length&&<p className="text-center text-stone-500 my-6">{lib.loading?'Loading Google Drive photos…':lib.error?'Drive photos are unavailable. Retry the connection above.':`No Drive photos were found for ${f}.`}</p>}
   <div className="w-screen ml-[calc(50%-50vw)] px-4 md:px-8"><div className="max-w-7xl mx-auto">
    {fin==null&&<><div className="grid grid-cols-1 sm:grid-cols-3 gap-4">{vis.map(card)}</div>
    {n<all.length?<div className="text-center mt-6"><Btn p onClick={()=>setVc({...vc,[f]:n+6})}>Load more images ({Math.min(6,all.length-n)} more)</Btn></div>:<p className="text-center text-sm text-stone-500 mt-6">That is every fetched photo for {f}.</p>}
    {cmp.length>=2&&<div className="mt-6 text-center"><Btn p onClick={()=>setCp({...cp,[f]:true})}>Compare {cmp.length} images side by side</Btn></div>}
    </>}
    {cp[f]&&cmp.length>=2&&ReactDOM.createPortal(<div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/30 backdrop-blur-md" onClick={()=>setCp({...cp,[f]:false})}><div className="pop w-[min(96vw,1100px)] max-h-[92vh] overflow-auto rounded-3xl border border-white/30 bg-black/30 backdrop-blur-xl shadow-2xl p-4" onClick={e=>e.stopPropagation()}><div className="flex items-center justify-between mb-3 flex-wrap gap-2"><div><h3 className="serif text-2xl text-white [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">Compare your {f} designs</h3><p className="text-xs text-white/80">{cmp.length} images side by side. Finalize the one you love.</p></div><Btn onClick={()=>setCp({...cp,[f]:false})}>Close</Btn></div><div className="flex gap-3 overflow-x-auto pb-2 w-max max-w-full mx-auto">{cmp.map(k=><div key={k} className="shrink-0 w-[min(78vw,330px)] text-center"><div className="rounded-2xl overflow-hidden shadow-lg bg-white/10 border border-white/30" style={{height:'min(58vh,440px)'}}><Pic k={k} w={640} alt="compare"  className="w-full h-full object-cover"/></div><div className="flex gap-2 justify-center mt-2 flex-wrap"><Btn p={fin===k} onClick={()=>finalize(k)}>{fin===k?'★ Final design':'Finalize this one'}</Btn><Btn onClick={()=>dropC(k)}>Remove</Btn></div></div>)}</div></div></div>,document.body)}
    {ask&&ask.f===f&&ReactDOM.createPortal(<div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/30 backdrop-blur-md"><div className="pop w-[min(94vw,460px)] rounded-3xl border border-white/30 bg-black/35 backdrop-blur-xl shadow-2xl p-5 text-center text-white"><Pic k={ask.k} w={640} alt="Your image"  className="w-full h-52 object-cover rounded-2xl mb-4"/>{ask.stage==='q'?<div><h3 className="serif text-2xl">Is this your final {f} design?</h3><p className="text-sm text-white/80 mt-1">You added one image to your cart. Is it finalized, or are you still searching?</p><div className="flex gap-2 justify-center mt-4 flex-wrap"><Btn p onClick={()=>{finalize(ask.k);setAsk(null)}}>Yes, finalize it</Btn><Btn onClick={()=>setAsk({...ask,stage:'tip'})}>No, I am still searching</Btn></div></div>:<div><h3 className="serif text-2xl">No problem, keep exploring</h3><p className="text-sm text-white/80 mt-1">Add more images with Add to cart (or Select), and use Load more images for extra ideas. With 2 or more images you can Compare them side by side and then finalize your favourite.</p><div className="flex justify-center mt-4"><Btn p onClick={()=>setAsk(null)}>Got it</Btn></div></div>}</div></div>,document.body)}
    {fin!=null&&<><div className="grid md:grid-cols-2 gap-6 items-start"><div className="md:sticky md:top-20"><div className="rounded-3xl overflow-hidden shadow-lg border-2 border-gold-500 bg-white"><Pic k={fin} w={1200} alt={'Final '+f+' design'}  className="w-full object-cover" style={{height:'min(68vh,540px)'}}/><div className="p-3 flex items-center justify-between gap-2 flex-wrap"><div><b className="serif text-xl text-forest-900">★ Final {f} design</b><div className="text-xs text-stone-500">{st} style</div></div><Btn onClick={()=>setReq(f,{final:null})}>Change design</Btn></div></div></div><div className="rounded-2xl border border-stone-200 bg-white p-4"><h3 className="serif text-2xl text-forest-900">Additional requirements / items</h3><p className="text-xs text-stone-500 mt-1 mb-3">Add any extra requirements or items you would like Mulberry to consider for {f}.</p><ExtraItemsList items={r.extraItems || []} onChange={val => setReq(f, { extraItems: val })} />{r.extra&&<div className="mt-3 text-sm text-stone-600 border-t pt-2"><b>Note:</b> {r.extra}</div>}</div></div>
     <div className="mt-8 space-y-5"><div><h3 className="serif text-2xl text-forest-900">Additional décor details</h3><p className="text-sm text-stone-500">Choose and finalize photos from these Drive folders. Your finalized choices will be included in the quotation.</p></div>{EXTRA_DECOR_SECTIONS.map(extraSection)}</div>
    </>}
   </div></div></div>})()}
  {d.step===5&&(()=>{const rem=d.fns.slice(d.sub+1),done=d.fns.filter(f=>(d.req[f]||{}).final!=null);
   return <Card className="text-center"><h2 className="serif text-3xl">{fcur} is planned ✓</h2>
    <div className="flex gap-3 justify-center flex-wrap my-4">{done.map(f=><div key={f} className="w-32"><Pic k={d.req[f].final} w={320} alt={f}  className="h-24 w-full object-cover rounded-xl"/><div className="text-xs mt-1">{f}</div></div>)}</div>
    <p className="text-lg mb-4">Do you want to plan another function?{rem.length?' Next up: '+rem[0]+'.':''}</p>
    <div className="flex gap-3 justify-center flex-wrap"><Btn p onClick={()=>rem.length?set({sub:d.sub+1,step:3}):set({step:2})}>Yes, plan another function</Btn><Btn onClick={()=>go(6)}>No, show me my venue preview</Btn></div>
    {!rem.length&&<p className="text-xs text-stone-500 mt-3">Every function you selected is planned. "Yes" takes you back to add another one.</p>}</Card>})()}
  {d.step===6&&pfn&&(()=>{const f=pfn,r=d.req[f]||{},i=d.fns.indexOf(f),last=i===d.fns.length-1,v=S.V.find(x=>x.id===r.venue)||S.V[0],t0=d.cart.map(c=>c.k==='t'?T[c.id]:null).find(t=>t&&t.fn===f),g=r.guests||d.guests;
   return <div><h2 className="serif text-3xl mb-1">See your decoration in your venue</h2><p className="text-sm text-stone-500 mb-4">One preview for each function you planned, using the venue you chose for it.</p>
   <div className="flex gap-2 flex-wrap mb-5">{d.fns.map(x=><button key={x} onClick={()=>setPf(x)} className={'px-3 py-1 rounded-full text-sm '+(x===f?'bg-forest-800 text-white':'bg-stone-200')}>{x}</button>)}</div>
   <Card className="md:p-8"><div className="grid lg:grid-cols-[300px_1fr] gap-8 items-start">
    <div className="max-w-xs mx-auto lg:mx-0 w-full">{r.final!=null?<div><Pic k={r.final} w={1200} alt="Your final design"  className="w-full rounded-2xl object-cover" style={{height:'min(44vh,360px)'}}/><p className="text-xs text-stone-500 mt-2">Your finalized {f} design ({r.style} style).</p></div>:<div className="text-sm text-stone-500">No final design chosen for {f} yet.</div>}</div>
    <div className="min-w-0">{g>v.cap&&<p className="text-sm text-red-700 mb-2">Guest count is above this venue capacity ({v.cap}).</p>}<div className="flex gap-2 mb-3"><Btn p={vw==='3d'} onClick={()=>setVw('3d')}>3D view</Btn><Btn p={vw==='2d'} onClick={()=>setVw('2d')}>2D plan</Btn></div>{vw==='3d'?<Scene3D guests={g} c={t0?t0.c:['#d6d3d1','#78716c']} style={r.style||''} kind={v.kind} vname={v.name}/>:<Plan guests={g} fn={f} theme={t0} venue={v}/>}<p className="text-xs text-stone-500 mt-2">{f} at {v.name} · {g} guests. Illustrative layout only.</p></div></div></Card>
   <div className="mt-8 text-center"><p className="serif text-2xl mb-3">Do you like this, or do you want to change the decoration?</p><div className="flex gap-3 justify-center flex-wrap"><Btn p onClick={()=>{setReq(f,{liked:true});last?go(7):setPf(d.fns[i+1])}}>{last?'Yes, I like it. Review my choices':'Yes, I like it. Next function'}</Btn><Btn onClick={()=>{setPf(f);set({req:{...d.req,[f]:{...r,final:null,liked:false}},step:4,sub:i,ret:6})}}>No, change the decoration</Btn></div></div></div>})()}
  {d.step===7&&<div><h2 className="serif text-3xl mb-1">Check your choices</h2><p className="text-sm text-stone-500 mb-4">Please cross-check everything once before the estimate.</p>
   <Card className="mb-4"><div className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm"><div><b>Name:</b> {d.name}</div><div><b>Phone:</b> {d.phone}</div><div><b>Email:</b> {d.email||'—'}</div><div><b>Event date:</b> {d.date}</div><div><b>Culture:</b> {d.culture==='Other / Custom'?(d.cname||'Custom'):d.culture}</div></div></Card>
   <div className="space-y-4">{d.fns.map((f,i)=>{const r=d.req[f]||{},v=S.V.find(x=>x.id===r.venue)||S.V[0],its=d.cart.filter(c=>c.k==='x'&&c.fn===f);return <Card key={f}><div className="grid md:grid-cols-[220px_1fr] gap-6 items-start">
    {r.final!=null?<Pic k={r.final} w={640} alt="Final design"  className="w-full h-48 object-cover rounded-2xl"/>:<div className="h-40 rounded-2xl bg-stone-100 flex items-center justify-center text-xs text-stone-500">No final design</div>}
    <div><h3 className="serif text-2xl text-forest-900">{f}</h3><div className="grid sm:grid-cols-2 gap-x-6 text-sm text-stone-700 mt-1"><div>Venue: {v.name}</div><div>Guests: {r.guests}</div><div>Decoration style: {r.style}</div><div>Stage: {r.stage}</div></div>{r.extra&&<p className="text-sm mt-1">Notes: {r.extra}</p>}
    {r.extraItems && r.extraItems.length > 0 && <div className="text-sm mt-1"><b>Additional items:</b> {r.extraItems.map(it => `${it.name} (${R(it.amount)})`).join(', ')}</div>}
    <div className="text-sm mt-2"><b>Items:</b> {its.length?its.map(c=>c.item+(c.spec?' ('+c.spec+')':'')+' × '+c.qty).join(', '):'none added'}</div>
    <div className="flex gap-2 mt-3 flex-wrap"><Btn onClick={()=>set({step:3,sub:i,ret:7})}>Edit requirements</Btn><Btn onClick={()=>set({step:4,sub:i,ret:7,req:{...d.req,[f]:{...r,final:null}}})}>Change decoration</Btn></div></div></div></Card>})}</div>
   {d.cart.some(item=>item.k==='d')&&<Card><h3 className="serif text-xl text-forest-900 mb-3">Additional décor selections</h3><div className="space-y-3">{d.cart.filter(item=>item.k==='d').map(item=><div key={item.id} className="flex items-center gap-3 text-sm"><Pic k={item.ph} w={320} alt={item.section} className="w-20 h-16 rounded-lg object-cover"/><div className="flex-1"><b>{item.section}</b><div className="text-xs text-stone-500">{item.fn} · {item.title}</div></div><Btn onClick={()=>{const index=d.fns.indexOf(item.fn);set({step:4,sub:Math.max(index,0),ret:7})}}>Edit Inspiration</Btn></div>)}</div><p className="text-xs text-stone-500 mt-3">Finalized folder photos are included as selections in the quotation.</p></Card>}</div>}
  {d.step===8&&<Card><h2 className="serif text-3xl mb-1">Final quotation</h2><p className="text-sm text-stone-500 mb-3">{d.name} · {d.date} · Venues: {[...new Set(d.fns.map(f=>(S.V.find(x=>x.id===(d.req[f]||{}).venue)||S.V[0]).name))].join(', ')}</p><Quote d={d} set={set} T={T} ed/>
   <div className="np flex gap-2 mt-4 flex-wrap"><Btn p disabled={!d.cart.length||sending} onClick={submitEnquiry}>{sending?'Sending…':'Send enquiry'}</Btn></div>
   {!auth&&<p className="text-xs text-stone-500 mt-3">Sign in from the account menu before submitting the enquiry.</p>}
   <div className="mt-5 border-t border-stone-100 pt-4"><p className="text-sm text-stone-600">Want to compare this with a ready-made package?</p><div className="flex flex-wrap gap-2 mt-2"><Btn onClick={onExplorePackages}>Explore Packages →</Btn>{canCompareDrafts&&<Btn onClick={onDrafts}>Choose between my drafts</Btn>}</div></div>
   {submitError&&<p className="text-sm text-red-600 mt-3" role="alert">{submitError}</p>}</Card>}
  </div><div className="np flex justify-between mt-5"><Btn disabled={d.step===1} onClick={back}>← Back</Btn>{d.step<8&&d.step!==5&&<div className="flex items-center gap-3">{!ok&&<span className="text-xs text-red-700">{hint}</span>}<Btn p disabled={!ok} onClick={next}>Continue →</Btn></div>}</div>
  {lb&&<PhotoPopup k={lb.L[lb.i]} label={lb.f+' · '+lb.st+' style · photo '+(lb.i+1)+' of '+lb.L.length+' · click the photo for the next one'} onPrev={()=>setLb(x=>({...x,i:(x.i-1+x.L.length)%x.L.length}))} onNext={()=>setLb(x=>({...x,i:(x.i+1)%x.L.length}))} onClose={()=>setLb(null)}/>}
  {det&&<div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={()=>setDet(null)}><Card className="max-w-md w-full" ><Swatch c={det.c} imgs={lib.styleImgs(det.style,det.fn)} onOpen={i=>{const L=lib.keys(det.fn,det.style).slice(0,3);if(L.length)setLb({L,i:i%L.length,f:det.fn,st:det.style})}}/><h3 className="serif text-2xl mt-3">{det.name}</h3><p className="text-sm">{det.desc}</p><b className="text-sm block mt-2">Included</b><ul className="list-disc ml-5 text-sm">{det.items.map(i=><li key={i}>{i}</li>)}</ul><Btn className="mt-3" onClick={()=>setDet(null)}>Close</Btn></Card></div>}
 </div>}

const wbCls={Confirmed:'bg-emerald-100 text-emerald-800',Completed:'bg-stone-200 text-stone-700',Cancelled:'bg-red-100 text-red-700'};
function WeddingBookings({up,onOpen}){
 const {api}=useAuth();
 const [list,setList]=useState(null),[msg,setMsg]=useState(''),[all,setAll]=useState(false);
 const load=async()=>{try{const r=await api('/api/wedding-bookings');setList(r.data||[])}catch(e){setMsg(e.message)}};
 useEffect(()=>{load()},[]);
 const mark=async(b,status)=>{if(!confirm((status==='Cancelled'?'Cancel booking ':'Mark as completed: ')+b.ref+' for '+b.clientName+'?'))return;
  try{await api('/api/wedding-bookings/'+b.id,{method:'PATCH',body:{status}});
   if(status==='Cancelled')up(s=>({...s,enq:s.enq.map(x=>x.id===b.enquiryId&&x.status==='Booked'?{...x,status:'In Review',weddingBookingRef:null}:x)}));
   setMsg('');load()}catch(e){setMsg(e.message)}};
 if(!list)return <p className="text-sm text-stone-500">{msg||'Loading…'}</p>;
 const rows=list.filter(b=>all||b.status!=='Cancelled');
 return <div>
  <div className="flex items-center justify-between mb-2 flex-wrap gap-2"><h3 className="serif text-2xl">Wedding bookings ({rows.length})</h3><label className="text-xs text-stone-500 flex items-center gap-1"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Show cancelled</label></div>
  <p className="text-xs text-stone-500 mb-3">Created only when the Mulberry team confirms an enquiry with the client (open the enquiry and choose “Confirm as wedding booking”). Consultations are under the Consultations tab.</p>
  {msg&&<p className="text-xs text-red-600 mb-2" role="status">{msg}</p>}
  {!rows.length&&<Card className="text-sm text-stone-500">No confirmed wedding bookings yet.</Card>}
  <div className="space-y-2">{rows.map(b=><div key={b.id} className="bg-white rounded-xl border border-stone-200 p-3 flex items-start justify-between gap-3 flex-wrap">
   <div className="min-w-0 text-sm">
    <div className="font-medium">{b.ref} <span className={'ml-1 text-[11px] px-2 py-0.5 rounded-full '+wbCls[b.status]}>{b.status}</span> <span className="text-xs text-stone-400">from {b.enquiryId}</span></div>
    <div>{b.clientName} · <a className="underline" href={'tel:'+b.phone}>{b.phone}</a> <a className="ml-1 text-xs text-green-700 underline" target="_blank" rel="noopener noreferrer" href={waLink(b.phone,'Hello '+b.clientName+', this is Mulberry about your wedding booking '+b.ref+'. ')}>WhatsApp</a></div>
    <div className="text-xs text-stone-500">Account email: {b.accountEmail||'—'} · Event: {b.eventDate||'—'}{b.culture?' · '+b.culture:''}</div>
    <div className="text-xs text-stone-600">{b.title}{b.venueText?' · '+b.venueText:''}{b.guests?' · '+b.guests+' guests':''}</div>
    <div className="text-xs">Confirmed quotation: <b>{R(b.quote&&b.quote.amount||0)}</b>{b.kind==='package'?' + GST':''} <span className="text-stone-400">· confirmed by {b.confirmedBy||'—'} on {fmtDate(b.confirmedAt)}</span></div>
   </div>
   <div className="flex gap-3 shrink-0 text-xs"><button type="button" className="underline" onClick={()=>onOpen(b.enquiryId)}>View enquiry</button>{b.status==='Confirmed'&&<><button type="button" className="underline text-green-700" onClick={()=>mark(b,'Completed')}>Completed</button><button type="button" className="underline text-red-600" onClick={()=>mark(b,'Cancelled')}>Cancel</button></>}</div>
  </div>)}</div>
 </div>}

 const PACKAGE_IMAGE_FUNCTIONS=[
  ['hm','Haldi / Mehendi'],['se','Sangeet / Engagement'],['sangeet','Sangeet'],['engagement','Engagement'],
  ['vidhi','Vidhi'],['reception','Reception'],['vcr','Vidhi cum Reception']];
 const PACKAGE_IMAGE_GALLERY_PARTS=[['package','Package gallery'],['customize','Customize gallery']];
 const PACKAGE_IMAGE_CATEGORIES=[['customization','Customization gallery'],['inclusion','Package inclusion']];
 const PACKAGE_IMAGE_CODES=[['all','All packages'],['p1','Package 1'],['p2','Package 2'],['p3','Package 3'],['p4','Package 4']];
 const PACKAGE_IMAGE_TIERS=['all','Premium','Elite','Royal'];

 function PackageImageEditor({image,api,onChanged,onDeleted}){
  const [draft,setDraft]=useState({...image}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>setDraft({...image}),[image]);
  const save=async()=>{
   setBusy(true);setMessage('');
   try{const r=await api('/api/package-images/'+encodeURIComponent(image.id),{method:'PATCH',body:draft});onChanged(r.data);setMessage('Saved')}
   catch(error){setMessage(error.message)}finally{setBusy(false)}
  };
  const remove=async()=>{
   if(!confirm('Permanently delete '+image.title+' and its stored image file?'))return;
   setBusy(true);setMessage('');
   try{await api('/api/package-images/'+encodeURIComponent(image.id),{method:'DELETE'});onDeleted(image.id)}
   catch(error){setMessage(error.message)}finally{setBusy(false)}
  };
  return <div className="rounded-2xl border border-stone-200 bg-white p-3">
   <div className="grid sm:grid-cols-[150px_1fr] gap-3">
    <div>{image.active?<img src={apiBase()+'/api/package-images/'+encodeURIComponent(image.id)+'/file'} alt={image.title} loading="lazy" className="w-full h-32 object-cover rounded-xl bg-stone-100"/>:<div className="w-full h-32 rounded-xl bg-stone-100 flex items-center justify-center text-xs text-stone-500">Image deactivated</div>}<div className="text-[11px] text-stone-500 mt-1">{image.originalFilename||image.contentType}</div></div>
    <div className="grid sm:grid-cols-2 gap-2 text-xs">
     <label className="block">Title<input className={inputCls+' mt-1'} value={draft.title||''} maxLength="120" onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
     <label className="block">Gallery part<select className={inputCls+' mt-1 bg-white'} value={draft.galleryPart||'package'} onChange={e=>{const galleryPart=e.target.value;setDraft({...draft,galleryPart,functionId:galleryPart==='customize'?CUSTOMIZE_IMAGE_FUNCTIONS[0][0]:PACKAGE_IMAGE_FUNCTIONS[0][0],packageCode:'all',tier:'all',category:'customization',price:0})}}>{PACKAGE_IMAGE_GALLERY_PARTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
     <label className="block">Function<select className={inputCls+' mt-1 bg-white'} value={draft.functionId} onChange={e=>setDraft({...draft,functionId:e.target.value})}>{(draft.galleryPart==='customize'?CUSTOMIZE_IMAGE_FUNCTIONS:PACKAGE_IMAGE_FUNCTIONS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
     {draft.galleryPart!=='customize'&&<>
      <label className="block">Package<select className={inputCls+' mt-1 bg-white'} value={draft.packageCode} onChange={e=>setDraft({...draft,packageCode:e.target.value})}>{PACKAGE_IMAGE_CODES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="block">Tier<select className={inputCls+' mt-1 bg-white'} value={draft.tier} onChange={e=>setDraft({...draft,tier:e.target.value})}>{PACKAGE_IMAGE_TIERS.map(t=><option key={t} value={t}>{t==='all'?'All tiers':t}</option>)}</select></label>
      <label className="block">Gallery category<select className={inputCls+' mt-1 bg-white'} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value,price:e.target.value==='inclusion'?0:draft.price})}>{PACKAGE_IMAGE_CATEGORIES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="block">Upgrade price (₹)<input className={inputCls+' mt-1'} type="number" min="0" max="50000000" disabled={draft.category==='inclusion'} value={draft.price} onChange={e=>setDraft({...draft,price:e.target.value===''?'':+e.target.value})}/></label>
     </>}
     <label className="block">Display order<input className={inputCls+' mt-1'} type="number" min="0" max="10000" value={draft.displayOrder} onChange={e=>setDraft({...draft,displayOrder:e.target.value===''?'':+e.target.value})}/></label>
     <label className="block">Description<input className={inputCls+' mt-1'} value={draft.description||''} maxLength="500" onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
     <label className="flex items-center gap-2 mt-2"><input type="checkbox" checked={!!draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/> Active in client galleries</label>
     <div className="flex items-center gap-2 sm:justify-end"><Btn p disabled={busy} onClick={save}>{busy?'Saving…':'Save changes'}</Btn><Btn disabled={busy} onClick={remove}>Delete</Btn></div>
    </div>
   </div>
   {message&&<p className="text-xs text-stone-600 mt-2" role="status">{message}</p>}
  </div>
 }

 function PackageImageManagement(){
  const {api,auth}=useAuth();
  const [images,setImages]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [form,setForm]=useState({title:'',description:'',galleryPart:'package',packageCode:'all',tier:'all',functionId:'hm',category:'customization',price:0,displayOrder:0,file:null});
  const [uploading,setUploading]=useState(false);
  const load=async()=>{setLoading(true);setError('');try{const r=await api('/api/package-images/admin');setImages(r.data||[])}catch(e){setError(e.message)}finally{setLoading(false)}};
  useEffect(()=>{load()},[]);
  const upload=async()=>{
   if(!form.file){setError('Choose an image file to upload.');return}
   setUploading(true);setError('');setNotice('');
   try{
    const body=new FormData();body.append('image',form.file);
    ['title','description','galleryPart','packageCode','tier','functionId','category','price','displayOrder'].forEach(key=>body.append(key,String(form[key])));
    const response=await fetch(apiBase()+'/api/package-images',{method:'POST',headers:{Authorization:'Bearer '+auth.token},body});
    let result=null;try{result=await response.json()}catch(e){}
    if(!response.ok||!result||result.success===false)throw new Error((result&&result.message)||'Image upload failed.');
    setImages(xs=>[...xs,result.data].sort((a,b)=>a.functionId.localeCompare(b.functionId)||a.displayOrder-b.displayOrder));
    setNotice('Image uploaded to MongoDB and added to the selected gallery.');
    setForm(x=>({...x,title:'',description:'',price:0,displayOrder:images.filter(i=>i.functionId===x.functionId).length,file:null}));
    const input=document.getElementById('package-image-file');if(input)input.value='';
   }catch(e){setError(e.message)}finally{setUploading(false)}
  };
  const replace=image=>setImages(xs=>xs.map(item=>item.id===image.id?image:item));
  return <div>
   <p className="text-sm text-stone-600 mb-4">Upload images directly into MongoDB GridFS. Choose whether the image belongs to the Package gallery or the Customize gallery, then select its function. Active changes appear in the client galleries immediately.</p>
   <Card className="mb-5">
    <h3 className="serif text-2xl text-forest-900 mb-3">Upload a gallery image</h3>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
     <label className="block text-sm">Image file<input id="package-image-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className={inputCls+' mt-1'} onChange={e=>{const file=e.target.files&&e.target.files[0];setForm(x=>({...x,file,title:x.title||file?.name.replace(/\.[^.]+$/,'')||''}))}}/></label>
     <label className="block text-sm">Image title<input className={inputCls+' mt-1'} maxLength="120" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
     <label className="block text-sm">Gallery part<select className={inputCls+' mt-1 bg-white'} value={form.galleryPart} onChange={e=>{const galleryPart=e.target.value;setForm({...form,galleryPart,functionId:galleryPart==='customize'?CUSTOMIZE_IMAGE_FUNCTIONS[0][0]:PACKAGE_IMAGE_FUNCTIONS[0][0],packageCode:'all',tier:'all',category:'customization',price:0})}}>{PACKAGE_IMAGE_GALLERY_PARTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
     <label className="block text-sm">Function<select className={inputCls+' mt-1 bg-white'} value={form.functionId} onChange={e=>setForm({...form,functionId:e.target.value})}>{(form.galleryPart==='customize'?CUSTOMIZE_IMAGE_FUNCTIONS:PACKAGE_IMAGE_FUNCTIONS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
     {form.galleryPart!=='customize'&&<>
      <label className="block text-sm">Package<select className={inputCls+' mt-1 bg-white'} value={form.packageCode} onChange={e=>setForm({...form,packageCode:e.target.value})}>{PACKAGE_IMAGE_CODES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="block text-sm">Tier<select className={inputCls+' mt-1 bg-white'} value={form.tier} onChange={e=>setForm({...form,tier:e.target.value})}>{PACKAGE_IMAGE_TIERS.map(t=><option key={t} value={t}>{t==='all'?'All tiers':t}</option>)}</select></label>
      <label className="block text-sm">Category<select className={inputCls+' mt-1 bg-white'} value={form.category} onChange={e=>setForm({...form,category:e.target.value,price:e.target.value==='inclusion'?0:form.price})}>{PACKAGE_IMAGE_CATEGORIES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label className="block text-sm">Upgrade price (₹)<input className={inputCls+' mt-1'} type="number" min="0" disabled={form.category==='inclusion'} value={form.price} onChange={e=>setForm({...form,price:e.target.value===''?'':+e.target.value})}/></label>
     </>}
     <label className="block text-sm">Display order<input className={inputCls+' mt-1'} type="number" min="0" value={form.displayOrder} onChange={e=>setForm({...form,displayOrder:e.target.value===''?'':+e.target.value})}/></label>
     <label className="block text-sm">Description<input className={inputCls+' mt-1'} maxLength="500" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    </div>
    <div className="mt-4"><Btn p disabled={uploading||!form.file} onClick={upload}>{uploading?'Uploading…':'Upload image'}</Btn></div>
   </Card>
   {notice&&<p className="text-sm text-green-700 mb-3" role="status">{notice}</p>}
   {error&&<p className="text-sm text-red-700 mb-3" role="alert">{error} <button type="button" className="underline" onClick={load}>Reload</button></p>}
   <div className="flex items-center justify-between gap-3 flex-wrap mb-3"><h3 className="serif text-2xl text-forest-900">Managed images ({images.length})</h3><Btn onClick={load} disabled={loading}>{loading?'Loading…':'Refresh'}</Btn></div>
   {loading?<p className="text-sm text-stone-500">Loading MongoDB images…</p>:!images.length?<Card className="text-sm text-stone-500">No package images are stored yet. Upload an image or run the supplied-folder import command.</Card>:<div className="space-y-3">{images.map(image=><PackageImageEditor key={image.id} image={image} api={api} onChanged={replace} onDeleted={id=>setImages(xs=>xs.filter(item=>item.id!==id))}/>)}</div>}
  </div>
 }

function Admin({S,up,focus}){
 const [sel,setSel]=useState(null),[tab,setTab]=useState('ov'),[bkMsg,setBkMsg]=useState('');
 const {api}=useAuth();
 useEffect(()=>{setBkMsg('')},[sel]);
 useEffect(()=>{if(focus&&focus.id){setTab('enq');setSel(focus.id);up(s=>({...s,enq:s.enq.map(y=>y.id===focus.id&&!y.viewedAt?{...y,viewedAt:new Date().toISOString()}:y)}))}},[focus]);
 const e=S.enq.find(x=>x.id===sel);
 const patch=p=>up(s=>({...s,enq:s.enq.map(x=>x.id===sel?{...x,...p}:x)}));
 const confirmBooking=async()=>{if(!e)return;
  if(!confirm('Confirm '+e.name+' as a wedding booking?\n\nOnly do this after the Decor Team has confirmed with the client.'))return;
  setBkMsg('Confirming…');
  try{const r=await api('/api/wedding-bookings',{method:'POST',body:{enquiryId:e.id,quoteAmount:e.kind==='package'?undefined:enqValue(e,S.T)}});
   patch({status:'Booked',weddingBookingRef:r.data.ref});setBkMsg('Booking '+r.data.ref+' created')}catch(x){setBkMsg(x.message)}};
 const col={New:'bg-blue-100 text-blue-800','In Review':'bg-amber-100 text-amber-800','Quote Sent':'bg-purple-100 text-purple-800',Approved:'bg-green-100 text-green-800',Declined:'bg-stone-200 text-stone-700',Closed:'bg-stone-300 text-stone-800'};
 return <div className="max-w-6xl mx-auto"><div className="flex gap-2 mb-4 flex-wrap">{[['ov','Overview'],['enq','Enquiries'],['th','Themes & pricing'],['im','Image management'],['ve','Venues'],['bk','Consultations'],['wb','Wedding bookings']].map(([k,l])=><Btn key={k} p={tab===k} onClick={()=>setTab(k)}>{l}</Btn>)}</div>
 {tab==='ov'&&<StaffOverview S={S}/>}
 {tab==='bk'&&<StaffBookings/>}
 {tab==='wb'&&<WeddingBookings up={up} onOpen={id=>{setTab('enq');setSel(id)}}/>}
 {tab==='enq'&&<><div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mb-4">{ST.map(s=><Card key={s} className="!p-3"><div className="text-2xl serif">{S.enq.filter(x=>x.status===s).length}</div><div className="text-xs text-stone-500">{s}</div></Card>)}</div>
 <div className="grid md:grid-cols-3 gap-4"><div className="space-y-2">{S.enq.map(x=><button key={x.id} onClick={()=>{setSel(x.id);if(!x.viewedAt)up(s=>({...s,enq:s.enq.map(y=>y.id===x.id&&!y.viewedAt?{...y,viewedAt:new Date().toISOString()}:y)}))}} className={'w-full text-left bg-white rounded-xl border p-3 '+(x.id===sel?'border-forest-800':'border-stone-200')}><div className="flex justify-between text-xs"><b>{x.id}</b><span className={'px-2 rounded-full '+col[x.status]}>{x.status}</span></div><div className="font-medium">{x.name}</div><div className="text-xs text-stone-500">{x.kind==='package'?x.tier+' package':x.fns.join(', ')} · {x.date}</div><div className="text-xs">{x.kind==='package'?'Package ':'Est. '}{R(enqValue(x,S.T))}{x.kind==='package'?' + GST':''}</div></button>)}</div>
 <div className="md:col-span-2">{!e?<Card className="text-stone-500">Select an enquiry to review it.</Card>:<Card><div className="flex justify-between flex-wrap gap-2"><h3 className="serif text-2xl">{e.name}</h3>{e.status==='Booked'?<span className="text-sm px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800">Booked · {e.weddingBookingRef}</span>:<Sel l="" o={ST} value={e.status} onChange={x=>patch({status:x.target.value})}/>}</div>
  <div className="grid sm:grid-cols-2 gap-x-4 text-sm my-3"><div>📞 {e.phone} <a href={waLink(e.phone,thankYouText(e.name,e.id))} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-green-700 underline">Message on WhatsApp</a><div className="text-[11px] text-stone-400">{e.whatsapp==='sent'?'✓ Automatic WhatsApp sent':e.whatsapp==='failed'?'Automatic WhatsApp failed — use the link':'Automatic WhatsApp not connected yet'}</div><div className="text-[11px] text-stone-400">Mulberry notification: {e.whatsappNotification==='sent'?'sent':e.whatsappNotification==='failed'?'failed':e.whatsappNotification==='off'?'not configured':'pending'}</div></div><div>✉ {e.email||'—'}</div><div>Account email: <b>{e.accountEmail||'—'}</b></div><div>Culture: {e.culture||'—'}</div><div>Date: {e.date}</div><div>Chosen venue: {e.kind==='package'?(e.venueText||'To be discussed'):(S.V.find(x=>x.id===e.venue)||S.V[0]).name}</div></div>
  <div className="flex items-center gap-3 flex-wrap mb-3">{e.status==='Booked'?<span className="text-sm text-emerald-700">✓ Confirmed wedding booking {e.weddingBookingRef}</span>:!['Declined','Closed'].includes(e.status)&&<Btn p onClick={confirmBooking}>Confirm as wedding booking</Btn>}{bkMsg&&<span className="text-xs text-stone-500" role="status">{bkMsg}</span>}</div>
  {e.kind==='package'?<PackageSummary e={e}/>:<><h4 className="font-semibold text-sm">Functions, guests & seating estimate</h4><ul className="text-sm mb-3">{e.fns.map(f=>{const r=e.req[f];return <li key={f} className="border-b py-1"><b>{f}</b>: {r.guests} guests (~{Math.ceil(r.guests/8)} tables of 8) · {(S.V.find(v=>v.id===(r.venue??e.venue))||S.V[0]).name} · {r.style} style · {r.stage} stage{(r.final??r.pick)!=null&&<Pic k={r.final??r.pick} w={320} alt="selected decor"  className="inline-block h-8 w-8 rounded-lg object-cover ml-2 align-middle"/>}{r.extra&&<i> — “{r.extra}”</i>}{r.extraItems && r.extraItems.length > 0 && <div className="ml-4 text-xs text-stone-600">Extras: {r.extraItems.map(it => `${it.name}: ${R(it.amount)}`).join(', ')}</div>}</li>})}</ul>
  {(e.galleryImages||[]).length>0&&<div className="mb-3"><h4 className="font-semibold text-sm mb-2">Selected MongoDB gallery images</h4><div className="flex flex-wrap gap-2">{e.galleryImages.map(img=><div key={img.id} className="w-24"><Pic k={'mongo:'+img.id} w={320} alt={img.title} className="w-24 h-16 rounded-lg object-cover"/><div className="text-[10px] text-stone-600 truncate">{img.title}</div></div>)}</div></div>}
  <h4 className="font-semibold text-sm mb-1">Quotation (employee can edit)</h4><Extras d={e} set={patch}/><Quote d={e} set={patch} T={S.T} ed admin/></>}
  <p className="text-xs text-stone-500 mt-2">Changes save automatically.</p></Card>}</div></div></>}
 {tab==='th'&&<Card><p className="text-sm text-stone-500 mb-3">Edit theme prices and visibility; changes affect the customized planner. Manage real package/function gallery images in Image management.</p>
  <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th>Theme</th><th>Function</th><th>Package ₹</th><th>Per guest ₹</th><th>Visible</th></tr></thead><tbody>{S.T.map(t=><tr key={t.id} className="border-b"><td className="py-1">{t.name}</td><td>{t.fn}</td>
  <td><input type="number" className="w-24 border rounded px-1" value={t.price} onChange={x=>up(s=>({...s,T:s.T.map(y=>y.id===t.id?{...y,price:+x.target.value}:y)}))}/></td>
  <td><input type="number" className="w-20 border rounded px-1" value={t.pg} onChange={x=>up(s=>({...s,T:s.T.map(y=>y.id===t.id?{...y,pg:+x.target.value}:y)}))}/></td>
  <td><input type="checkbox" checked={t.on} onChange={x=>up(s=>({...s,T:s.T.map(y=>y.id===t.id?{...y,on:x.target.checked}:y)}))}/></td></tr>)}</tbody></table></div></Card>}
 {tab==='im'&&<PackageImageManagement/>}
 {tab==='ve'&&<Card><div className="flex justify-between items-center mb-3 flex-wrap gap-2"><p className="text-sm text-stone-500">Add, rename or remove venues ({S.V.length} total). Changes appear instantly in the client venue step.</p><Btn p onClick={()=>up(s=>{const id=Math.max(...s.V.map(v=>v.id),-1)+1;const P=[['#fda4af','#9f1239'],['#c4b5fd','#5b21b6'],['#fdba74','#9a3412'],['#5eead4','#115e59']];return{...s,V:[...s.V,{id,name:'New Venue '+(s.V.length+1),cap:200,kind:'Custom venue',c:P[id%4]}]}})}>+ Add venue</Btn></div>{S.V.map(v=><div key={v.id} className="flex gap-2 items-center border-b py-2 text-sm flex-wrap"><input value={v.name} placeholder="Venue name" className="flex-1 min-w-[160px] border rounded px-2 py-1" onChange={x=>up(s=>({...s,V:s.V.map(y=>y.id===v.id?{...y,name:x.target.value}:y)}))}/><input value={v.kind} placeholder="Type (e.g. Indoor hall)" className="w-44 border rounded px-2 py-1" onChange={x=>up(s=>({...s,V:s.V.map(y=>y.id===v.id?{...y,kind:x.target.value}:y)}))}/><span>Capacity</span><input type="number" min="1" className="w-24 border rounded px-2 py-1" value={v.cap} onChange={x=>up(s=>({...s,V:s.V.map(y=>y.id===v.id?{...y,cap:+x.target.value}:y)}))}/><Btn disabled={S.V.length<2} title={S.V.length<2?'Keep at least one venue':'Remove venue'} onClick={()=>up(s=>({...s,V:s.V.filter(y=>y.id!==v.id)}))}>Delete</Btn></div>)}</Card>}</div>}


// ---------- Footer ----------
const CONTACT={mail:'weddings@mulberryevents.in',p1:'+91 87083 73626',p2:'+91 77690 20406'};
const telHref=p=>'tel:'+p.replace(/[^\d+]/g,'');
function Footer({onPlan,goHome,goTo,goContact,onTouch}){
 const soc=window.MULBERRY_SOCIAL||{};
 const icons=[['linkedin','in','LinkedIn'],['facebook','f','Facebook'],['youtube','▶','YouTube'],['x','𝕏','X']].filter(([k])=>/^https?:\/\//.test(soc[k]||''));
 const H=({children})=><h4 className="text-[10px] tracking-[.22em] font-semibold uppercase text-gold-400 mb-3">{children}</h4>;
 const B=({onClick,children})=><li><button type="button" onClick={onClick} className="text-[13px] text-forest-50/85 hover:text-gold-400 transition text-left">{children}</button></li>;
 return <footer className="np mt-10 bg-forest-950 text-forest-50" aria-label="Site footer">
  <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 grid grid-cols-2 lg:grid-cols-[1.5fr_.85fr_1fr_1fr] gap-x-6 gap-y-7">
   <div className="col-span-2 lg:col-span-1 min-w-0">
    <button type="button" onClick={goHome} className="flex items-center gap-2.5 text-left" aria-label="Mulberry Wedding Planning, back to home"><img src={LOGO} alt="" className="h-10 w-10 rounded-full"/><span className="display text-2xl text-white leading-none">MULBERRY<span className="block text-[9px] font-sans tracking-[.22em] text-gold-400 mt-1">WEDDING PLANNING</span></span></button>
    <p className="serif italic text-lg text-gold-400 mt-3">We turn your love story into beautiful.</p>
    <p className="mt-2 text-[13px] leading-5 text-forest-50/70 max-w-sm">Thoughtful planning, elegant décor and heartfelt moments, brought together so your wedding feels uniquely yours.</p>
    {icons.length>0&&<div className="mt-4 flex gap-2 flex-wrap">{icons.map(([k,g,n])=><a key={k} href={soc[k]} target="_blank" rel="noopener noreferrer" aria-label={n} className="w-8 h-8 rounded-full border border-gold-400/50 text-gold-400 flex items-center justify-center text-[11px] font-semibold hover:bg-gold-400 hover:text-forest-950 transition">{g}</a>)}</div>}
   </div>
   <div><H>Explore</H><ul className="space-y-2"><B onClick={goHome}>Home</B><B onClick={()=>goTo('about')}>About us</B><B onClick={()=>goTo('gallery')}>Mulberry Collection</B><B onClick={goContact}>Contact</B></ul></div>
   <div><H>Plan your wedding</H><ul className="space-y-2"><B onClick={onPlan}>Packages</B><B onClick={onPlan}>Customize your wedding</B><B onClick={onTouch}>Book a consultation</B></ul></div>
   <div className="col-span-2 lg:col-span-1"><H>Wedding functions</H><ul className="grid grid-cols-2 gap-x-3 gap-y-2">{INDIV.map(f=><B key={f.id} onClick={()=>goTo('functions')}>{f.label}</B>)}</ul></div>
  </div>
  <div id="contact" className="scroll-mt-24 bg-forest-900 border-t border-gold-400/30">
   <div className="max-w-6xl mx-auto px-6 md:px-10 py-6 md:flex md:items-center md:justify-between gap-6">
    <div>
     <h3 className="serif text-xl md:text-2xl font-bold uppercase text-white">Let us plan your celebration</h3>
     <p className="mt-2 text-[13px] text-forest-50/75 leading-5"><a className="hover:text-gold-400" href={'mailto:'+CONTACT.mail}>{CONTACT.mail}</a> · <a className="hover:text-gold-400" href={telHref(CONTACT.p1)}>{CONTACT.p1}</a> · <a className="hover:text-gold-400" href={telHref(CONTACT.p2)}>{CONTACT.p2}</a></p>
    </div>
    <button type="button" onClick={onPlan} className="mt-4 md:mt-0 shrink-0 px-6 py-2.5 rounded-full bg-gold-500 text-forest-950 text-sm font-semibold hover:bg-gold-400 hover:scale-105 transition">Plan your wedding →</button>
   </div>
  </div>
  <div className="bg-forest-950 border-t border-white/10"><div className="max-w-6xl mx-auto px-6 md:px-10 py-3 text-xs text-forest-50/50 text-center md:text-left">© {new Date().getFullYear()} Mulberry Wedding Planning. All rights reserved.</div></div>
 </footer>}

// ---------- Assistant (rule-based, runs in the browser; nothing is sent anywhere) ----------
function concierge(mode,auth,S){
 const d=S.draft||{},client=!!auth&&auth.role==='client';
 if(auth&&!client)return null;
 const C=(key,text,chips=[])=>({key,text,chips});
 if(!client){
  if(mode==='signin')return C('signin','Creating an account takes under a minute: your name, email and a password. Your enquiries and quotations stay saved to it.',[['Talk to the team','contact']]);
  return C('visitor','Welcome to Mulberry! Planning a wedding? Sign in and I will guide you through ready-made packages or a fully customized plan.',[['Plan your wedding','plan'],['Create account','signin'],['About us','about']]);
 }
 if(mode==='package'){
  const q=MB.pkg||{stage:'tiers'};
  if(q.stage==='done')return C('pkg-done','Your enquiry is in. Next, book a consultation so the Mulberry team can walk you through the details.',[['Book a consultation','book']]);
  if(q.stage==='form')return C('pkg-form','Almost there. Add your name, a 10-digit mobile number and your event date, then send your enquiry.');
  if(q.stage==='build'){
   const ids=q.ids||[];
   if(q.mode==='individual'){
    if(!ids.length)return C('pkg-b0','Choose the functions you need. A ready-made combo package is usually priced lower than the same functions booked one by one.',[['Customize instead','custom']]);
    if(ids.includes('vidhi')&&ids.includes('reception')){const sv=iPrice('vidhi',q.tier)+iPrice('reception',q.tier)-iPrice('vcr',q.tier);if(sv>0)return C('pkg-vcr','You picked Vidhi and Reception separately. Swapping them for “Vidhi cum Reception” would cost about '+R(sv)+' less at '+q.tier+'.')}
    return C('pkg-bi','Looks good. You can compare another tier, or continue to send your enquiry.');
   }
   if(q.save>0)return C('pkg-bc','This combo already saves you '+R(q.save)+' compared with booking the same functions separately at '+q.tier+'.',[['Customize instead','custom']]);
   return C('pkg-bp','Happy with this package? Continue to send your enquiry, or switch tier to compare prices.');
  }
  return C('pkg-t','Premium, Elite and Royal cover the same functions with richer décor at each level. Open a tier to see exactly what is included.',[['Customize instead','custom']]);
 }
 if(mode==='client'){
  const n=(d.fns||[]).length,cart=(d.cart||[]).length,st=d.step||1;
  if(d.done)return C('c-done','Your enquiry has been sent. Book a consultation to talk it through with the Mulberry team.',[['Book a consultation','book']]);
  if(st===1){
   if(d.phone&&phoneErr(d.phone))return C('c1-phone','That mobile number needs exactly 10 digits.');
   if(d.email&&emailErr(d.email))return C('c1-email','Please check your email address; it should look like name@example.com.');
   return C('c1','Start with your details: name, a 10-digit mobile number, event date and culture. I will point out anything that is missing.',[['Prefer a ready-made package?','pkg']]);
  }
  if(st===2)return C('c2',n?n+' function'+(n>1?'s':'')+' chosen. Add more any time, then continue.':'Pick the functions you are celebrating, for example Haldi, Mehendi, Sangeet or Reception.');
  if(st===3||st===4)return C('c34',cart?cart+' item'+(cart>1?'s':'')+' in your plan so far. Add more looks you like, or continue.':'Browse the décor photos and add the looks you like. Each one goes into your quotation.');
  if(st===5)return C('c5','Anything else to add? You can add more functions or décor before moving on.');
  if(st===6)return C('c6','Select your venue to continue.');
  if(st===7)return C('c7','Review your selections. If everything looks right, continue to see your quotation.');
  return C('c8','Your quotation estimate is ready. Send it to the Mulberry team, or book a consultation to go through it together.',[['Book a consultation','book']]);
 }
 if(mode==='book')return C('book','Pick a date, then a time that suits you. You can choose a studio visit, a phone call or a video call. Add your mobile number so the team can reach you.');
 const mine=[...(S.enq||[])].sort((a,b)=>String(b.createdAt||b.id).localeCompare(String(a.createdAt||a.id)))[0];
 if(mine){
  const m={New:['We have received your enquiry '+mine.id+'. The Mulberry team will follow up. You can also book a consultation.',[['Book a consultation','book']]],
   'In Review':['Your enquiry '+mine.id+' is being reviewed by the Mulberry team.',[['Book a consultation','book']]],
   'Quote Sent':['Your quotation for '+mine.id+' is ready. Open the profile icon at the top to see it, or book a consultation to finalize.',[['Book a consultation','book']]],
   Approved:['Good news: '+mine.id+' is approved. The Mulberry team will confirm your booking with you.',[['Book a consultation','book']]],
   Booked:['Your wedding booking is confirmed. Congratulations! The Mulberry team will be in touch about the next steps.',[]],
   Declined:['Would you like to start a fresh plan?',[['Plan your wedding','plan']]],
   Closed:['Would you like to start a fresh plan?',[['Plan your wedding','plan']]]}[mine.status];
  if(m)return C('h-'+mine.status,m[0],m[1]);
 }
 if((d.fns||[]).length)return C('h-draft','You have an unfinished plan with '+d.fns.length+' function'+(d.fns.length>1?'s':'')+'. Want to pick up where you left off?',[['Continue my plan','custom'],['Plan your wedding','plan']]);
 return C('h-new','Ready to start? Choose a ready-made package or customize every function.',[['Plan your wedding','plan'],['Book a consultation','book']]);
}
function assistantReply(q){
 const t=q.toLowerCase(),has=r=>r.test(t);
 const wa=chatLink('Hi Mulberry team, I would like to know more about planning my wedding.');
 if(has(/contact|phone|call|email|mail|reach|talk|whatsapp|number/))return{text:'You can reach the Mulberry team at '+CONTACT.mail+' or call '+CONTACT.p1+' / '+CONTACT.p2+'.',chips:[['Call '+CONTACT.p1,'',telHref(CONTACT.p1)],['Email us','','mailto:'+CONTACT.mail],...(wa?[['WhatsApp','',wa]]:[])]};
 if(has(/price|cost|budget|rate|how much|quot|estimate/))return{text:'Packages start from '+R(minPkg('Premium'))+' (Premium), '+R(minPkg('Elite'))+' (Elite) and '+R(minPkg('Royal'))+' (Royal), plus GST. Single functions start from '+R(minIndiv('Premium'))+'. In Customize you also get a live quotation estimate.',chips:[['Plan your wedding','plan']]};
 if(has(/package|premium|elite|royal|tier/))return{text:'We have three tiers, Premium, Elite and Royal, each with ready-made combo packages or single functions. Open Plan your wedding and choose Package to compare them.',chips:[['Plan your wedding','plan']]};
 if(has(/custom/))return{text:'Customize lets you pick your functions, décor looks and venue, and builds a quotation estimate as you go.',chips:[['Plan your wedding','plan']]};
 if(has(/consult|meet|visit|appointment|video/))return{text:'You can book a studio visit, phone call or video call with the Mulberry team.',chips:[['Book a consultation','book']]};
 if(has(/venue/))return{text:'You can choose your venue in the Customize flow, or mention it in the notes of a package enquiry.',chips:[['Plan your wedding','plan']]};
 if(has(/^(hi|hello|hey|namaste)/))return{text:'Hello! I can help with packages, customizing your wedding, consultations, or reaching the team.',chips:[]};
 return{text:'I can help with packages, customizing your wedding, booking a consultation, or reaching the team. What would you like to do?',chips:[['Plan your wedding','plan'],['Book a consultation','book'],['Talk to the team','contact']]};
}
function Assistant({mode,auth,S,onPlan,go}){
 const [open,setOpen]=useState(false),[msgs,setMsgs]=useState([]),[q,setQ]=useState(''),[nudge,setNudge]=useState(''),[tick,setTick]=useState(0);
 const seen=useRef(new Set()),last=useRef(''),end=useRef(null),inp=useRef(null);
 useEffect(()=>{const h=()=>setTick(t=>t+1);window.addEventListener('mb-track',h);return()=>window.removeEventListener('mb-track',h)},[]);
 const ctx=mode==='admin'?null:concierge(mode,auth,S),key=ctx?ctx.key:'';
 useEffect(()=>{if(!ctx)return;
  if(open){if(last.current!==key){last.current=key;setMsgs(m=>[...m,{from:'bot',text:ctx.text,chips:ctx.chips}])}return}
  if(seen.current.has(key))return;
  const t=setTimeout(()=>{seen.current.add(key);setNudge(ctx.text)},9000);
  return()=>clearTimeout(t)},[key,open,tick]);
 useEffect(()=>{if(!nudge)return;const t=setTimeout(()=>setNudge(''),16000);return()=>clearTimeout(t)},[nudge]);
 useEffect(()=>{if(open){if(end.current)end.current.scrollTop=end.current.scrollHeight;if(inp.current&&window.innerWidth>=640)inp.current.focus()}},[open,msgs]);
 if(!ctx)return null;
 const say=t=>{t=t.trim();if(!t)return;const r=assistantReply(t);setMsgs(m=>[...m,{from:'me',text:t},{from:'bot',text:r.text,chips:r.chips}]);setQ('')};
 const act=(l,a)=>{
  if(a==='contact'){const r=assistantReply('contact');setMsgs(m=>[...m,{from:'me',text:l},{from:'bot',text:r.text,chips:r.chips}]);return}
  setMsgs(m=>[...m,{from:'me',text:l}]);
  if(window.innerWidth<640)setOpen(false);
  if(a==='plan')onPlan();else if(go[a])go[a]()};
 const toggle=()=>{setOpen(o=>!o);setNudge('')};
 return <div className="np fixed right-4 bottom-24 lg:bottom-6 z-40 flex flex-col items-end gap-3" style={{marginBottom:'env(safe-area-inset-bottom,0px)'}}>
  {open&&<div role="dialog" aria-label="Mulberry assistant" onKeyDown={e=>e.key==='Escape'&&setOpen(false)} className="pop w-[22rem] max-w-[calc(100vw-2rem)] h-[30rem] max-h-[68vh] bg-white rounded-3xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden">
   <div className="bg-forest-800 text-white px-4 py-3 flex items-center justify-between gap-3"><div><div className="serif text-xl leading-tight">Mulberry assistant</div><div className="text-[11px] text-white/70">Suggestions based on what you do on this site</div></div>
    <button type="button" onClick={()=>setOpen(false)} aria-label="Close assistant" className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-lg">×</button></div>
   <div ref={end} role="log" aria-live="polite" className="flex-1 overflow-auto px-3 py-3 space-y-3 bg-[#fffaf0]">
    {msgs.map((m,i)=><div key={i} className={m.from==='me'?'flex justify-end':''}>
     <div className={'max-w-[85%] rounded-2xl px-3 py-2 text-sm '+(m.from==='me'?'bg-forest-800 text-white':'bg-white border border-stone-200 text-stone-800')}>{m.text}</div>
     {m.chips&&m.chips.length>0&&i===msgs.length-1&&<div className="flex flex-wrap gap-2 mt-2">{m.chips.map(([l,a,h])=>h?<a key={l} href={h} target={h.startsWith('http')?'_blank':undefined} rel="noopener noreferrer" className="px-3 py-1.5 rounded-full border border-forest-800 text-forest-800 text-xs hover:bg-forest-100">{l}</a>:<button type="button" key={l} onClick={()=>act(l,a)} className="px-3 py-1.5 rounded-full border border-forest-800 text-forest-800 text-xs hover:bg-forest-100">{l}</button>)}</div>}
    </div>)}
   </div>
   <form className="p-3 border-t border-stone-200 flex gap-2" onSubmit={e=>{e.preventDefault();say(q)}}>
    <input ref={inp} className={inputCls} placeholder="Ask about packages, pricing…" value={q} onChange={e=>setQ(e.target.value)} maxLength={200} aria-label="Type your question"/>
    <Btn p type="submit" disabled={!q.trim()}>Send</Btn></form>
  </div>}
  {!open&&nudge&&<button type="button" onClick={toggle} className="pop max-w-[16rem] text-left bg-white rounded-2xl shadow-xl border border-gold-400/50 px-4 py-3 text-sm text-stone-700">{nudge}<span className="block mt-1 text-xs text-forest-800 underline">Tap to chat</span></button>}
  <button type="button" onClick={toggle} aria-label={open?'Close assistant':'Open Mulberry assistant'} aria-expanded={open} className="relative w-14 h-14 rounded-full bg-forest-800 text-white shadow-xl border-2 border-gold-400 flex items-center justify-center hover:bg-forest-900 transition">
   <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4.5"/></svg>
   {!open&&nudge&&<span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 border-2 border-white"/>}
  </button>
 </div>}

function App(){
 const init=()=>{try{const s=JSON.parse(localStorage.getItem('epp-v3'));if(s&&s.draft){return{...s,enq:[],draft:{...s.draft,guests:200}}}}catch(e){}return{enq:[],T:T0,V:V0,draft:blank}};
  const up_=f=>setS(s=>{const d=s.draft;return{...s,draft:{...d,done:null,fns:f&&!d.fns.includes(f)?[...d.fns,f]:d.fns,req:f&&!d.req[f]?{...d.req,[f]:dflt(f,d.guests)}:d.req}}});
 const API_BASE = window.MULBERRY_API_URL || 'http://localhost:5000';

const [S,setS] = useState(init);
 const [mode,setMode] = useState('home');

// Google Drive photos
const [drivePhotos,setDrivePhotos] = useState([]);
const [driveLoading,setDriveLoading] = useState(true);
const [driveError,setDriveError] = useState('');
const [reloadN,setReloadN] = useState(0);
 const lib = React.useMemo(()=>makeLib(drivePhotos,driveLoading,driveError,()=>setReloadN(x=>x+1)),[drivePhotos,driveLoading,driveError]);
 useEffect(()=>{if(lib.all.length){const c={};lib.all.forEach(p=>{const k=lib.label(p);c[k]=(c[k]||0)+1});console.info('[Mulberry] Drive photos by category:',c,lib.missing.length?'| no photos for: '+lib.missing.join(', '):'')}},[lib.all.length]);
const [auth,setAuth] = useState(()=>{try{const a=JSON.parse(localStorage.getItem(AUTH_KEY));if(a&&a.token)return a}catch(e){}return null});
const [loaded,setLoaded] = useState(false);
const [syncMsg,setSyncMsg] = useState('');
const [clientDrafts,setClientDrafts] = useState({package:null,custom:null});
const [draftsLoading,setDraftsLoading] = useState(()=>{try{const a=JSON.parse(localStorage.getItem(AUTH_KEY));return !!(a&&a.role==='client'&&a.token)}catch(e){return false}});
const [draftLoadError,setDraftLoadError] = useState('');
const [draftLoadRetry,setDraftLoadRetry] = useState(0);
const [draftSyncMsg,setDraftSyncMsg] = useState('');
const [draftRetry,setDraftRetry] = useState(0);
const [focus,setFocus] = useState(null);
const [planOpen,setPlanOpen] = useState(false);
const [signInNote,setSignInNote] = useState('');
const [menu,setMenu] = useState(false);
const [plans,setPlans] = useState(()=>{try{return JSON.parse(sessionStorage.getItem('mb-plans'))||{}}catch(e){return{}}});
const headRef = useRef(null);
const synced = useRef({enq:{},cfg:''});
const draftSaved=useRef({package:'',custom:''});
const draftQueues=useRef({package:Promise.resolve(),custom:Promise.resolve()});
const draftTimers=useRef({});
const preserveGuestCustomDraft=useRef(false);
const pendingPackageDraft=useRef(null);
const logout = ()=>{Object.values(draftTimers.current).forEach(clearTimeout);draftTimers.current={};preserveGuestCustomDraft.current=false;pendingPackageDraft.current=null;try{sessionStorage.removeItem('mb-plans')}catch(e){}setPlans({});setClientDrafts({package:null,custom:null});setMenu(false);try{localStorage.removeItem(AUTH_KEY);localStorage.removeItem('epp-v3')}catch(e){}synced.current={enq:{},cfg:''};draftSaved.current={package:'',custom:''};draftQueues.current={package:Promise.resolve(),custom:Promise.resolve()};setLoaded(false);setDraftsLoading(false);setDraftLoadError('');setSyncMsg('');setDraftSyncMsg('');setAuth(null);setS({enq:[],T:T0,V:V0,draft:blank});setMode('home')};
const login = a=>{try{localStorage.setItem(AUTH_KEY,JSON.stringify(a))}catch(e){}setLoaded(false);if(a.role==='client'){setDraftsLoading(true);setDraftLoadError('');preserveGuestCustomDraft.current=mode==='client';pendingPackageDraft.current=mode==='package'?clientDrafts.package?.data||null:null}else{setDraftsLoading(false);setClientDrafts({package:null,custom:null});preserveGuestCustomDraft.current=false;pendingPackageDraft.current=null}setAuth(a);setSignInNote('');setMode(a.role==='staff'?'admin':'home')};
const api = React.useMemo(()=>(path,opts)=>apiCall(path,{...opts,token:auth&&auth.token}).catch(e=>{if(e.status===401&&auth)logout();throw e}),[auth&&auth.token]);
const authVal = React.useMemo(()=>({auth,api,logout}),[auth&&auth.token]);
const updateClientDraft=React.useCallback((type,data)=>{
 if(!data)return;
 setClientDrafts(current=>JSON.stringify(current[type]?.data)===JSON.stringify(data)?current:{...current,[type]:{...(current[type]||{}),data}});
},[]);
const savePackageDraft=React.useCallback(data=>updateClientDraft('package',data),[updateClientDraft]);

// After login: load this user's enquiries (staff: all, client: only their own) and shared prices/venues
useEffect(()=>{
 if(!auth)return;
 let live=true;
 if(auth.role==='client'){setDraftsLoading(true);setDraftLoadError('')}
 (async()=>{
  try{
   const [c,e,d]=await Promise.all([
    api('/api/config'),
    api('/api/enquiries'),
    auth.role==='client'?api('/api/drafts'):Promise.resolve({data:{package:null,custom:null}})
   ]);
   if(!live)return;
   const enq=e.data||[];
   const drafts=d.data||{package:null,custom:null};
   const savedPackage=drafts.package||null,savedCustom=drafts.custom||null;
   const packageForState=savedPackage||(pendingPackageDraft.current?{data:pendingPackageDraft.current,updatedAt:null}:null);
   pendingPackageDraft.current=null;
   setClientDrafts({package:packageForState,custom:savedCustom});
   draftSaved.current={package:savedPackage?JSON.stringify(savedPackage.data):'',custom:savedCustom?JSON.stringify(savedCustom.data):''};
   setDraftSyncMsg('');
   setDraftLoadError('');
   setDraftsLoading(false);
   const keepGuestCustom=preserveGuestCustomDraft.current;
   preserveGuestCustomDraft.current=false;
   const hasCfg=Array.isArray(c.T)&&c.T.length&&Array.isArray(c.V)&&c.V.length;
   synced.current.enq=Object.fromEntries(enq.map(x=>[x.id,JSON.stringify(x)]));
   setS(s=>{const T=hasCfg?c.T:s.T,V=hasCfg?c.V:s.V,saved=savedCustom&&savedCustom.data&&savedCustom.data.draft,localMatchesAccount=s.draft.email&&auth.email&&s.draft.email.trim().toLowerCase()===auth.email.toLowerCase(),draft=saved?{...blank,...saved}:keepGuestCustom||localMatchesAccount?s.draft:{...blank,name:auth.name||'',email:auth.email||''};synced.current.cfg=hasCfg?JSON.stringify({T:c.T,V:c.V}):'';return{...s,enq,T:fillMissingThemes(T),V,draft:{...draft,name:draft.name||auth.name||'',email:draft.email||auth.email||''}}});
   setSyncMsg('');setLoaded(true);
  }catch(err){if(live){setDraftsLoading(false);setDraftLoadError(err.message);setSyncMsg('Could not load data: '+err.message)}}
 })();
 return()=>{live=false};
},[auth&&auth.token,draftLoadRetry]);

useEffect(()=>{
 if(!auth||auth.role!=='client'||!loaded)return;
 const d=S.draft||{};
 const hasProgress=!!((d.fns||[]).length||(d.cart||[]).length||d.step>1||d.phone||d.date||d.culture||d.cname||d.reg||(d.email&&d.email!==auth.email)||(d.name&&d.name!==auth.name)||d.vpref!==blank.vpref||d.budget!==blank.budget||Object.keys(d.req||{}).length);
 if(hasProgress&&!d.done)updateClientDraft('custom',{draft:d,quote:calc(d,S.T)});
},[S.draft,S.T,auth&&auth.token,loaded,updateClientDraft]);

useEffect(()=>{
 if(!auth||auth.role!=='client'||!loaded)return;
 const types=['package','custom'];
 for(const type of types){
  const entry=clientDrafts[type],data=entry&&entry.data;
  if(!data)continue;
  const serialized=JSON.stringify(data);
  if(serialized===draftSaved.current[type])continue;
  clearTimeout(draftTimers.current[type]);
  draftTimers.current[type]=setTimeout(()=>{
   draftTimers.current[type]=null;
   setDraftSyncMsg('Saving your drafts…');
   const task=draftQueues.current[type].catch(()=>{}).then(async()=>{
    await api('/api/drafts/'+type,{method:'PUT',body:{data}});
    draftSaved.current[type]=serialized;
    setClientDrafts(current=>{
     if(JSON.stringify(current[type]?.data)!==serialized)return current;
     return{...current,[type]:{...current[type],updatedAt:new Date().toISOString()}};
    });
    setDraftSyncMsg('Your drafts are saved to your account.');
   }).catch(error=>{setDraftSyncMsg('Draft save failed: '+error.message)});
   draftQueues.current[type]=task;
  },600);
 }
 return()=>types.forEach(type=>clearTimeout(draftTimers.current[type]));
},[clientDrafts,loaded,auth&&auth.token,draftRetry,api]);

const deleteClientDraft=React.useCallback(async(type)=>{
 const entry=clientDrafts[type];
 if(!entry)return;
 const title=type==='package'?'Package':'Customize';
 if(!window.confirm('Delete your saved '+title+' draft? This cannot be undone.'))return;
 clearTimeout(draftTimers.current[type]);
 draftTimers.current[type]=null;
 try{
  await draftQueues.current[type].catch(()=>{});
  await api('/api/drafts/'+type,{method:'DELETE'});
  draftSaved.current[type]='';
  setClientDrafts(current=>({...current,[type]:null}));
  if(type==='custom')setS(current=>({...current,draft:{...blank,name:auth?.name||'',email:auth?.email||''}}));
  setDraftSyncMsg(title+' draft deleted from your account.');
 }catch(error){setDraftSyncMsg('Could not delete the '+title+' draft: '+error.message)}
},[api,auth,clientDrafts]);

// Staff: save edits to MongoDB shortly after they are made
useEffect(()=>{
 if(!auth||auth.role!=='staff'||!loaded)return;
 const t=setTimeout(async()=>{
  try{
   const jobs=S.enq.map(x=>[x,JSON.stringify(x)]).filter(([x,j])=>synced.current.enq[x.id]!==j);
   const cfg=JSON.stringify({T:S.T,V:S.V});
   if(!jobs.length&&synced.current.cfg===cfg)return;
   setSyncMsg('Saving…');
   for(const [x,j] of jobs){await api('/api/enquiries/'+encodeURIComponent(x.id),{method:'PUT',body:{data:x,status:x.status}});synced.current.enq[x.id]=j}
   if(synced.current.cfg!==cfg){await api('/api/config',{method:'PUT',body:{T:S.T,V:S.V}});synced.current.cfg=cfg}
   setSyncMsg('All changes saved');
  }catch(err){setSyncMsg('Save failed: '+err.message)}
 },800);
 return()=>clearTimeout(t);
},[S.enq,S.T,S.V,loaded,auth&&auth.token]);

// Client: refresh own enquiries so 'viewed' / status changes show up
useEffect(()=>{
 if(!auth||auth.role!=='client'||!loaded)return;
 const iv=setInterval(async()=>{try{const fresh=(await api('/api/enquiries')).data||[];setS(s=>JSON.stringify(s.enq)===JSON.stringify(fresh)?s:{...s,enq:fresh})}catch(err){}},30000);
 return()=>clearInterval(iv);
},[loaded,auth&&auth.token]);

// Staff: pick up new client enquiries every 10 seconds
useEffect(()=>{
 if(!auth||auth.role!=='staff'||!loaded)return;
 const iv=setInterval(async()=>{
  try{
   const fresh=(await api('/api/enquiries')).data||[];
   setS(s=>{const byId=Object.fromEntries(s.enq.map(x=>[x.id,x]));let changed=false;const out=[];
    for(const x of fresh){const j=JSON.stringify(x),cur=byId[x.id],old=synced.current.enq[x.id];
     if(!cur){out.push(x);synced.current.enq[x.id]=j;changed=true}
     else if(JSON.stringify(cur)===old&&j!==old){out.push(x);synced.current.enq[x.id]=j;changed=true}
     else out.push(cur)}
    s.enq.forEach(cur=>{if(!fresh.some(f=>f.id===cur.id))out.push(cur)});
    return changed?{...s,enq:out}:s});
  }catch(err){}
 },10000);
 return()=>clearInterval(iv);
},[loaded,auth&&auth.token]);
 useEffect(()=>{try{localStorage.setItem('epp-v3',JSON.stringify({...S,enq:[]}))}catch(e){}},[S]);
 // Fetch real photos from Google Drive
useEffect(() => {
  let active = true;

  const loadDrivePhotos = async () => {
    setDriveLoading(true);
    setDriveError('');

    // Retry automatically (the server may still be warming up or Google may hiccup)
    const MAX_TRIES = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_TRIES && active; attempt++) {
      try {
        const response = await fetch(`${API_BASE}/api/photos`);

        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (data.success === false) {
          throw new Error(data.message || 'Photo API reported a failure');
        }

        if (!Array.isArray(data.photos)) {
          throw new Error('Invalid photo response from server');
        }

        if (active) {
          setDrivePhotos([...data.photos,...localAfterPartyPhotos()]);
          setDriveError('');
          setDriveLoading(false);
        }
        return;
      } catch (error) {
        lastError = error;
        console.warn(`Photo load attempt ${attempt}/${MAX_TRIES} failed:`, error.message);
        if (attempt < MAX_TRIES) {
          await new Promise((r) => setTimeout(r, 500 * attempt));
        }
      }
    }

    if (active) {
      setDriveError((lastError && lastError.message) || 'Unable to load Drive photos');
      setDriveLoading(false);
    }
  };

  loadDrivePhotos();

  return () => {
    active = false;
  };
}, [reloadN]);
 const isClient=!!auth&&auth.role==='client';
 const packageAtQuote=['quote','form','done'].includes(clientDrafts.package?.data?.stage);
 const customAtQuote=Number(clientDrafts.custom?.data?.draft?.step)>=8||!!clientDrafts.custom?.data?.draft?.done;
 const canCompareDrafts=isClient&&packageAtQuote&&customAtQuote;
 const showDrafts=()=>{setMenu(false);if(canCompareDrafts)setMode('drafts')};
 const goPackage=()=>{setMenu(false);setMode('package')};
 const goCustom=()=>{setMenu(false);setMode('client')};
 const continueDraft=type=>{
  if(type==='custom'&&clientDrafts.custom?.data?.draft)setS(s=>({...s,draft:{...blank,...clientDrafts.custom.data.draft}}));
  setMode(type==='package'?'package':'client');
 };
 const pick=f=>{if(f)up_(f);goCustom()};
 const plan=()=>{if(auth){setPlanOpen(true)}else{setSignInNote('plan');setMode('signin')}};
 const goTo=id=>{setMenu(false);setMode('home');setTimeout(()=>{const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:'smooth'})},120)};
 const goAbout=()=>goTo('about');
 const goContact=()=>{const el=document.getElementById('contact');if(el)el.scrollIntoView({behavior:'smooth'})};
 const getInTouch=()=>{if(auth){setMode('book')}else{setSignInNote('book');setMode('signin')}};
 // The client's chosen route appears in the header: Packages and/or Customize
 useEffect(()=>{if(!isClient)return;const k=mode==='package'?'package':mode==='client'?'custom':null;if(k&&!plans[k]){const n={...plans,[k]:1};setPlans(n);try{sessionStorage.setItem('mb-plans',JSON.stringify(n))}catch(e){}}},[mode,isClient]);
 useEffect(()=>{setMenu(false)},[mode]);
 useEffect(()=>{if(!menu)return;const h=e=>{if(headRef.current&&!headRef.current.contains(e.target))setMenu(false)},k=e=>e.key==='Escape'&&setMenu(false);document.addEventListener('mousedown',h);document.addEventListener('keydown',k);return()=>{document.removeEventListener('mousedown',h);document.removeEventListener('keydown',k)}},[menu]);
 const navItems=[{k:'home',l:'Home',a:mode==='home',go:()=>setMode('home')},{k:'about',l:'About us',go:goAbout},
  ...(!auth?[{k:'staff-login',l:'Staff Login',a:mode==='admin',go:()=>setMode('admin')}]:[]),
  ...(isClient?[...(canCompareDrafts?[{k:'drafts',l:'My drafts',a:mode==='drafts',go:showDrafts}]:[]),...((plans.package||mode==='package')?[{k:'package',l:'Packages',a:mode==='package',go:goPackage}]:[]),...((plans.custom||mode==='client')?[{k:'client',l:'Customize',a:mode==='client',go:goCustom}]:[]),{k:'book',l:'Book Consultation',a:mode==='book',go:()=>setMode('book')}]:[]),
  ...(auth&&auth.role==='staff'?[{k:'admin',l:'Employee Dashboard',a:mode==='admin',go:()=>setMode('admin')}]:[])];
 const profile=auth&&<ProfileMenu auth={auth} enq={S.enq} syncMsg={syncMsg} logout={logout} goClient={goCustom} goStaff={id=>{if(id)setFocus({id,t:Date.now()});setMode('admin')}}/>;
 const openSignIn=()=>{setMenu(false);setSignInNote('');setMode('signin')};
 const signBtn=<button type="button" onClick={openSignIn} className={'flex items-center justify-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition text-white '+(mode==='signin'?'bg-forest-900':'bg-forest-800 hover:bg-forest-900')}><svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>Sign In</button>;
 return <PhotoCtx.Provider value={lib}><AuthCtx.Provider value={authVal}><div><header ref={headRef} className="np sticky top-0 z-40 px-3 pt-3"><div className="relative max-w-6xl mx-auto px-3 sm:px-4 py-2 flex items-center gap-2 rounded-3xl lg:rounded-full bg-[#fffaf0]/90 backdrop-blur shadow-lg border border-gold-400/40">
  <button type="button" onClick={()=>{setMenu(false);setMode('home')}} className="flex items-center gap-2 flex-1 min-w-0 text-left"><img src={LOGO} alt="Mulberry Wedding Planning logo" className="h-10 w-10 sm:h-11 sm:w-11 rounded-full shrink-0"/><span className="display text-xl sm:text-2xl text-forest-900 truncate">MULBERRY<span className="block text-[9px] sm:text-[10px] font-sans tracking-[.25em] text-gold-500 -mt-1">WEDDING PLANNING</span></span></button>
  <nav aria-label="Main" className="hidden lg:flex items-center gap-1">{navItems.map(n=><Tab key={n.k} a={n.a} onClick={n.go}>{n.l}</Tab>)}</nav>
  <div className="hidden lg:flex items-center gap-3">{auth?profile:signBtn}</div>
  <div className="flex lg:hidden items-center gap-2 shrink-0">{auth&&profile}
   <button type="button" onClick={()=>setMenu(m=>!m)} aria-label={menu?'Close menu':'Open menu'} aria-expanded={menu} aria-controls="mb-menu" className="w-10 h-10 rounded-full border border-gold-400/60 text-forest-800 flex items-center justify-center hover:bg-forest-100 transition">
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{menu?<path d="M6 6l12 12M18 6L6 18"/>:<path d="M4 7h16M4 12h16M4 17h16"/>}</svg></button></div>
  {menu&&<div id="mb-menu" className="pop lg:hidden absolute left-0 right-0 top-full mt-2 rounded-3xl bg-[#fffaf0] shadow-xl border border-gold-400/40 p-3 max-h-[75vh] overflow-auto">
   <nav aria-label="Menu" className="flex flex-col gap-1">{navItems.map(n=><button type="button" key={n.k} onClick={()=>{setMenu(false);n.go()}} className={'text-left px-4 py-3 rounded-2xl text-base font-medium transition '+(n.a?'bg-forest-800 text-white':'text-forest-800 hover:bg-forest-100')}>{n.l}</button>)}</nav>
   {!auth&&<div className="mt-2 pt-3 border-t border-gold-400/30 flex flex-col gap-3 items-stretch">{signBtn}</div>}
  </div>}
 </div></header>
  {mode === 'home' ? (
  <>
    <Home pick={pick} onPlan={plan} drivePhotos={drivePhotos}/>

  </>
) : (
  <main className="p-4 md:p-8">
    <div key={mode} className="fu">
      {mode === 'signin'
        ? <ClientLogin onLogin={login} title="Sign in or sign up" sub={signInNote==='plan'?'Please sign in to plan your wedding. New here? Choose “Create account” with your name, email and a password.':signInNote==='book'?'Please sign in to book a consultation with the Mulberry team. New here? Choose “Create account”.':'Sign in with your email and password, or create an account in a minute.'} />
        : mode === 'drafts'
        ? (isClient?<ClientDrafts drafts={clientDrafts} loading={draftsLoading} loadError={draftLoadError} message={draftSyncMsg} onContinue={continueDraft} onDelete={deleteClientDraft} onRetry={()=>setDraftRetry(n=>n+1)} onRetryLoad={()=>setDraftLoadRetry(n=>n+1)}/>:<Home pick={pick} onPlan={plan} drivePhotos={drivePhotos}/>)
        : mode === 'package'
        ? <PackagePage up={setS} onLogin={login} goDrafts={showDrafts} goCustom={goCustom} goBook={()=>setMode('book')} initialDraft={clientDrafts.package?.data} onDraftChange={savePackageDraft} canCompareDrafts={canCompareDrafts} />
        : mode === 'client'
        ? (auth ? <Client S={S} up={setS} onDrafts={showDrafts} onExplorePackages={goPackage} canCompareDrafts={canCompareDrafts} /> : <ClientLogin onLogin={login} />)
        : mode === 'book'
        ? (!auth ? <ClientLogin onLogin={login} />
           : auth.role === 'client' ? <BookingPage defaultName={(S.enq[0] && S.enq[0].name) || ''} />
           : <div className="max-w-md mx-auto text-center text-sm text-stone-600">Staff manage consultations in the Employee Dashboard under “Consultations”. <button type="button" className="underline" onClick={()=>setMode('admin')}>Open dashboard</button></div>)
        : (auth && auth.role === 'staff' ? <Admin S={S} up={setS} focus={focus} /> : <StaffLogin onLogin={login} />)
      }
    </div>
  </main>
)}
  <Footer onPlan={plan} goHome={()=>{setMode('home');window.scrollTo({top:0,behavior:'smooth'})}} goTo={goTo} goContact={goContact} onTouch={getInTouch}/><Assistant mode={mode} auth={auth} S={S} onPlan={plan} go={{book:()=>setMode('book'),custom:goCustom,pkg:goPackage,about:goAbout,signin:openSignIn}}/>{planOpen&&<PlanChooser onClose={()=>setPlanOpen(false)} onPackage={()=>{setPlanOpen(false);goPackage()}} onCustom={()=>{setPlanOpen(false);goCustom()}}/>}</div></AuthCtx.Provider></PhotoCtx.Provider>}
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
