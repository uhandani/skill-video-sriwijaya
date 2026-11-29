// Rekam wallpaper UDcation frame demi frame (jam dikendalikan Playwright) -> JPEG -> MP4.
// Cuaca disimulasikan (respons Open-Meteo tiruan) agar tiap kondisi bisa direkam kapan saja.
// Pakai (dari folder studio/):  node scripts/rekam-wallpaper.js public/video/wallpaper-udcation [malam siang senja hujan interaksi]
// Butuh: playwright (sudah terpasang global di lingkungan cloud) dan ffmpeg.
const {chromium}=require('playwright');
const {execSync}=require('child_process');
const fs=require('fs');
const path=require('path');
const WP='file://'+path.resolve(__dirname,'../../wallpaper-udcation/index.html');
const OUT=path.resolve(process.argv[2]||'public/video/wallpaper-udcation');
const KET={0:'Cerah',1:'Cerah berawan',3:'Mendung',63:'Hujan sedang'};
const cuaca=(code,day,t)=>JSON.stringify({current:{temperature_2m:t,relative_humidity_2m:80,is_day:day,weather_code:code,wind_speed_10m:9},
  daily:{sunrise:['2026-11-29T05:33'],sunset:['2026-11-29T17:58'],temperature_2m_max:[32],temperature_2m_min:[25],precipitation_probability_max:[code>=51?80:20]}});
const CURSOR=`(()=>{const c=document.createElement('div');c.id='kursor';c.innerHTML='<svg width="34" height="44" viewBox="0 0 17 22"><path d="M1 1 L1 17 L5 13 L8 20 L11 19 L8 12 L14 12 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
 c.style.cssText='position:fixed;left:-60px;top:-60px;z-index:99999;pointer-events:none;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.5))';document.body.appendChild(c);
 addEventListener('pointermove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'},true);})()`;

