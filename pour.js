export function startPour() {
 const bar=document.querySelector('#rightSendForm'), stop=document.querySelector('#mes_stop');
 if (!bar || !stop) throw Error('找不到发送区。');
 const cup=document.createElement('span');
 cup.className='night-cup';cup.setAttribute('aria-hidden','true');
 cup.innerHTML='<span><b></b></span>';
  const label=document.createElement('div');
 label.className='night-degree';cup.append(label);
 const degrees=[1,5,5,5,9,9,1,1,1];
 const glyphs={
 1:'M1 8L14 2L19 3L16 7L16 15L14 17L16 19L16 24L19 28L5 27L9 24L9 10Z',
 5:'M3 2L19 3L20 10L16 7L8 6L7 11Q21 10 19 19Q17 28 4 29L1 25L6 26Q14 22 12 17Q10 14 3 16Z',
 9:'M3 28Q12 23 12 17Q1 20 1 11Q1 2 11 2Q21 2 19 14Q17 26 3 28ZM12 14Q15 4 10 5Q5 6 8 13Z'
 };
 let timer;
 function full(){
   if(!cup.isConnected || last<0 || stop.classList.contains('night-full'))return;
   const degree=degrees[last];   label.textContent=String(degree);
   if(glyphs[degree])label.innerHTML='<svg viewBox="0 0 22 31"><path fill="#fff7df" stroke="#230e17" stroke-width="1.65" fill-rule="evenodd" stroke-linejoin="round" d="'+glyphs[degree]+'"/></svg>';
   if(String(degree).length>4)label.style.fontSize='15px';else label.style.fontSize='';
   stop.classList.add('night-full');
 }
 function reset(){
   clearTimeout(timer);if(stop.classList.contains('night-full'))stop.classList.remove('night-full');cup.remove();label.replaceChildren();
 }
 cup.addEventListener('animationend',e=>{if(e.animationName==='nightFill')full()});
 let last=-1, pouring=false;
 function next(){
   const bottles=Array.from(document.querySelectorAll('#top-settings-holder>.drawer>.drawer-toggle>.drawer-icon'),el=>getComputedStyle(el).getPropertyValue('--bottle').trim()).filter(x=>x.startsWith('url('));
   if(bottles.length!==9)return;
   const choices=bottles.map((_,i)=>i).filter(i=>i!==last);
   last=choices[Math.floor(Math.random()*choices.length)];
   bar.style.setProperty('--nt-active-pour',bottles[last]);
 }
 function sync(){
   if(!getComputedStyle(bar).getPropertyValue('--nt-bar').trim()){
     reset();bar.style.removeProperty('--nt-active-pour');last=-1;pouring=false;return;
   }
   const active=getComputedStyle(stop).display!=='none';
   if(last<0 || (pouring&&!active))next();
   if(active && !cup.isConnected){stop.append(cup);timer=setTimeout(full,12050)}else if(!active)reset();pouring=active;
 }
 const observer=new MutationObserver(sync);
 observer.observe(stop,{attributes:true,attributeFilter:['style']});
 sync();
 return ()=>{observer.disconnect();reset();bar.style.removeProperty('--nt-active-pour');};
}
