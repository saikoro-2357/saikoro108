'use strict'
const progressKey='108-answers:'+location.pathname
let themes=Array(12).fill("")
function issued(i){return !!questions[i].image && Date.now()>=questions[i].release}
function solved(i){return issued(i)&&questions[i].ok}
function openQuestion(i){
  highlight(-1)
  index=i
  home=false
  render()
  window.scrollTo(0,0)
}
const cube=document.querySelector('#cube')
const vertices=[[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1],
                [-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]
const edges=[[0,1],[1,2],[2,3],[3,0],[0,4],[1,5],[2,6],[3,7],[4,5],[5,6],[6,7],[7,4]]
let yaw=-.64,pitch=.48,drag=null,hot=-1
const slots=[]
function project([x,y,z]){
  const depth=z*Math.cos(yaw)-x*Math.sin(yaw)
  const u=x*Math.cos(yaw)+z*Math.sin(yaw)
  const v=y*Math.cos(pitch)+depth*Math.sin(pitch)
  const w=depth*Math.cos(pitch)-y*Math.sin(pitch)
  return [310+155*u,290+155*v,w]
}
// Reuse the SVG elements so rotation doesn't recreate the hit targets.
const svgNode=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
const segments=Array.from({length:108},(_,i)=>{
  const g=svgNode('g')
  g.dataset.q=i
  g.setAttribute('stroke-linecap','butt')
  const line=svgNode('rect'),hit=svgNode('line')
  hit.setAttribute('stroke','transparent')
  hit.setAttribute('class','hit')
  g.append(line,hit)
  cube.append(g)
  return {g,line,hit,depth:0}
})
const corners=vertices.map(()=>{
  const point=svgNode('circle')
  point.setAttribute('r',4.5)
  point.setAttribute('fill','white')
  point.setAttribute('stroke','#888888')
  point.setAttribute('stroke-width',1.5)
  point.setAttribute('pointer-events','none')
  cube.append(point)
  return point
})
function drawCube(){
  const p=vertices.map(project)
  edges.forEach(([a,b],e)=>{
    const [x,y,z]=p[a],dx=p[b][0]-x,dy=p[b][1]-y,dz=p[b][2]-z
    const length=Math.hypot(dx,dy)
    const angle=Math.atan2(dy,dx)*180/Math.PI
    const half=Math.max(0,length/18-.5)
    for(let k=0;k<9;k++){
      const i=e*9+k,t=(k+.5)/9,part=segments[i]
      const {g,line,hit}=part
      part.depth=z+dz*t
      g.setAttribute('transform','translate('+(x+dx*t)+' '+(y+dy*t)+') rotate('+angle+')')
      hit.setAttribute('x1',-half)
      hit.setAttribute('x2',half)
      const outline=part.state==='issued'
      const width=(part.state==='empty'?6:8)+(hot===i?2:0)
      const inset=outline ? 0.9 : 0
      const size=Math.max(0,half-inset)
      line.setAttribute('x',-size)
      line.setAttribute('width',size*2)
      line.setAttribute('y',-width/2+inset)
      line.setAttribute('height',width-2*inset)
      const fill=outline?'white':part.state==='solved'?'var(--blue)':'#919191'
      line.setAttribute('fill',hot===i?'var(--hover-sky)':fill)
      line.setAttribute('stroke',outline?'#3333FF':'none')
      line.setAttribute('stroke-width',2*inset)
    }
  })
  // Keep nearer segments selectable at crossings.
  const sorted=segments.slice().sort((a,b)=>a.depth-b.depth)
  let cursor=cube.firstElementChild
  for(const {g} of sorted){
    if(g!==cursor)cube.insertBefore(g,cursor)
    else cursor=cursor.nextElementSibling
  }
  corners.forEach((point,i)=>{
    point.setAttribute('cx',p[i][0])
    point.setAttribute('cy',p[i][1])
  })
}
const tip=document.querySelector('#tip')
function showTip(i,x,y){
  tip.hidden=i<0
  if(i<0)return
  tip.textContent=num(i)
  tip.style.left=Math.max(32,Math.min(innerWidth-32,x))+'px'
  tip.style.top=(y<45?y+22:y-40)+'px'
}
function highlight(i,fromCube=true){
  if(!fromCube||i<0)tip.hidden=true
  if(hot===i)return
  slots[hot]?.classList.remove('hot')
  hot=i
  slots[i]?.classList.add('hot')
  drawCube()
}
function updateUpcoming(total){
  const time=$('#nextTime')
  if(nextRelease){
    time.dateTime=new Date(nextRelease).toISOString()
    time.textContent=formatRelease(nextRelease).slice(-5)
    time.title=formatRelease(nextRelease)+'（日本時間）'
  }else{
    time.removeAttribute('datetime')
    time.textContent='終了'
    time.removeAttribute('title')
  }
  updatePost(total)
}
function updatePost(total){
  const intent=new URL('https://twitter.com/intent/tweet')
  intent.searchParams.set('text','saikoro108 で '+total+'/108 問正解！\n#saikoro108')
  $('#post').href=intent.href
}
function updateHome(){
  tip.hidden=true
  hot=-1
  const total=questions.filter((_,i)=>solved(i)).length
  updateUpcoming(total)
  $('#total').textContent=$('progress').value=total
  $('#edges').replaceChildren()
  edges.forEach((_,e)=>{
    const row=document.createElement('div')
    row.className='edge'
    row.innerHTML='<label></label><input placeholder="テーマ名" autocomplete="off"><div></div><span></span>'
    const label=row.querySelector('label'),field=row.querySelector('input')
    const letter=String.fromCharCode(65+e)
    label.textContent=letter
    field.id=label.htmlFor='theme-'+letter
    field.setAttribute('aria-label',letter+' のテーマ名')
    field.value=themes[e]
    field.readOnly=true
    field.placeholder=""
    field.tabIndex=-1
    let count=0
    for(let k=0;k<9;k++){
      const i=e*9+k,done=solved(i),b=document.createElement('button')
      if(done)count++
      segments[i].state=done?'solved':issued(i)?'issued':'empty'
      b.classList.toggle('filled',done)
      b.classList.toggle('issued',segments[i].state==='issued')
      b.textContent=k+1
      b.setAttribute('aria-label',num(i)+'　'+(done?'正解済み':issued(i)?'未正解':'未出題'))
      b.onpointerenter=e=>{if(e.pointerType==='mouse')highlight(i,false)}
      b.onpointerleave=()=>highlight(-1)
      b.onclick=()=>openQuestion(i)
      row.querySelector('div').append(b)
      slots[i]=b
    }
    row.querySelector('span').textContent=count+'/9'
    $('#edges').append(row)
  })
  drawCube()
}
function targetIndex(e){
  return Number(e.target.closest('[data-q]')?.dataset.q??-1)
}
cube.onpointerdown=e=>{
  if(drag||e.button!==0)return
  e.preventDefault()
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,i:targetIndex(e),moved:false}
  cube.setPointerCapture(e.pointerId)
}
cube.onpointerover=e=>{
  if(drag||e.pointerType!=='mouse')return
  const i=targetIndex(e)
  highlight(i)
  showTip(i,e.clientX,e.clientY)
}
cube.onpointermove=e=>{
  if(!drag){
    const i=targetIndex(e)
    highlight(i)
    showTip(i,e.clientX,e.clientY)
    return
  }
  if(e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<5)return
  drag.moved=true
  highlight(-1)
  yaw=drag.yaw+dx*.009
  pitch=drag.pitch+dy*.009
  drawCube()
}
cube.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  const {moved,i}=drag
  drag=null
  if(!moved&&i>=0)openQuestion(i)
  else if(e.pointerType==='mouse'){
    const target=document.elementFromPoint(e.clientX,e.clientY)
    const hovered=Number(target?.closest('#cube [data-q]')?.dataset.q??-1)
    highlight(hovered)
    showTip(hovered,e.clientX,e.clientY)
  }
}
cube.onlostpointercapture=cube.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
cube.onpointerleave=()=>highlight(-1)
cube.onkeydown=e=>{
  const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(!delta)return
  e.preventDefault()
  yaw+=delta[0]*.15
  pitch+=delta[1]*.15
  drawCube()
}
document.querySelector('#back').onclick=document.querySelector('.brand').onclick=()=>{
  home=true
  render()
  window.scrollTo(0,0)
}