// Taskbar generik (bukan logo/ikon resmi OS) agar rekaman terlihat seperti desktop laptop sungguhan
const TASKBAR=(suhu,ket)=>`(()=>{const t=document.createElement('div');t.id='taskbar';
 t.style.cssText='position:fixed;left:0;right:0;bottom:0;height:48px;z-index:99990;display:flex;align-items:center;background:rgba(38,43,74,.96);border-top:1px solid rgba(237,181,61,.25);backdrop-filter:blur(8px);font-family:Segoe UI,Arial,sans-serif;color:#F1E6D0';
 const ik=(inner,aktif)=>'<div style="width:40px;height:40px;border-radius:6px;display:grid;place-items:center;position:relative;'+(aktif?'background:rgba(255,255,255,.08)':'')+'">'+inner+(aktif?'<div style="position:absolute;bottom:1px;width:16px;height:3px;border-radius:2px;background:#EDB53D"></div>':'')+'</div>';
 const svg=(b)=>'<svg width="24" height="24" viewBox="0 0 24 24">'+b+'</svg>';
 const menu=svg('<g fill="#9FB4FF">'+[4,10,16].map(x=>[4,10,16].map(y=>'<circle cx="'+(x+2)+'" cy="'+(y+2)+'" r="2.2"/>').join('')).join('')+'</g>');
 const cari='<div style="width:200px;height:32px;border-radius:16px;background:rgba(255,255,255,.1);display:flex;align-items:center;gap:8px;padding:0 12px;font-size:13px;color:rgba(241,230,208,.7)">'+svg('<circle cx="10" cy="10" r="6" fill="none" stroke="#F1E6D0" stroke-width="2"/><line x1="15" y1="15" x2="20" y2="20" stroke="#F1E6D0" stroke-width="2"/>')+'Cari</div>';
 const folder=svg('<path d="M2 6h7l2 2h11v11H2z" fill="#F3C94B"/><path d="M2 9h20v10H2z" fill="#F6D86E"/>');
 const web=svg('<circle cx="12" cy="12" r="10" fill="#2F7BEA"/><ellipse cx="12" cy="12" rx="4" ry="10" fill="none" stroke="#fff" stroke-width="1.5"/><line x1="2" y1="12" x2="22" y2="12" stroke="#fff" stroke-width="1.5"/>');
 const term=svg('<rect x="2" y="3" width="20" height="18" rx="3" fill="#1B1F3B" stroke="#EDB53D" stroke-width="1.2"/><path d="M6 9l4 3-4 3" fill="none" stroke="#EDB53D" stroke-width="2"/><line x1="12" y1="16" x2="17" y2="16" stroke="#EDB53D" stroke-width="2"/>');
 const kode=svg('<rect x="2" y="2" width="20" height="20" rx="4" fill="#2237C9"/><path d="M9 8l-4 4 4 4M15 8l4 4-4 4" fill="none" stroke="#fff" stroke-width="2"/>');
 const wp=svg('<rect x="2" y="4" width="20" height="16" rx="3" fill="#262B4A" stroke="#EDB53D" stroke-width="1.5"/><path d="M12 7 L16 15 L8 15 Z" fill="none" stroke="#EDB53D" stroke-width="1.6"/><circle cx="12" cy="12.5" r="1.3" fill="#F1E6D0"/>');
 const catat=svg('<rect x="4" y="2" width="16" height="20" rx="2" fill="#F1E6D0"/><line x1="7" y1="8" x2="17" y2="8" stroke="#262B4A" stroke-width="1.5"/><line x1="7" y1="12" x2="17" y2="12" stroke="#262B4A" stroke-width="1.5"/><line x1="7" y1="16" x2="13" y2="16" stroke="#262B4A" stroke-width="1.5"/>');
 t.innerHTML='<div style="display:flex;align-items:center;gap:10px;padding-left:16px;width:300px;font-size:13px;line-height:1.2">'+svg('<circle cx="9" cy="10" r="5" fill="#EDB53D"/><path d="M8 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11 2 3 3 0 0 0 0 6z" fill="#D8DCE6"/>')+'<div><b style="font-weight:600">${suhu}°C</b><br><span style="color:rgba(241,230,208,.7)">${ket}</span></div></div>'+
  '<div style="flex:1;display:flex;justify-content:center;align-items:center;gap:6px">'+ik(menu)+cari+ik(folder)+ik(web)+ik(term,true)+ik(kode)+ik(catat)+ik(wp,true)+'</div>'+
  '<div style="width:300px;display:flex;justify-content:flex-end;align-items:center;gap:14px;padding-right:18px;font-size:13px">'+
  svg('<path d="M7 14l5-5 5 5" fill="none" stroke="#F1E6D0" stroke-width="2"/>')+
  svg('<path d="M3 9a13 13 0 0 1 18 0M6 12.5a8.5 8.5 0 0 1 12 0M9 16a4 4 0 0 1 6 0" fill="none" stroke="#F1E6D0" stroke-width="1.8"/><circle cx="12" cy="19" r="1.4" fill="#F1E6D0"/>')+
  svg('<path d="M4 9h4l5-4v14l-5-4H4z" fill="#F1E6D0"/><path d="M16 8a5 5 0 0 1 0 8" fill="none" stroke="#F1E6D0" stroke-width="1.8"/>')+
  svg('<rect x="2" y="7" width="18" height="10" rx="2" fill="none" stroke="#F1E6D0" stroke-width="1.6"/><rect x="4" y="9" width="11" height="6" fill="#F1E6D0"/><rect x="20" y="10" width="2" height="4" fill="#F1E6D0"/>')+
  '<div id="tbJam" style="text-align:right;line-height:1.25"></div></div>';
 document.body.appendChild(t);
 const p=n=>String(n).padStart(2,'0');const j=()=>{const d=new Date();document.getElementById('tbJam').innerHTML=p(d.getHours())+'.'+p(d.getMinutes())+'<br>'+p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear();};j();setInterval(j,1000);})()`;
