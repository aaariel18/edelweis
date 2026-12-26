import fs from 'node:fs'
function render(rows){
 const clean=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&hellip;/g,'…').replace(/\s+/g,' ').trim().replace(/([\\*\[\]<>`])/g,'\\$1')
 let files={},index
 for(let k of ['posts','pages']){
 let group=rows.filter(x=>x.k===k).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
 if(!group.length)throw Error(k)

 for(let x of group){
 if(!Number.isSafeInteger(x.id)||!/^https:\/\/edelweis\.my\.id\/[^\s()<>]*$/.test(x.link))throw Error(x.id)
 let path=k+'/'+x.id+'.md',title=clean(x.title),excerpt=clean(x.excerpt).slice(0,440),url=x.link+(x.link.includes('?')?'&':'?')+'utm_source=github&utm_medium=referral&utm_campaign=edelweis'
 if(files[path])throw Error(path)

 files[path]='# '+title+'\n\n'+(excerpt?excerpt+'\n\n':'')+'**[Baca selengkapnya di Edelweis →]('+url+')**\n\nSumber asli · [edelweis.my.id]('+x.link+') · '+x.date.slice(0,10)+'\n'
 }}
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const plain=s=>clean(s).replace(/\\(.)/g,'$1')
 const articles=rows.filter(x=>x.k==='posts').sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
 const pages=rows.filter(x=>x.k==='pages').sort((a,b)=>a.title.localeCompare(b.title,'id'))
 const groups=new Map()
 const tracked=x=>x.link+(x.link.includes('?')?'&':'?')+'utm_source=github&utm_medium=referral&utm_campaign=edelweis'
 const known={4:'Tutorial Linux',5:'Berita Teknologi',6:'Tips & Trik',7:'Open Source',209:'MikroTik',214:'Catatan Proyek'}
 let images=0
 for(const x of articles){
   const terms=(x._embedded?.['wp:term']||[]).flat().filter(t=>t?.taxonomy==='category')
   const id=x.categories?.find(i=>i!==1)??terms[0]?.id??1
   const name=plain(terms.find(t=>t.id===id)?.name||known[id]||'Lainnya')
   if(!groups.has(id))groups.set(id,{name,items:[]})
   groups.get(id).items.push(x)
   const media=x._embedded?.['wp:featuredmedia']?.[0]
   const sizes=media?.media_details?.sizes
   const src=sizes?.medium?.source_url||sizes?.medium_large?.source_url||media?.source_url||x.jetpack_featured_media_url
   if(src&&/^https:\/\//.test(src)){x.image=esc(src);images++}
 }
 if(!images||groups.size<2)throw Error('Missing WordPress thumbnails or categories')
 const sorted=[...groups].sort((a,b)=>a[1].name.localeCompare(b[1].name,'id'))
 const nav=sorted.map(([id,g])=>'['+g.name+' ('+g.items.length+')](#kat-'+id+')').join(' · ')
 index='# Edelweis\n\n**Catatan teknis berbahasa Indonesia** &nbsp; / &nbsp; Linux, jaringan, otomasi dan perangkat keras\n\n[Beranda](https://edelweis.my.id/) · [Academy](https://edelweis.my.id/academy/) · [Workbench](https://edelweis.my.id/workbench/) · [Semua halaman](#halaman)\n\n## Terbaru\n\n'
 for(const x of articles.slice(0,3)) index+='- '+x.date.slice(0,10)+' · **['+clean(x.title)+']('+x.link+')**\n'
 index+='\n## '+articles.length+' artikel dalam '+groups.size+' kategori\n\n'+nav+'\n\n'
 for(const [id,g] of sorted){
   index+='<a name="kat-'+id+'"></a>\n\n### '+g.name+'\n\n<table>\n'
   for(const x of g.items){
     const title=esc(plain(x.title)),path='posts/'+x.id+'.md'
     const image=x.image?'<img width="168" alt="Sampul '+title+'" src="'+x.image+'">':'Lihat artikel'
     index+='<tr><td><a href="'+esc(x.link)+'">'+image+'</a></td><td><strong>'+title+'</strong><br><sub>'+x.date.slice(0,10)+'</sub><br><a href="'+path+'">Ringkasan</a> &nbsp; · &nbsp; <a href="'+esc(tracked(x))+'">Baca selengkapnya →</a></td></tr>\n'
   }
   index+='</table>\n\n[↑ Kembali ke atas](#edelweis)\n\n'
 }
 index+='## Halaman\n\n<details>\n<summary>Jelajahi '+pages.length+' halaman Edelweis</summary>\n\n'
 for(const x of pages)index+='- ['+clean(x.title)+']('+tracked(x)+') · [Ringkasan](pages/'+x.id+'.md)\n'
 index+='\n</details>\n\n---\n\nSumber · [Edelweis](https://edelweis.my.id/) · [Riwayat sinkronisasi](https://github.com/aaariel18/edelweis/actions)\n'
 console.log({images,articles:articles.length,pages:pages.length})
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
 res=await fetch((attempt===0?'https://public-api.wordpress.com/wp/v2/sites/edelweis.my.id/':'https://edelweis.my.id/wp-json/wp/v2/')+k+'?status=publish&per_page=50&orderby=id&order=asc&_fields=id,title,date,link,excerpt,status,categories,featured_media,jetpack_featured_media_url,_links,_embedded&_embed=wp:featuredmedia,wp:term&page='+p,{headers:{Accept:'application/json','Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000),redirect:'error'})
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
