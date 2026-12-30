import {mount, unmount, bottleNames} from './table.js';
import {startPour} from './pour.js';
import {configureLauncher} from './art/settings.js';
import {transition} from './art/transitions.js';

const desktop = matchMedia('(min-width: 1001px) and (min-height: 550px)');
const positionKey = 'nightbar:bottle:v1';
let shutdown;

function notify(text) {
    if (globalThis.toastr) globalThis.toastr.info(text, '酒鬼女神的酒诡');
    else window.alert(text);
}

function draggable(button, signal) {
    let position, drag, moved=false;
    try { position=JSON.parse(localStorage.getItem(positionKey)); } catch {}
    const clamp=n=>Math.min(1,Math.max(0,n));
    function place() {
        if (button.hidden || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return;
        const w=innerWidth-button.offsetWidth-12,h=innerHeight-button.offsetHeight-12;
        button.style.left=6+clamp(position.x)*w+'px';
        button.style.top=6+clamp(position.y)*h+'px';
        button.style.right='auto';
        button.toggleAttribute('data-left',position.x<.5);
    }
    button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary || e.button!==0)return;
        moved=false;
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:button.offsetLeft,top:button.offsetTop};
        button.setPointerCapture(e.pointerId);
    },{signal});
    button.addEventListener('pointermove',e=>{
        if(drag?.id!==e.pointerId)return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!moved && Math.hypot(dx,dy)<5)return;
        moved=true;
        button.dataset.drag='';
        position={x:clamp((drag.left+dx-6)/Math.max(1,innerWidth-button.offsetWidth-12)),
                  y:clamp((drag.top+dy-6)/Math.max(1,innerHeight-button.offsetHeight-12))};
        place();
    },{signal});
    button.addEventListener('lostpointercapture',e=>{
        if(drag?.id!==e.pointerId)return;
        drag=null;
        delete button.dataset.drag;
        if(moved)try { localStorage.setItem(positionKey,JSON.stringify(position)); } catch {}
    },{signal});
    button.addEventListener('click',e=>{
        if(moved && e.detail) e.stopImmediatePropagation();
        moved=false;
    },{capture:true,signal});
    window.addEventListener('resize',place,{signal});
    place();
    return place;
}

export function dispose() {
    shutdown?.();
    shutdown=undefined;
}

export function activate() {
    if (shutdown || document.getElementById('nightbar-entry')) return;
    const controller=new AbortController(), {signal}=controller;
    const button=document.createElement('button');
    button.type='button';
    button.id='nightbar-entry';
    button.setAttribute('aria-label','进入万魔殿');
    const image=new Image();
    image.alt='';image.draggable=false;
    const caption=document.createElement('span');
    caption.textContent='进入万魔殿';
    button.append(image,caption);
    document.body.append(button);
    const place=draggable(button,signal);
    let sheet, original, originalMedia, stopPour, mounted=false, timer, effect;
    const settings=configureLauncher(bottleNames,button,image,place,enter);

    function leave() {
        clearTimeout(timer);
        effect?.remove();
        effect=null;
        const wasActive=mounted;
        if (sheet) sheet.onload=sheet.onerror=null;
        try {
            if(mounted) unmount();
        } finally {
            mounted=false;
            stopPour?.();
            stopPour=null;
            sheet?.remove();
            sheet=null;
            if(original) {
                if(originalMedia===null) original.removeAttribute('media');
                else original.media=originalMedia;
                original=null;
            }
            if(wasActive)settings.active(false);
            button.removeAttribute('aria-busy');
            caption.textContent='进入万魔殿';
            place();
        }
    }
    async function exit() {
        if(!mounted || effect)return;
        const outro=effect=transition(false);
        await outro.ready;
        if(effect===outro)leave();
    }
    function fail(message) {
        leave();
        notify(message);
    }
    function enter() {
        if (sheet) return;
        if (!desktop.matches) return notify('请放大窗口或缩小浏览器页面，桌面布局需要至少 1001 × 550 的可用空间。');
        if (document.getElementById('night-table')) return notify('旧版酒诡桌面正在运行，请先切回日常主题再点击酒瓶。');
        const style=document.createElement('link');
        sheet=style;
        const intro=effect=transition(true);
        button.setAttribute('aria-busy','true');
        caption.textContent='正在进入万魔殿';
        // Load the complete scene without affecting the current theme until ready.
        style.rel='stylesheet';
        style.media='not all';
        style.href=new URL('./art/scene.css',import.meta.url).href;
        style.onerror=()=>fail('找不到场景样式，请检查扩展的 art 目录。');
        timer=setTimeout(()=>fail('场景加载超时，已恢复原界面。'),15000);
        style.onload=async()=>{
            clearTimeout(timer);
            style.onload=style.onerror=null;
            await intro.ready;
            if(sheet!==style || signal.aborted)return;
            if(!desktop.matches)return leave();
            if(document.getElementById('night-table'))return fail('旧版桌面已启用，请先切回日常主题。');
            try {
                // Only suspend the existing CSS. Never overwrite the user's theme or settings.
                original=document.getElementById('custom-style');
                if (original) {
                    originalMedia=original.getAttribute('media');
                    original.media='not all';
                }
                style.media='all';
                if(getComputedStyle(document.getElementById('rightSendForm')).getPropertyValue('--nt-bar').trim()!=='1')
                    throw Error('未能加载酒馆样式');
                stopPour=startPour();
                mounted=true;
                mount(exit);
                settings.active(true);
                intro.remove();
                effect=null;
                button.removeAttribute('aria-busy');
            } catch(error) {
                console.error('[NightBar]',error);
                fail('未能打开万魔殿，已恢复原界面。请确认酒馆版本和扩展文件完整。');
            }
        };
        document.head.append(style);
    }
    button.addEventListener('click',enter,{signal});
    desktop.addEventListener('change',()=>{
        if(!desktop.matches && sheet)leave();
    },{signal});
    shutdown=()=>{
        controller.abort();
        leave();
        settings.dispose();
        button.remove();
    };
}
activate();