window.addEventListener('scroll',()=>highlight(-1),true)

let previous=0
function rotateCube(now){
  requestAnimationFrame(rotateCube)
  const elapsed=Math.min(now-previous,80)
  if(elapsed<1000/45)return
  previous=now
  if(!home||busy||drag)return
  yaw+=elapsed*2*Math.PI/60000
  drawCube()
}
requestAnimationFrame(rotateCube)

// Anchor the dotted grid to the panel, including when it stacks below the cube.
const gridArea=document.querySelector('main')
const panel=document.querySelector('#panel')
function alignGrid(){
  if(!panel.getClientRects().length)return
  const area=gridArea.getBoundingClientRect()
  const box=panel.getBoundingClientRect()
  gridArea.style.setProperty('--grid-x',(box.left-area.left)+'px')
  gridArea.style.setProperty('--grid-y',(box.top-area.top)+'px')
}
const gridObserver=new ResizeObserver(alignGrid)
for(const element of [gridArea,panel,cube])gridObserver.observe(element)

const helpDialog=document.querySelector('#helpDialog')
document.querySelector('#helpButton').onclick=()=>helpDialog.showModal()
document.querySelector('#closeHelp').onclick=()=>helpDialog.close()
helpDialog.onclick=e=>{
  if(e.target!==helpDialog)return
  const rect=helpDialog.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)helpDialog.close()
}
