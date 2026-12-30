// Desktop controls delegate to the original SillyTavern drawers and chat actions.
const $ = s => document.querySelector(s);
const context = () => globalThis.SillyTavern?.getContext?.();
const icons = [
    ['advanced-formatting-button','格式'], ['ai-config-button','预设'], ['sys-settings-button','连接'],
    ['rightNavHolder','角色'], ['persona-management-button','身份'], ['WI-SP-button','世界书'],
    ['backgrounds-button','背景'], ['extensions-settings-button','扩展'], ['user-settings-button','设置']
];
const paths = {
    9:'M3 28Q12 23 12 17Q1 20 1 11Q1 2 11 2Q21 2 19 14Q17 26 3 28ZM12 14Q15 4 10 5Q5 6 8 13Z',
    1: 'M1 8L14 2L19 3L16 7L16 15L14 17L16 19L16 24L19 28L5 27L9 24L9 10Z',
    5: 'M3 2L19 3L20 10L16 7L8 6L7 11Q21 10 19 19Q17 28 4 29L1 25L6 26Q14 22 12 17Q10 14 3 16Z'
};
let stage, cleanups = [], pending = 0;
// Match the live bottle artwork, not the visual order of the PC drawers.
// zh-Hans TROPHY_{id}_TEXT, except for the two standard drinks which use
// BAR_TALK_PHASE000_060_010 and _000. The 9 for Astaquila is the theme's value.
const drinks = {
    'ai-config-button': ['阿斯莫德杏仁酒',1,'爱会宽恕一切罪孽哦。'], // 17
    'sys-settings-button': ['撒旦伏特加',5,'亲爱的，把你的烦躁全部发泄在我身上就好哦。'], // 20
    'advanced-formatting-button': ['玛门君度',5,'开始想做点更刺激的事了吧？'], // 16
    'WI-SP-button': ['地狱龙舌兰',5,'越是罪恶就越甜美。\n毕竟原料可是特别的“灵酒”呢。'],
    'user-settings-button': ['阿斯塔龙舌兰',9,'你可要好好负起把我灌醉的责任哦。'], // 23
    'backgrounds-button': ['地狱生命之水',9,'嘻嘻……因为我想快点让你升天嘛……'], // 22
    'extensions-settings-button': ['路西法苦艾酒',1,'天堂也好，地狱也罢，全凭亲爱的心意哦。'], // 15
    'persona-management-button': ['贝尔芬格蜂蜜酒',1,'全～部交给我就好～'], // 21
    'rightNavHolder': ['地狱味美思',1,'地狱之酒还合你的口味吗？'],
};
export const bottleNames = Object.values(drinks).map(([name]) => name);
const tipsyLimit = 99;
const sessionScores = new Map();
function scoreKey(ctx) {
    const id = ctx?.getCurrentChatId?.() ?? ctx?.chatId;
    if (!id) return null;
    const owner = ctx.groupId ? ['group',ctx.groupId] :
        ['character',ctx.characters?.[ctx.characterId]?.avatar ?? ctx.name2];
    return 'night-table:proof:' + JSON.stringify([...owner,id]);
}
function totalProof(ctx, key) {
    if (!key) return 0;
    if (sessionScores.has(key)) return sessionScores.get(key);
    try {
        const score = Number(ctx.accountStorage?.getItem(key));
        return Number.isSafeInteger(score) && score > 0 ? score : 0;
    } catch { return 0; }
}
function mountDrinkNote(buttons) {
    const bar = $('#rightSendForm'), pour = $('#mes_stop');
    if (!bar || !pour) return;
    const note = document.createElement('aside');
    note.id = 'nt-drink-note';
    note.hidden = true;
    note.innerHTML = '<div><strong></strong><small></small></div><p></p>';
    stage.append(note);
    const {eventSource: bus, eventTypes: types} = context() || {};
    let pouring = false, serving, expiry;
    function cancel() {
        clearTimeout(expiry);
        serving = null;
    }
    function settle() {
        if (pouring || !serving?.received) return;
        const ctx = context(), {key, degree} = serving;
        cancel();
        if (!key || key !== scoreKey(ctx)) return;
        const score = totalProof(ctx,key) + degree;
        sessionScores.set(key, score);
        try { ctx.accountStorage?.setItem(key, String(score)); }
        catch { /* Temporary sessions keep their own in-memory total. */ }
        schedule();
    }
    function received(index, type) {
        if (!serving || type === 'quiet' || type === 'impersonate') return;
        const message = context()?.chat?.[index];
        const text = message?.mes?.trim();
        if (!text || text === '...' || message.is_user || message.is_system) return;
        serving.received = true;
        settle();
    }
    for (const [name, fn] of [['MESSAGE_RECEIVED',received],['GENERATION_STOPPED',cancel],['CHAT_CHANGED',cancel]]) {
        const event = types?.[name];
        if (!bus || !event) continue;
        bus.on(event, fn);
        cleanups.push(()=>bus.removeListener(event, fn));
    }
    function sync() {
        if (!pour.querySelector('.night-cup') || getComputedStyle(pour).display==='none') {
            note.hidden = true;
            // Streaming can hide the stop button just before MESSAGE_RECEIVED.
            // Ordinary replies fire these two signals in the opposite order.
            if (pouring) {
                pouring = false;
                settle();
                if (serving) expiry = setTimeout(cancel, 1500);
            }
            return;
        }
        const art = bar.style.getPropertyValue('--nt-active-pour').trim();
        const index = art ? buttons.findIndex(el => getComputedStyle(el).getPropertyValue('--bottle').trim()===art) : -1;
        const drink = index < 0 ? null : drinks[icons[index][0]];
        if (!drink) {note.hidden=true;return;}
        const [title,degree,description] = drink;
        if (!pouring) {
            cancel();
            pouring = true;
            serving = { key: scoreKey(context()), degree, received: false };
        }
        note.querySelector('strong').textContent = title;
        note.querySelector('small').textContent = degree+'°';
        note.querySelector('p').textContent = description;
        note.hidden = false;
    }
    const observer = new MutationObserver(sync);
    observer.observe(pour,{childList:true,attributes:true,attributeFilter:['style']});
    observer.observe(bar,{attributes:true,attributeFilter:['style']});
    cleanups.push(()=>{observer.disconnect();cancel();});
    sync();
}
// The effect only runs after a confirmed deletion. Copy visible text, never HTML.
function deletionArt() {
    const chat = $('#chat'), bar = $('#dialogue_del_mes');
    const {eventSource:bus,eventTypes:events} = context() || {};
    if (!bar || !bus || !events?.MESSAGE_DELETED) return;
    const ctrl = new AbortController(), signal=ctrl.signal;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let token,hold,fx,delay,deadline;
    const arm=()=>document.body.classList.toggle('nt-arming',
        getComputedStyle(bar).display!=='none' || !!hold || !!token || stage?.classList.contains('nt-aiming'));
    function reset(){
        clearTimeout(deadline);
        token=null;hold=false;arm();
    }
    const barWatch=new MutationObserver(arm);
    barWatch.observe(bar,{attributes:true,attributeFilter:['style','class']});
    const hover=e=>{
        if (!e.target.closest?.('.mes_edit_delete'))return;
        hold=e.type==='pointerover'||e.type==='focusin';arm();
    };
    for(const name of ['pointerover','pointerout','focusin','focusout']) chat.addEventListener(name,hover,{signal});
    function select(list){
        reset();
        if (!list.length) return;
        const ctx=context(),record=ctx.chat[Number(list[0].getAttribute('mesid'))];
        if (!record) return;
        const bounds=chat.getBoundingClientRect(), rows=[];
        for(const item of list) {
            const pos=item.getBoundingClientRect();
            if (pos.bottom<=bounds.top) continue;
            if (pos.top>=bounds.bottom) break;
            const title=item.querySelector('.name_text')?.textContent?.trim()||'';
            const edit=item.querySelector('.edit_textarea');
            const body=edit || item.querySelector('.mes_text');
            const lines=(edit?.value??body?.innerText??'').slice(0,750);
            const font=body?getComputedStyle(body).fontSize:'16px';
            rows.push({title,lines,font,y:Math.max(bounds.top,pos.top),end:Math.min(bounds.bottom,pos.bottom)});
            if(rows.length>=12)break;
        }
        if(!rows.length)return;
        token={item:list[0],record,chatId:ctx.chatId,bounds,rows};
        deadline=setTimeout(reset,90000);arm();
    }
    document.addEventListener('click',e=>{
        const el=e.target;
        if(el.closest('#chat .mes_edit_delete'))select([el.closest('.mes')]);
        else if(el.closest('#dialogue_del_mes_ok'))select([...chat.querySelectorAll(':scope>.mes.selected')]);
        else if(el.closest('#dialogue_del_mes_cancel,.popup-button-cancel,.popup-button-close'))reset();
    },{capture:true,signal});
    document.addEventListener('close',()=>{
        const t=token;
        if(t)setTimeout(()=>{if(!signal.aborted && t===token && t.item.isConnected)reset()},100);
    },{capture:true,signal});
    function clearFx(){
        clearTimeout(delay);
        fx?.getAnimations({subtree:true}).forEach(a=>a.cancel());
        fx?.remove();fx=null;document.body.classList.remove('nt-smash');
    }
    function strike({bounds,rows}){
        clearFx();
        if(motion.matches || document.hidden || !Element.prototype.animate) return;
        const top=rows[0].y, height=rows.at(-1).end-top, width=bounds.width, left=bounds.left;
        if(height<20||width<45)return;
        const px=.69,py=.54;
        const x=left+width*px, y=top+height*py;
        fx=document.createElement('div');
        fx.id='nt-fx';fx.ariaHidden='true';
        document.body.append(fx);document.body.classList.add('nt-smash');
        delay=setTimeout(clearFx,760);
        const tile=document.createElement('div');
        tile.className='nt-break';
        tile.style.cssText='left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px';
        for(const row of rows) {
            const face=document.createElement('div');
            face.style.cssText='left:3%;width:94%;top:'+(row.y-top+8)+'px;height:'+(row.end-row.y)+'px;font-size:'+row.font+';line-height:1.72';
            const name=document.createElement('b');
            name.textContent=row.title;
            face.append(name,document.createTextNode(row.lines));
            tile.append(face);
        }
        // A single fan of glass even for a large range. Detached visual
        // shards have no event handlers, identifiers or editable content.
        const rim=[[0,0],[.29,0],[.58,0],[.72,0],[.94,0],[1,0],[1,.52],[1,1],[.77,1],[.62,1],[.24,1],[0,1],[0,.37],[0,0]];
        const time=230;
        const point=([a,b])=>a*100+'% '+b*100+'%';
        for(let i=0;i<rim.length-1;i++){
            const a=rim[i],b=rim[i+1];
            const shard=tile.cloneNode(true);
            shard.style.clipPath='polygon('+[[px,py],a,b].map(point).join(',')+')';
            const dx=((a[0]+b[0])/2-px)*Math.min(375,width*.52);
            const dy=((a[1]+b[1])/2-py)*Math.min(225,height*.85);
            const spin=(i%2?1:-1)*(7+i%4*7);
            shard.style.transformOrigin=point(a);
            fx.append(shard);
            shard.animate([
                {transform:'none',opacity:1},
                {transform:'translate('+dx*.16+'px,'+(dy*.21-6)+'px) rotate('+spin*.11+'deg)',opacity:.98,offset:.19},
                {transform:'translate('+dx*.56+'px,'+(dy*.65+6)+'px) rotate('+spin*.48+'deg)',opacity:.64,offset:.55},
                {transform:'translate('+dx+'px,'+(dy+124)+'px) rotate('+spin+'deg)',opacity:0}
            ],{duration:320+(i%3)*38,delay:time,fill:'both'});
        }
        // Original red vertical accent, then a lateral splash from contact.
        const splash=(w,h,shape,frames,at,duration)=>{
            const el=document.createElement('div');
            el.style.cssText='position:absolute;left:'+(x-w/2)+'px;top:'+(y-h)+'px;width:'+w+'px;height:'+h+'px;background:linear-gradient(#7d062b,#ff0047 78%,#ffcade);clip-path:polygon('+shape+');transform-origin:50% 100%';
            fx.append(el);el.animate(frames,{delay:at,duration,fill:'both'});
        };
        splash(40,Math.min(220,innerHeight*.25),'48% 0,58% 64%,69% 55%,61% 100%,46% 100%,38% 68%,46% 76%',
            [{transform:'scaleY(.1)',opacity:0},{transform:'scaleY(1)',opacity:1},{transform:'scaleY(.4)',opacity:0}],time-75,135);
        splash(Math.min(width*.66,465),Math.min(125,height*.65),'0 39%,31% 77%,26% 54%,41% 73%,37% 37%,47% 69%,50% 0,54% 68%,63% 33%,59% 75%,78% 48%,70% 76%,100% 35%,75% 87%,57% 100%,39% 99%,16% 78%',
            [{transform:'scale(.06,1)',opacity:0},{transform:'scale(.42,1)',opacity:1,offset:.19},{transform:'scale(1,.45)',opacity:.89,offset:.62},{transform:'scale(1.28,.1)',opacity:0}],time-12,225);
        const club=document.createElement('div');
        club.className='nt-mallet';
        const size=Math.min(innerWidth*.32,innerHeight*.52);
        club.style.width=size+'px';club.style.height=size*440/480+'px';
        fx.append(club);
        const pose=(cx,cy,rotation)=>'translate('+(cx-size*.05)+'px,'+(cy-size*.312)+'px) rotate('+rotation+'deg)';
        club.animate([
            {transform:pose(innerWidth-size*.44,innerHeight-size*.73,34),opacity:1,easing:'cubic-bezier(.18,.65,.31,1)'},
            {transform:pose(x+size*.21,y-size*.5,28),opacity:1,offset:.22,easing:'cubic-bezier(.56,.06,.89,.44)'},
            {transform:pose(x,y,0),opacity:1,offset:time/630},
            {transform:pose(x+1,y+3,-2),opacity:1,offset:.415},
            {transform:pose(x+size*.17,y-size*.16,9),opacity:1,offset:.61,easing:'ease-in'},
            {transform:pose(innerWidth,innerHeight,24),opacity:0}
        ],{duration:630,fill:'both'});
    }
    const done=()=>{
        if(!token)return;
        const shot=token,ctx=context();
        reset();
        if(!shot.item.isConnected && ctx.chatId===shot.chatId && !ctx.chat.includes(shot.record)) strike(shot);
    };
    const release=()=>{reset();clearFx()};
    const closed=popup=>{if(token && !popup?.value && token.item.isConnected)reset()};
    const bindings=[[events.MESSAGE_DELETED,done],[events.CHAT_CHANGED,release],[events.MESSAGE_SWIPED,reset],
        [events.MESSAGE_SWIPE_DELETED,reset],[events.POPUP_CLOSED,closed]];
    for(const [ev,fn] of bindings)if(ev)bus.on(ev,fn);
    window.addEventListener('resize',release,{signal});
    cleanups.push(()=>{
        ctrl.abort();barWatch.disconnect();release();
        for(const [ev,fn] of bindings)if(ev)bus.removeListener(ev,fn);
        document.body.classList.remove('nt-arming');
    });
    return {select,reset,arm};
}
function mountShelf(buttons) {
    const shelf = $('#nt-shelf'), row = shelf.querySelector('nav'), coin = $('#nt-coin');
    // One fixed row per refresh. Only the bottle art of the role card is reused.
    const slots=icons.map(([id,label],i)=>({
        id, label, drink:drinks[id], art:getComputedStyle(buttons[i]).getPropertyValue('--bottle'),
        open:()=>buttons[i].click()
    }));
    const menu=document.createElement('section');
    menu.id='nt-list';
    menu.setAttribute('popover','auto');
    menu.setAttribute('aria-label','酒单');
    menu.innerHTML='<h2>酒单</h2><button type="button" aria-label="收起酒单" popovertarget="nt-list" popovertargetaction="hide">×</button><ul></ul>';
    stage.append(menu);
    const listSlot={id:menu.id,label:'酒单',art:slots[3].art,drink:slots[3].drink};
    const pages=[
        [slots[0], slots[1], slots[2]],
        [slots[4], slots[5], slots[6]],
        [slots[7], slots[8], listSlot]
    ];
    for(const {drink:[name,degree,note],art} of pages.flat()){
        const entry=document.createElement('li');
        entry.style.setProperty('--nt-art',art);
        entry.innerHTML='<strong></strong><b></b><p></p>';
        entry.querySelector('strong').textContent=name;
        entry.querySelector('b').textContent=degree+'°';
        entry.querySelector('p').textContent=note;
        menu.querySelector('ul').append(entry);
    }
    let page=0;
    function render() {
        const next=pages[(page+1)%pages.length];
        coin.title='下一组 · '+next.map(slot=>slot.label).join(' · ');
        coin.setAttribute('aria-label','轮换酒架，持有 999 枚硬币。'+coin.title);
        row.setAttribute('aria-label','酒架，第 '+(page+1)+' 组，共 '+pages.length+' 组');
        row.replaceChildren(...pages[page].map(({id,label,drink:[name,degree],art,open})=>{
            const button=document.createElement('button');
            button.type='button';
            button.dataset.drawer=id;
            button.title=label+' · '+name;
            button.setAttribute('aria-label',label);
            button.style.setProperty('--nt-art',art);
            button.innerHTML='<svg viewBox="0 0 22 31" aria-hidden="true"><path fill="#fffbea" stroke="#26171b" stroke-width="1.45" fill-rule="evenodd" stroke-linejoin="round" d="'+paths[degree]+'"/></svg><span class="nt-label">'+label+'</span>';
            if(id===menu.id)button.setAttribute('popovertarget',menu.id);
            else button.onclick=open;
            return button;
        }));
    }
    coin.onclick=()=>{
        page=(page+1)%pages.length;
        render();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            shelf.getAnimations().forEach(a=>a.cancel());
            shelf.animate([{translate:'0 calc(-100% - 4em)'},{translate:'0 0'}],{duration:410,easing:'cubic-bezier(.21,.68,.33,1.05)'});
            coin.querySelector('svg').animate([{rotate:'0deg'},{rotate:'360deg'}],{duration:400});
        }
    };
    render();
}
// The recording has three exposure poses. The lighter stays by the player's
// side, independent of the selected glass, even when the viewport changes.
function makeLighter() {
    const hand=document.createElement('div');
    hand.id='nt-lighter';
    hand.setAttribute('aria-hidden','true');
    const frames=document.createElement('i');
    hand.append(frames);
    return hand;
}
async function latestChat(rows,signal) {
    // SillyTavern orders each section by last message, but places pins first.
    const pinned=row=>row.querySelector('.recentChatPinned,.pinChat.active');
    const first=rows[0], unpinned=rows.find(row=>!pinned(row));
    if(!first || !unpinned || first===unpinned)return first;
    const ctx=context();
    const key=row=>row.dataset.group?{group:row.dataset.group}:{avatar:row.dataset.avatar};
    const pins=rows.filter(pinned).map(row=>({...key(row),file_name:row.dataset.file+'.jsonl'}));
    const response=await fetch('/api/chats/recent',{
        method:'POST',headers:ctx.getRequestHeaders(),cache:'no-cache',signal,
        body:JSON.stringify({max:rows.length-pins.length,pinned:pins})
    });
    if(!response.ok)return null;
    const chats=await response.json();
    function time(row) {
        const {avatar,group,file}=row.dataset;
        const match=chats.find(c=>(group?String(c.group)===group:c.avatar===avatar)
            && (c.file_id===file || c.file_name===file+'.jsonl'));
        return match ? ctx.timestampToMoment(match.last_mes).valueOf() : NaN;
    }
    const a=time(first), b=time(unpinned);
    if(!Number.isFinite(a)||!Number.isFinite(b))return null;
    return b>a?unpinned:first;
}
function mountCards(buttons, choices, art) {
    const check=$('#nt-check'), hammer=$('#nt-break'), notice=$('#nt-notice');
    const ctrl=new AbortController(), {signal}=ctrl, chat=$('#chat');
    let timer, aiming=false, inspecting=false, busy=false, lighter=null, lighting=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function putAway() {
        if(lighter) {
            lighter.getAnimations({subtree:true}).forEach(a=>a.cancel());
            lighter.remove();
            lighter=null;
        }
        stage.classList.remove('nt-holding');
        lighting=false;
    }
    async function ignite(button,item,remaining) {
        if(!lighter || lighting || !inspecting || !item.isConnected)return;
        lighting=true;
        const hand=lighter;
        const active=()=>hand===lighter && !signal.aborted && hand.isConnected;
        // Gate each cue on the actual animation, including an early click during equip.
        const finishCue=()=>Promise.all(hand.getAnimations({subtree:true})
            .filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished));
        button.classList.add('nt-igniting');
        hint('');
        try {
            if (!reduced.matches) {
                await finishCue();
                if(!active())return;
                hand.classList.add('nt-striking');
                await finishCue();
                if(!active())return;
                button.classList.add('nt-burning');
                hand.classList.add('nt-spent');
                await finishCue();
                if(!active())return;
                hand.classList.remove('nt-striking','nt-spent');
            }
            if(!item.isConnected){clear();hint('最近对话已更新，请重新查验');return;}
            const name=item.querySelector('.characterName').textContent.trim();
            const face=document.createElement('b');
            face.className='nt-face';
            face.setAttribute('aria-hidden','true');
            const avatar=item.querySelector('.avatar img');
            face.textContent=Array.from(name)[0];
            if(avatar?.src){
                const img=document.createElement('img');
                img.alt='';img.draggable=false;img.onerror=()=>img.remove();
                img.src=avatar.src;face.append(img);
            }
            button.prepend(face);
            button.classList.remove('nt-sealed','nt-igniting');
            button.classList.add('nt-burning','nt-lit');
            button.querySelector('span').textContent=name;
            button.title=name+' · '+item.dataset.file;
            button.onclick=()=>{
                if(lighting)return;
                clear();
                if(item.isConnected)item.click();
                else hint('最近对话已更新，请重新查验');
            };
            if(!remaining.some(b=>!b.classList.contains('nt-lit')))putAway();
            hint('点头像进入对话 · 再点查验收起');
        } catch (err) {
            if(active()){
                clear();
                if(err.name!=='AbortError')console.warn('查验动作中断',err);
            }
        } finally {
            if(active())lighting=false;
        }
    }
    const recentRows=()=>[...chat.querySelectorAll('.welcomePanel .recentChat[data-file]')].filter(el=>
        el.dataset.file && (el.dataset.avatar || el.dataset.group));
    choices[0].onclick=async()=>{
        if(choices[0].disabled)return;
        const rows=recentRows().filter(row=>!row.querySelector('.empty_chat_preview'));
        if(!rows.length){hint('暂无可继续的对话，请用左下角的「角色」牌开始聊天');return;}
        choices[0].disabled=true;
        try {
            const target=await latestChat(rows,signal);
            if(signal.aborted || inspecting || !document.body.classList.contains('nt-home') ||
                document.body.classList.contains('nt-wide') || $('#top-settings-holder > .drawer > .drawer-toggle > .openIcon'))return;
            if(!target?.isConnected){hint('请点「最近对话」查看聊天记录');return;}
            hint('');
            target.click();
        } catch {
            if(!signal.aborted && !inspecting)hint('暂时无法读取记录，请点「最近对话」');
        } finally {
            choices[0].disabled=false;
        }
    };
    const originals=[...choices].map(el=>({label:el.querySelector('span').textContent, click:el.onclick}));
    function hint(message,hold=false) {
        clearTimeout(timer);
        notice.textContent=message;
        notice.hidden=!message;
        if(message&&!hold)timer=setTimeout(()=>notice.hidden=true,2450);
    }
    function clear() {
        putAway();
        if (inspecting) choices.forEach((el,i)=>{
            el.querySelector('.nt-face')?.remove();
            el.querySelector('span').textContent=originals[i].label;
            el.onclick=originals[i].click;
            el.classList.remove('nt-sealed','nt-igniting','nt-burning','nt-lit');
            el.removeAttribute('title');
        });
        inspecting=aiming=false;
        stage.classList.remove('nt-aiming');
        document.body.classList.remove('nt-targeting');
        art?.arm();
        check.setAttribute('aria-pressed','false');
        hammer.setAttribute('aria-pressed','false');
        hint('');
    }
    $('#nt-role').onclick=()=>{clear();buttons[3].click();};
    mountShortcuts(clear);
    check.onclick=()=>{
        const was=inspecting;
        clear();
        if(was)return;
        if(!document.body.classList.contains('nt-home')){
            hint('当前对话 · '+$('#nt-round').textContent);
            return;
        }
        if(document.body.classList.contains('nt-wide'))changeSize(false);
        const entries=recentRows().filter(el=>el.querySelector('.characterName')?.textContent.trim());
        const seen=new Set(), first=[], more=[];
        for(const el of entries) {
            const key=el.dataset.group?'g:'+el.dataset.group:'a:'+el.dataset.avatar;
            (seen.has(key)?more:first).push(el);
            seen.add(key);
        }
        const chats=first.concat(more).slice(0,3);
        if(!chats.length){hint('暂无最近对话，先选择角色吧');return;}
        inspecting=true;
        check.setAttribute('aria-pressed','true');
        const targets=Array.from(choices).slice(0,chats.length);
        targets.forEach((button,i)=>{
            button.classList.add('nt-sealed');
            button.querySelector('span').textContent='点燃';
            button.title='点燃第 '+(i+1)+' 杯，查验聊天角色';
            button.onclick=()=>ignite(button,chats[i],targets);
        });
        for(let i=chats.length;i<choices.length;i++){
            choices[i].onclick=()=>{if(!lighting){clear();originals[i].click();}};
        }
        stage.classList.add('nt-holding');
        lighter=makeLighter();
        document.body.append(lighter);
        hint('点选酒杯打火 · Esc 收起打火机',true);
    };
    function unavailable(){
        return document.body.classList.contains('nt-home') || !context()?.chat?.length ||
            !!$('#mes_stop .night-cup') || !!$('#chat .edit_textarea') || getComputedStyle($('#dialogue_del_mes')).display!=='none';
    }
    hammer.onclick=()=>{
        const was=aiming;
        clear();
        if(was||busy)return;
        if(unavailable()||!art||!context()?.deleteMessage){
            hint(document.body.classList.contains('nt-home') || !context()?.chat?.length?'进入有消息的聊天后使用碎杯破局':'请先结束当前操作');
            return;
        }
        aiming=true;
        stage.classList.add('nt-aiming');
        document.body.classList.add('nt-targeting');
        art.arm();
        hammer.setAttribute('aria-pressed','true');
        hint('点击要删除的楼层 · Esc 取消',true);
    };
    chat.addEventListener('click',async event=>{
        if(!aiming)return;
        const item=event.target.closest('.mes[mesid]');
        if(!item||item.parentElement!==chat)return;
        event.preventDefault();event.stopImmediatePropagation();
        const ctx=context(), id=Number(item.getAttribute('mesid'));
        clear();
        if(unavailable()||!Number.isInteger(id)||!ctx?.chat?.[id]||ctx.chat[id].is_system)return;
        busy=true;
        art.select([item]);
        try {
            // Ask SillyTavern to confirm this floor only, never delete subsequent messages.
            await ctx.deleteMessage(id,undefined,true,false);
        } catch {
            if(!signal.aborted)hint('未能删除该楼层');
        } finally {
            busy=false;
            if(!signal.aborted && item.isConnected)art.reset();
        }
    },{capture:true,signal});
    document.addEventListener('keydown',e=>{if(e.key==='Escape' && (aiming||inspecting))clear();},{signal});
    window.addEventListener('resize',()=>{if(lighting)clear();},{signal});
    document.addEventListener('click',e=>{
        if((aiming||inspecting)&&e.target.closest('#nt-hand,#nt-shelf,#nt-coin,#send_form,#top-settings-holder'))clear();
    },{capture:true,signal});
    const watch=new MutationObserver(()=>{
        if((inspecting&&!chat.querySelector('.welcomePanel'))||(aiming&&unavailable()))clear();
    });
    watch.observe(chat,{childList:true});
    watch.observe($('#mes_stop'),{childList:true});
    const {eventSource:bus,eventTypes:events}=context()||{};
    const resetMode=()=>{if(aiming||inspecting)clear();};
    if(events?.CHAT_CHANGED)bus.on(events.CHAT_CHANGED,resetMode);
    cleanups.push(()=>{
        ctrl.abort();watch.disconnect();clearTimeout(timer);putAway();
        if(events?.CHAT_CHANGED)bus.removeListener(events.CHAT_CHANGED,resetMode);
        document.body.classList.remove('nt-targeting','nt-arming');
    });
}
// Both Quick Reply and Tavern Helper look for their bar inside #send_form.
// Keep the real nodes there so script handlers and context menus stay live.
function mountShortcuts(clearCard) {
    const form=$('#send_form'), card=$('#nt-shortcuts');
    const panel=document.createElement('section');
    panel.id='nt-quick-panel';
    panel.hidden=true;
    panel.setAttribute('aria-labelledby','nt-quick-title');
    panel.innerHTML=`<header><strong id="nt-quick-title">快速回复</strong>
        <button type="button" aria-label="收起快速回复">×</button></header>
        <div class="nt-quick-list"><p>当前没有可用的快速回复</p></div>`;
    const list=panel.querySelector('.nt-quick-list');
    form.prepend(panel);
    function collect() {
        // The extensions can replace the whole bar on a chat or preset change.
        for (const bar of form.querySelectorAll(':scope > #qr--bar')) list.append(bar);
    }
    collect();
    const observer=new MutationObserver(collect);
    observer.observe(form,{childList:true});
    const ctrl=new AbortController(), {signal}=ctrl;
    function close() {
        panel.hidden=true;
        card.setAttribute('aria-expanded','false');
    }
    card.onclick=()=>{
        if (!panel.hidden) return close();
        clearCard();
        collect();
        panel.hidden=false;
        card.setAttribute('aria-expanded','true');
        list.scrollTop=0;
        panel.querySelector('button').focus({preventScroll:true});
    };
    panel.querySelector('button').onclick=()=>{close();card.focus({preventScroll:true});};
    document.addEventListener('click',e=>{
        if (panel.hidden || card.contains(e.target)) return;
        if (!panel.contains(e.target)) return close();
        if (e.target.closest('.qr--button,#qr--popoutTrigger') &&
            !e.target.closest('.qr--button-expander')) queueMicrotask(close);
    },{capture:true,signal});
    document.addEventListener('keydown',e=>{
        if (panel.hidden || e.key!=='Escape') return;
        close();
        card.focus({preventScroll:true});
    },{signal});
    const {eventSource:bus,eventTypes:events}=context()||{};
    if(events?.CHAT_CHANGED)bus.on(events.CHAT_CHANGED,close);
    cleanups.push(()=>{
        ctrl.abort();
        observer.disconnect();
        if(events?.CHAT_CHANGED)bus.removeListener(events.CHAT_CHANGED,close);
        panel.replaceWith(...list.querySelectorAll(':scope > #qr--bar'));
    });
}
function changeSize(wide) {
    const chat = $('#chat');
    const tail = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 8;
    const edge = chat.getBoundingClientRect().top;
    const at = tail ? null : [...chat.children].find(n => n.getBoundingClientRect().bottom > edge);
    const offset = at ? at.getBoundingClientRect().top - edge : 0;
    document.body.classList.toggle('nt-wide',wide);
    const hand = $('#nt-hand');
    hand.querySelector('span').textContent = wide ? '收起对话' : '展开对话';
    hand.setAttribute('aria-expanded', String(wide));
    if (tail) chat.scrollTop = chat.scrollHeight;
    else if (at) chat.scrollTop += at.getBoundingClientRect().top - chat.getBoundingClientRect().top - offset;
}
// Animate the thin perimeter only. No chat or background pixels are sampled.
function mountInk(frame) {
    const canvas = frame.querySelector('#nt-haze canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return ()=>{};
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const {sin,cos,PI} = Math;
    let animation=0, last=-100;
    // A single rounded path carries the ripples through the corners. Coordinates
    // are fractions of the viewport, with a tangent and inward normal per point.
    const ring=[];
    const radius=.119, straight=1-2*radius, arc=radius*PI/2;
    const length=straight+arc, samples=144;
    for(let side=0;side<4;side++) {
        for(let i=0;i<samples;i++) {
            const d=length*i/samples;
            const a=Math.max(0,d-straight)/radius;
            let x=radius+Math.min(straight,d)+radius*sin(a), y=radius*(1-cos(a));
            let dx=cos(a),dy=sin(a);
            for(let j=0;j<side;j++) {
                [x,y]=[1-y,x];
                [dx,dy]=[-dy,dx];
            }
            ring.push({x,y,dx,dy,u:PI*.5*(side+i/samples)});
        }
    }
    // Reuse the same contours on every frame. Narrow lines sit inside the
    // broad dark bands, giving each moving fold a soft, shaded lip.
    const layers=['#110811d6','#321c30','#503047','#1a0e1ce0','#73455e99','#562e4db0'];
    const curves=layers.map(()=>new Float32Array(ring.length*4));
    function paint(t) {
        const w=canvas.width,h=canvas.height;
        ctx.clearRect(0,0,w,h);
        for (let i=0;i<ring.length;i++) {
            const {x,y,dx,dy,u}=ring[i];
            const swell=sin(7*u-.56*t+.8*cos(4*u+.29*t));
            const drift=cos(12*u+.41*t+1.25*swell);
            const swirl=sin(17*u-.65*t+1.5*drift);
            const pool=.5+.5*cos(10*u-.4*t+.65*swirl);
            const bend=sin(11*u+.42*t+.85*swirl);
            const depth=.032+.011*swell+.007*drift+.004*swirl;
            const width=.005+.024*pool*pool+.006*(1+bend);
            const along=.015*drift+.014*swirl;
            const scale=.69+.52*dy*dy+.29*Math.abs(dx*dy);
            // Offsetting the two banks in opposite directions makes curling tips.
            const offset=i*4;
            function band(index,center,r,shift,twist) {
                const bank=curves[index];
                bank[offset]  =w*(x+dx*(shift+twist)-dy*(center-r)*scale);
                bank[offset+1]=h*(y+dy*(shift+twist)+dx*(center-r)*scale);
                bank[offset+2]=w*(x+dx*(shift-twist)-dy*(center+r)*scale);
                bank[offset+3]=h*(y+dy*(shift-twist)+dx*(center+r)*scale);
            }
            band(0,depth+.006,width*1.45+.006,along,.008*bend);
            band(1,depth,width,along,.012*bend);
            band(2,depth-.002,width*(.55+.22*drift),along+.006*swirl,.01*bend);
            band(3,depth-width*(.21+.39*swirl),width*(.27+.13*drift),along-.014*bend,.005*drift);
            band(4,depth+width*.76,.0023+.0018*swirl,along-.01*bend,0);
            band(5,depth+width+.009+.006*drift,.003+.002*bend,along-.016*bend,0);
        }
        for (let i=0;i<curves.length;i++) {
            const bank=curves[i];
            ctx.beginPath();
            for(let j=0;j<4;j+=2) {
                ctx.moveTo(bank[j],bank[j+1]);
                for(let k=j+4;k<bank.length;k+=4)ctx.lineTo(bank[k],bank[k+1]);
                ctx.closePath();
            }
            ctx.fillStyle=layers[i];ctx.fill('evenodd');
        }
    }
    function tick(now) {
        animation=requestAnimationFrame(tick);
        if (now-last < 1000/24) return;
        last=now-(now-last)%(1000/24);
        paint(now/1000);
    }
    function sync() {
        cancelAnimationFrame(animation);
        if (!frame.classList.contains('nt-tipsy') || document.hidden || !frame.clientWidth) return;
        const w=Math.min(900,frame.clientWidth);
        const h=Math.min(800,Math.max(290,Math.round(w*frame.clientHeight/frame.clientWidth)));
        if(canvas.width!==w || canvas.height!==h) {canvas.width=w; canvas.height=h;}
        last=performance.now();
        paint(motion.matches ? 0 : last/1000);
        if (!motion.matches) animation=requestAnimationFrame(tick);
    }
    const observer=new MutationObserver(sync);
    observer.observe(frame,{attributeFilter:['class']});
    const size=new ResizeObserver(sync);
    size.observe(frame);
    motion.addEventListener('change',sync);
    document.addEventListener('visibilitychange',sync);
    sync();
    return ()=>{
        cancelAnimationFrame(animation);
        observer.disconnect(); size.disconnect();
        motion.removeEventListener('change',sync);
        document.removeEventListener('visibilitychange',sync);
    };
}
function draw() {
    if (!stage) return;
    const ctx = context();
    const welcome = !!$('#chat .welcomePanel') && !ctx?.chat?.some(m=>m.is_user);
    if (document.body.classList.contains('nt-home') && !welcome && document.body.classList.contains('nt-wide')) {
        changeSize(false);
    }
    document.body.classList.toggle('nt-home',welcome);
    $('#nt-choices').hidden = !welcome;
    const count = [0,0], chars = [0,0];
    if (!welcome) {
        for (const entry of ctx?.chat || []) {
            if (!entry || entry.is_system) continue;
            const i = entry.is_user ? 1 : 0;
            count[i]++;
            chars[i] = entry.mes || '';
        }
    }
    const score = welcome ? 0 : totalProof(ctx,scoreKey(ctx));
    stage.classList.toggle('nt-tipsy', score > tipsyLimit);
    for (const i of [0,1]) {
        const column = $('#nt-side'+i);
        const top = i ? score : count[0];
        const bottom = i ? tipsyLimit : Array.from(String(chars[0] || '').replace(/\s/g,'')).length;
        for (const [key, val] of [['b',top],['small',bottom]]) {
            const number = column.querySelector(key);
            number.textContent = val;
            number.style.setProperty('--digits', Math.max(2, String(val).length));
        }
        const progress = i ? score/tipsyLimit : count[0]/Math.max(...count,1);
        column.querySelector('i').style.height = Math.min(100,progress*100)+'%';
    }
    $('#nt-score').setAttribute('aria-label', '角色发言 '+count[0]+' 条，YOU 累计酒精度 '+score+'，超过 '+tipsyLimit+' 度微醺。点击查看数字含义');
    $('#nt-turn').textContent = 'TURN  '+(count[0]+count[1]);
    $('#nt-round').textContent = welcome ? '酒馆大厅' : (ctx?.groupId ? ctx.groups?.find(g=>g.id===ctx.groupId)?.name : ctx?.name2) || '酒馆对话';
}
function schedule() {
    if (stage && !pending) pending = requestAnimationFrame(()=>{pending=0;draw();});
}
export function unmount(){
    if (!stage) return;
    cancelAnimationFrame(pending);
    pending=0;
    cleanups.splice(0).forEach(fn=>fn());
    document.body.classList.remove('night-pc','nt-wide','nt-home');
    stage.remove();
    stage=null;
}
export function mount(exit) {
    const buttons = icons.map(([id])=>$('#'+id+' > .drawer-toggle > .drawer-icon'));
    if (!$('#chat') || !buttons.every(Boolean)) throw Error('找不到酒馆的对话区或工具栏。');
    stage = document.createElement('div');
    stage.id = 'night-table';
    const cup = '<i aria-hidden="true"><img alt="" draggable="false" src="' + new URL('./art/shot.png',import.meta.url).href + '"></i>';
    stage.innerHTML = `
      <div id="nt-ready" aria-hidden="true"><i></i><span>碎杯破局</span></div>
      <div id="nt-wood" aria-hidden="true"><div id="nt-mat"></div><div id="nt-haze"><canvas></canvas></div></div>
      <div id="nt-shelf"><nav aria-label="酒架" aria-live="polite"></nav></div>
      <div id="nt-brand" aria-hidden="true">酒诡之夜</div>
      <button id="nt-coin" type="button" aria-label="轮换酒架，持有 999 枚硬币">
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" aria-hidden="true"><path d="M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6M21 14a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/></svg>
         <b>999</b>
      </button>
      <nav id="nt-cards" aria-label="手牌">
        <button type="button" id="nt-role" title="选择角色"><span>角色</span></button>
        <button type="button" id="nt-check" aria-pressed="false" title="查验 · 点亮酒杯查看聊天角色"><span>查验</span></button>
        <button type="button" id="nt-break" aria-pressed="false" title="碎杯破局 · 选择要删除的一层消息"><span>碎杯破局</span></button>
        <button type="button" id="nt-shortcuts" aria-expanded="false" aria-controls="nt-quick-panel" title="快速回复与脚本操作"><span>快速回复</span></button>
        <button type="button" id="nt-exit" title="退出美化，返回原界面"><span>退出美化</span></button>
      </nav>
      <div id="nt-notice" role="status" hidden></div>
      <div id="nt-status"><div id="nt-round"></div><div id="nt-turn"></div></div>
      <nav id="nt-choices" aria-label="酒馆大厅" hidden>
         <button type="button">${cup}<span>继续对话</span></button>
         <button type="button">${cup}<span>最近对话</span></button>
         <button type="button">${cup}<span>临时对话</span></button>
      </nav>
      <button type="button" id="nt-score" aria-expanded="false">
         <span id="nt-side0"><b></b><small></small><em><i></i></em></span>
         <span id="nt-side1"><b></b><small></small><em><i></i></em></span>
         <span class="nt-hint">角色　发言数 / 末条字数<br>YOU　累计度数 / 微醺线</span>
      </button>
      <button type="button" id="nt-hand" aria-controls="chat" aria-expanded="false"><span>展开对话</span></button>`;
    document.body.append(stage);
    stage.querySelector('#nt-exit').onclick=exit;
    const choices=stage.querySelectorAll('#nt-choices button');
    choices[1].onclick=()=>{
        changeSize(true);
        $('#chat .welcomePanel.recentHidden .showRecentChats')?.click();
        $('#chat').scrollTop=0;
    };
    choices[2].onclick=()=>$('#chat .welcomePanel .openTemporaryChat')?.click();
    for(const el of document.querySelectorAll('#leftSendForm :is(#options_button,#extensionsMenuButton)')){
        const glass=choices[0].querySelector('i').cloneNode(true);
        glass.className='nt-clink';
        el.append(glass);
        cleanups.push(()=>glass.remove());
    }
    $('#nt-hand').onclick=()=>changeSize(!document.body.classList.contains('nt-wide'));
    const board = $('#nt-score');
    board.onclick=()=>board.setAttribute('aria-expanded', String(board.getAttribute('aria-expanded')!=='true'));
    board.onblur=()=>board.setAttribute('aria-expanded','false');
    const changes = new MutationObserver(schedule);
    changes.observe($('#chat'),{childList:true});
    cleanups.push(()=>changes.disconnect());
    document.body.classList.add('night-pc');
    cleanups.push(mountInk(stage));
    mountDrinkNote(buttons);
    mountShelf(buttons);
    mountCards(buttons, choices, deletionArt());
    draw();
    const {eventSource:bus,eventTypes} = context() || {};
    if (bus && eventTypes) for (const name of ['APP_READY','THEME_UPDATED','CHAT_CHANGED','CHAT_LOADED','GENERATION_ENDED','MESSAGE_SWIPED',
        'MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_SENT','MESSAGE_RECEIVED','MESSAGE_UPDATED','GENERATION_STOPPED']) {
        const type=eventTypes[name];
        if(!type) continue;
        bus.on(type,schedule);
        cleanups.push(()=>bus.removeListener(type,schedule));
    }
}
