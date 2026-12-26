import fs from 'node:fs'
function render(rows){
 const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&hellip;/g,'…').replace(/\s+/g,' ').trim().replace(/([\\*\[\]<>`])/g,'\\$1')
 let files={},index='# Edelweis\n\n[Buka situs Edelweis](https://edelweis.my.id/) · [Artikel](#artikel) · [Halaman](#halaman)\n\nPilih judul untuk membaca ringkasan atau klik **Baca lengkap** untuk langsung ke sumber.\n'
 for(let k of ['posts','pages']){
 let group=rows.filter(x=>x.k===k).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
 if(!group.length)throw Error(k)
 index+='\n## '+(k==='posts'?'Artikel':'Halaman')+'\n\n'
 for(let x of group){
 if(!Number.isSafeInteger(x.id)||!/^https:\/\/edelweis\.my\.id\/[^\s()<>]*$/.test(x.link))throw Error(x.id)
 let path=k+'/'+x.id+'.md',title=clean(x.title),excerpt=clean(x.excerpt).slice(0,440),url=x.link+(x.link.includes('?')?'&':'?')+'utm_source=github&utm_medium=referral&utm_campaign=edelweis'
 if(files[path])throw Error(path)
 index+='- '+x.date.slice(0,10)+' · ['+title+']('+path+') · [Baca lengkap]('+url+')\n'
 files[path]='# '+title+'\n\n'+(excerpt?excerpt+'\n\n':'')+'**[Baca selengkapnya di Edelweis →]('+url+')**\n\nSumber asli · [edelweis.my.id]('+x.link+') · '+x.date.slice(0,10)+'\n'
 }}
 files['README.md']=index
 return files
}
let rows=[]
for(const k of ['posts','pages']){
 let max=1,total
 for(let p=1;p<=max;p++){
 let res,items
 for(let attempt=0;attempt<3;attempt++){
 try{
 res=await fetch((attempt===0?'https://public-api.wordpress.com/wp/v2/sites/edelweis.my.id/':'https://edelweis.my.id/wp-json/wp/v2/')+k+'?status=publish&per_page=50&orderby=id&order=asc&_fields=id,title,date,link,excerpt,status&page='+p,{headers:{Accept:'application/json','Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000),redirect:'error'})
 console.log(k,p,res.status,res.headers.get('content-type'))
 if(!res.ok)throw Error(k+' HTTP '+res.status)
 items=await res.json()
 if(!Array.isArray(items)||!items.length)throw Error('Empty response')
 break
 }catch(err){if(attempt===2)throw err;await new Promise(r=>setTimeout(r,2000*(attempt+1)))}
 }
 if(!res.headers.has('x-wp-total')||!res.headers.has('x-wp-totalpages')){
 max=items.length===50?p+1:p
 total=(p-1)*50+items.length
 }else{
 max=Number(res.headers.get('x-wp-totalpages'))
 total=Number(res.headers.get('x-wp-total'))
 }
 for(const x of items){
 if(x.status!=='publish'||typeof x.excerpt?.protected!=='boolean')throw Error('Unexpected response')
 rows.push({...x,k,title:x.title.rendered,excerpt:x.excerpt.rendered,locked:x.excerpt.protected})
 }}
 if(rows.filter(x=>x.k===k).length!==total)throw Error('Incomplete collection')
}
const previous=fs.readFileSync('README.md','utf8').split('utm_source=github').length-1
if(rows.length<previous*0.9)throw Error('Check unexpected inventory drop')
const files=render(rows.filter(x=>!x.locked))
for(const k of ['posts','pages']){
 fs.mkdirSync(k,{recursive:true})
 for(const f of fs.readdirSync(k))if(/^\d+\.md$/.test(f)&&!files[k+'/'+f])fs.unlinkSync(k+'/'+f)
}
for(const [path,content] of Object.entries(files))fs.writeFileSync(path,content)