async function klip(b,nama,{iso,code,day,t,detik,aksi={},init}){
  const dir=path.join(require('os').tmpdir(),`rekam-${nama}`); fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir);
  const p=await b.newPage({viewport:{width:1920,height:1080}});
  await p.route('**/api.open-meteo.com/**',r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:cuaca(code,day,t)}));
  await p.clock.install({time:new Date(iso)});
  await p.goto(WP); await p.evaluate(()=>localStorage.clear()); await p.reload();
  await p.clock.runFor(1500); await p.evaluate(CURSOR); await p.evaluate(TASKBAR(t,KET[code]));
  if(init) await p.evaluate(init);
  const N=Math.round(detik*30);
  for(let f=0;f<N;f++){
    if(aksi[f]) await aksi[f](p);
    await p.clock.runFor(1000/30);
    await p.screenshot({path:`${dir}/${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:93});
  }
  await p.close();
  execSync(`ffmpeg -y -loglevel error -framerate 30 -i ${dir}/%04d.jpg -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p ${OUT}/${nama}.mp4`);
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('ok',nama);
}
const terbang=(x,y)=>p=>p.evaluate(([x,y])=>{garuda.tunggu=1e9;terbangKe({x,y});},[x,y]);
// gerak kursor halus: dari (x0,y0) ke (x1,y1) selama n frame mulai frame f
function gerak(aksi,f,n,[x0,y0],[x1,y1]){for(let i=0;i<=n;i++){const k=i/n,e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;aksi[f+i]=p=>p.mouse.move(x0+(x1-x0)*e,y0+(y1-y0)*e);}}
(async()=>{
  const b=await chromium.launch();
  const pilih=process.argv.slice(3);
  const ada=n=>!pilih.length||pilih.includes(n);
  if(ada('malam')) await klip(b,'malam',{iso:'2026-11-29T21:10:00',code:0,day:0,t:27,detik:10,
    init:()=>{garuda.x=200;garuda.y=53;garuda.state='hinggap';garuda.tunggu=1e9;},
    aksi:{20:terbang(110,72),130:terbang(160,84),230:terbang(84,79)}});
  if(ada('siang')) await klip(b,'siang',{iso:'2026-11-29T10:30:00',code:1,day:1,t:31,detik:4.5,
    init:()=>{garuda.x=160;garuda.y=84;garuda.state='hinggap';garuda.tunggu=1e9;},aksi:{10:terbang(60,150)}});
  if(ada('senja')) await klip(b,'senja',{iso:'2026-11-29T17:52:00',code:1,day:1,t:28,detik:4,
    init:()=>{garuda.x=209;garuda.y=77;garuda.state='hinggap';garuda.tunggu=1e9;},aksi:{25:terbang(200,53)}});
  if(ada('hujan')) await klip(b,'hujan',{iso:'2026-11-29T15:40:00',code:63,day:1,t:25,detik:4.5,
    init:()=>{garuda.x=188;garuda.y=150;garuda.state='hinggap';garuda.tunggu=1e9;}});
  if(ada('interaksi')){
    const aksi={}; const teks='19:00 Rekam VO wallpaper';
    gerak(aksi,0,18,[1100,600],[250,724]);
    aksi[20]=p=>p.mouse.click(250,724);
    [...teks].forEach((ch,i)=>{aksi[26+i*2]=p=>p.keyboard.type(ch);});
    aksi[26+teks.length*2+6]=p=>p.keyboard.press('Enter');
    const fP=26+teks.length*2+16; gerak(aksi,fP,18,[250,724],[1625,342]); aksi[fP+20]=p=>p.mouse.click(1625,342);
    const fG=fP+40; gerak(aksi,fG,20,[1625,342],[480+209*4,120+66*4]); aksi[fG+22]=p=>p.mouse.click(480+209*4,120+66*4);
    await klip(b,'interaksi',{iso:'2026-11-29T19:20:00',code:3,day:0,t:27,detik:(fG+150)/30,
      init:()=>{garuda.x=209;garuda.y=77;garuda.state='hinggap';garuda.tunggu=1e9;},aksi});
  }
  await b.close();
})();
