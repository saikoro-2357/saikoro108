'use strict'
const $=s=>document.querySelector(s)
const num=i=>String.fromCharCode(65+Math.floor(i/9))+(i%9+1)
const questions=Array.from({length:108},(_,i)=>({
  release:Date.parse('2026-12-31T11:00:00+09:00')+(Math.floor(i/9)*60+i%9*5)*60000,
  draft:'',ok:false
}))
let home=true,index=0,busy=false,nextRelease=0,manifest=''
function save(){
  try{
    localStorage.setItem(progressKey,JSON.stringify(questions.map(({draft,ok,version})=>({draft,ok,version}))))
  }catch{$('#result').textContent='このブラウザでは進捗を保存できません。'}
}
function render(){
  const now=Date.now(),q=questions[index],available=issued(index)
  nextRelease=questions.find(x=>x.release>now)?.release||0
  $('#home').hidden=!home
  $('article').hidden=home
  if(home){
    const scroll=$('#edges').scrollTop
    updateHome()
    $('#edges').scrollTop=scroll
    return
  }
  $('#number').textContent=num(index)
  $('#prev').disabled=index===0
  $('#next').disabled=index===107
  $('#empty').hidden=available
  $('#notice').textContent=q.release>now?formatRelease(q.release).slice(-5)+' に出題予定':'問題を準備中です。'
  $('#photo').hidden=!available
  if(available)$('#photo').src=q.image
  else $('#photo').removeAttribute('src')
  $('#caption').hidden=false
  $('#caption').textContent=available?q.note:''
  $('#answer').disabled=$('form button').disabled=!available
  $('#answer').value=q.draft
  $('#result').textContent=q.ok?'正解です！':''
}
function formatRelease(ms){return new Date(ms+32400000).toISOString().slice(0,16).replaceAll('-','/').replace('T',' ')}
$('#prev').onclick=()=>{if(index>0)openQuestion(index-1)}
$('#next').onclick=()=>{if(index<107)openQuestion(index+1)}
$('#answer').oninput=e=>{
  questions[index].draft=e.target.value
  $('#result').textContent=''
  save()
}
$('form').onsubmit=async e=>{
  e.preventDefault()
  const q=questions[index],answer=q.draft.normalize('NFKC').trim()
  if(!issued(index)||!answer)return
  if(!q.verifier){$('#result').textContent='解答を保存しました。';return}
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(answer),'PBKDF2',false,['deriveBits'])
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(q.salt),iterations:150000,hash:'SHA-256'},key,256)
  const ok=btoa(String.fromCharCode(...new Uint8Array(bits)))===q.verifier
  if(questions[index]!==q||home)return
  q.ok ||= ok
  $('#result').textContent=ok?'正解です！':'もう一度考えてみましょう。'
  save()
  updatePost(questions.filter((_,i)=>solved(i)).length)
}
let fetching=false
async function sync(){
  if(fetching)return
  fetching=true
  try{
    const response=await fetch('questions.json?t='+Math.floor(Date.now()/15000),{cache:'no-store'})
    if(!response.ok)return
    const text=await response.text()
    if(manifest===text)return
    const data=JSON.parse(text)
    let saved=[]
    try{saved=JSON.parse(localStorage.getItem(progressKey))||[]}catch{}
    questions.forEach((q,i)=>{
      const entry=data[i]
      if(!entry){delete q.image;return}
      themes[Math.floor(i/9)]=entry.theme
      if(entry.version===q.version)return
      const old=saved[i]?.version===entry.version?saved[i]:{}
      questions[i]={...q,...entry,draft:old.draft||'',ok:!!old.ok}
    })
    manifest=text
    render()
  }catch(err){console.warn('出題データを再取得します',err)}
  finally{fetching=false}
}
render()
sync()
setInterval(()=>{if(!document.hidden)sync()},15000)
setInterval(()=>{if(nextRelease&&Date.now()>=nextRelease){render();sync()}},1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
