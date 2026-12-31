const $ = selector => document.querySelector(selector);
const labels = ['最近对话','继续对话','临时对话'];

// Pinned chats are listed before more recent chats. Ask the host for the
// newest unfiltered entry only when this could change the result.
async function latest(panel, signal) {
    const items = [...panel.querySelectorAll('.recentChat')];
    if (!items[0]?.querySelector('.recentChatPinned,.pinChat.active')) return items[0];
    const ctx = globalThis.SillyTavern.getContext();
    const response = await fetch('/api/chats/recent', {
        method:'POST', headers:ctx.getRequestHeaders(), signal,
        body:JSON.stringify({max:1, pinned:[]}), cache:'no-store'
    });
    if (!response.ok) return;
    const [last] = await response.json();
    return items.find(({dataset:d}) => last && d.file===last.file_name.replace(/\.jsonl$/,'') &&
        (last.avatar ? d.avatar===last.avatar : d.group===String(last.group)));
}

export function mountMobile(stage, choices, {changeSize, resetMode, hint}) {
    const query = matchMedia('(max-width: 1000px), (max-height: 549px), (orientation: portrait)');
    const body = document.body, chat = $('#chat'), form = $('#form_sheld');
    const ctl = new AbortController(), {signal} = ctl;
    const listen = (el, type, fn, capture=false) => el?.addEventListener(type,fn,{signal,capture});
    const on = name => body.classList.contains(name);
    const flag = (name,value) => body.classList.toggle(name,value);
    const button = (id, title, controls) => {
        const el=document.createElement('button');
        el.id=id;
        el.type='button';
        el.setAttribute('aria-label',title);
        el.setAttribute('aria-controls',controls);
        el.setAttribute('aria-expanded','false');
        return el;
    };
    const rack=button('nt-rack-key','酒架','nt-shelf');
    rack.innerHTML='<i></i><i></i><i></i>';
    const ram=button('nt-ram','计分板','nt-score');
    ram.innerHTML='<i aria-hidden="true"><b></b></i><span></span>';
    const curtain=button('nt-shade','收起','nt-shelf nt-score');
    const deck=button('nt-deal','手牌','nt-cards');
    const nav=document.createElement('nav');
    nav.id='nt-reader';
    nav.innerHTML='<button type="button">‹ 大厅</button><strong></strong><button type="button" aria-controls="chat"></button>';
    const [back, expand]=nav.querySelectorAll('button');
    const title=nav.querySelector('strong');
    const score=$('#nt-score'), shelf=$('#nt-shelf');
    stage.append(curtain,rack,ram);
    chat.before(nav);
    $('#nonQRFormItems').prepend(deck);
    const cleanLabels=[...choices].map(b=>b.querySelector('span').textContent);
    function overlay(which) {
        flag('nt-rack-open',which===rack);
        flag('nt-board-open',which===ram);
        for(const key of [rack,ram])key.setAttribute('aria-expanded',String(which===key));
    }
    function dealCards(show) {
        const tail=chat.scrollHeight-chat.scrollTop-chat.clientHeight<8;
        flag('nt-dealt',show);
        deck.setAttribute('aria-expanded',String(show));
        if (tail) chat.scrollTop=chat.scrollHeight;
    }
    const set = (key, value) => {
        if(body.style.getPropertyValue(key)!==value)body.style.setProperty(key,value);
    };
    const viewport=window.visualViewport;
    function fit() {
        if (!query.matches) return;
        const h=viewport?.height??innerHeight;
        const typing=$('#send_textarea')===document.activeElement || !!chat.querySelector('.edit_textarea:focus');
        if(!viewport || viewport.scale===1) {
            set('--nm-height',Math.round(h)+'px');
            set('--nm-top',Math.round(viewport?.offsetTop||0)+'px');
        }
        flag('nt-typing',typing && (innerHeight-h>90 || h<520));
        set('--nm-input',form.offsetHeight+'px');
    }
    function sync() {
        if (!query.matches) return;
        const home=on('nt-home'), wide=on('nt-wide');
        const proof=$('#nt-side1 b').textContent || '0';
        ram.querySelector('span').textContent=proof;
        ram.setAttribute('aria-label','计分板，累计 '+proof+' 度，微醺线 99 度');
        title.textContent=home?'最近对话':$('#nt-round').textContent;
        expand.textContent=wide?'收起 ↓':'展开 ↑';
        expand.setAttribute('aria-expanded',String(wide));
        if($('#nt-check').getAttribute('aria-pressed')!=='true'){
            choices.forEach((choice,i)=>{
                const label=choice.querySelector('span');
                if(label.textContent!==labels[i]) label.textContent=labels[i];
            });
        }
    }
    function reset() {
        resetMode();
        overlay(null);
        dealCards(false);
        flag('nt-typing',false);
        flag('nt-mobile',false);
        for(const name of ['--nm-height','--nm-top','--nm-input'])body.style.removeProperty(name);
        choices.forEach((b,i)=>b.querySelector('span').textContent=cleanLabels[i]);
    }
    function layout() {
        reset();
        if (!query.matches) return;
        flag('nt-mobile',true);
        fit();
        sync();
    }
    listen(query,'change',layout);
    listen(viewport,'resize',fit);
    listen(viewport,'scroll',fit);
    listen(window,'resize',fit);
    for(const type of ['focusin','focusout']) listen(document,type,e=>{
        if(!query.matches)return;
        if(type==='focusin' && e.target.matches('#send_textarea,.edit_textarea')) {
            tail=chat.scrollHeight-chat.scrollTop-chat.clientHeight<8;
            dealCards(false);
            overlay(null);
        }
        fit();
    });
    let tail=false;
    listen(chat,'scroll',()=>{ tail=chat.scrollHeight-chat.scrollTop-chat.clientHeight<8; });
    const size=new ResizeObserver(()=>{
        if(!query.matches)return;
        fit();
        if(tail && !on('nt-home') && !chat.querySelector('.edit_textarea'))chat.scrollTop=chat.scrollHeight;
    });
    size.observe(chat);
    size.observe(form);
    const watch=new MutationObserver(sync);
    for(const el of [body,$('#nt-check')])watch.observe(el,{attributeFilter:['class','aria-pressed']});
    for(const el of [$('#nt-side1 b'),$('#nt-round')])watch.observe(el,{childList:true});
    for(const key of [rack,ram])key.onclick=()=>{
        resetMode();
        overlay(key.getAttribute('aria-expanded')==='true'?null:key);
    };
    curtain.onclick=()=>overlay(null);
    listen(shelf,'click',e=>{if(e.target.closest('button'))overlay(null);},true);
    listen(document,'keydown',e=>{
        if(query.matches && e.key==='Escape') { overlay(null); dealCards(false); }
    });
    deck.onclick=()=>{resetMode();dealCards(!on('nt-dealt'));};
    back.onclick=()=>{
        resetMode();
        dealCards(false);
        if(on('nt-home'))return changeSize(false);
        if($('#mes_stop .night-cup') || chat.querySelector('.edit_textarea'))return hint('请先结束生成或编辑');
        const close=$('#option_close_chat');
        if(close) { changeSize(false); close.click(); }
        else hint('请从酒馆菜单关闭当前聊天');
    };
    expand.onclick=()=>changeSize(!on('nt-wide'));
    function recent() {
        changeSize(true);
        chat.scrollTop=0;
    }
    let opening=false;
    choices.forEach((choice,i)=>listen(choice,'click',async e=>{
        if(!query.matches || $('#nt-check').getAttribute('aria-pressed')==='true')return;
        e.stopImmediatePropagation();
        if(opening || !on('nt-home'))return;
        if(i===0)return recent();
        if(i===2)return $('#nt-doll').click();
        const panel=chat.querySelector('.welcomePanel');
        if(!panel)return;
        opening=true;
        try {
            const item=await latest(panel,signal);
            if(signal.aborted || !panel.isConnected || !query.matches || on('nt-wide'))return;
            if(item)item.click();
            else if(panel.querySelector('.recentChat'))recent();
            else hint('暂无最近对话，请先点「角色」选一位角色');
        } catch {
            if (!signal.aborted && panel.isConnected && query.matches)recent();
        } finally { opening=false; }
    },true));
    layout();
    return ()=>{
        ctl.abort();
        size.disconnect();
        watch.disconnect();
        reset();
        for(const el of [nav,deck,rack,ram,curtain])el.remove();
    };
}
