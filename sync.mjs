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
 const res=await fetch('https://edelweis.my.id/wp-json/wp/v2/'+k+'?status=publish&per_page=50&orderby=id&order=asc&_fields=id,title,date,link,excerpt,status&page='+p,{signal:AbortSignal.timeout(30000),redirect:'error'})
 if(!res.ok||!res.headers.has('x-wp-total'))throw Error(k+' HTTP '+res.status)
 max=Number(res.headers.get('x-wp-totalpages'))
 total=Number(res.headers.get('x-wp-total'))
 for(const x of await res.json()){
 if(x.status!=='publish'||typeof x.excerpt?.protected!=='boolean')throw Error('Unexpected response')
 rows.push({...x,k,title:x.title.rendered,excerpt:x.excerpt.rendered,locked:x.excerpt.protected})
 }}
 if(rows.filter(x=>x.k===k).length!==total)throw Error('Incomplete collection')
}
const files=render(rows.filter(x=>!x.locked))
for(const k of ['posts','pages']){
 fs.mkdirSync(k,{recursive:true})
 for(const f of fs.readdirSync(k))if(/^\d+\.md$/.test(f)&&!files[k+'/'+f])fs.unlinkSync(k+'/'+f)
}
for(const [path,content] of Object.entries(files))fs.writeFileSync(path,content)
