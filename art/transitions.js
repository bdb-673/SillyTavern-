import {showArrival} from './arrival.js';

// Use a top-layer dialog so other themes and the live chat keep their DOM and scroll position.
export function transition(entering) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dialog = document.createElement('dialog');
    dialog.id = 'nightbar-transition';
    dialog.setAttribute('aria-label', entering ? '正在进入万魔殿' : '摇铃退出美化');
    const host = document.createElement('div');
    host.style.visibility = 'hidden';
    const root = host.attachShadow({mode:'open'});
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./transitions.css', import.meta.url).href;
    const stage = document.createElement('div');
    stage.className = entering ? 'entrance' : 'departure';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = '跳过';
    root.append(css, stage, skip);
    dialog.append(host);
    const cleanups = [];
    let finish;
    const ready = new Promise(resolve => { finish = resolve; });
    const duration = reduced ? (entering ? 650 : 210) : (entering ? 5050 : 2700);
    const timer = setTimeout(finish, duration);
    const end = e => {
        e?.preventDefault();
        finish();
    };
    function remove() {
        clearTimeout(timer);
        finish();
        for (const cleanup of cleanups.splice(0)) cleanup();
        if (dialog.open) dialog.close();
        dialog.remove();
    }
    try {
        dialog.addEventListener('click', end);
        dialog.addEventListener('cancel', end);
        dialog.addEventListener('close', end);
        css.onload = () => { host.style.visibility = 'visible'; };
        css.onerror = end;
        skip.autofocus = true;
        if (entering) cleanups.push(showArrival(stage));
        else if (!reduced) cleanups.push(ringBell(stage));
        else stage.classList.add('quiet');
        document.body.append(dialog);
        dialog.showModal();
    } catch (error) {
        console.warn('[NightBar] 跳过转场', error);
        remove();
    }
    return {ready, remove};
}

// Inverse rotation field for the actual view behind the bell. The 256px map is
// computed once per exit. The browser animates the displacement on a single layer.
function twist() {
    const map = document.createElement('canvas');
    map.width = map.height = 256;
    const c = map.getContext('2d');
    const field = c.createImageData(256, 256);
    const aspect = innerWidth / innerHeight;
    for (let i = 0; i < 65536; i++) {
        const x = ((i % 256) / 255 - .5) * aspect;
        const y = Math.floor(i / 256) / 255 - .5;
        const r = Math.hypot(x,y);
        const angle = 1.35 * Math.exp(-r*r*6) + .055 * Math.sin(28*r);
        const a = Math.cos(angle) - 1, b = Math.sin(angle);
        const edge = Math.min(1, (0.5-Math.max(Math.abs(x)/aspect,Math.abs(y)))*10);
        field.data[i*4] = 127.5 + (a*x - b*y) * 303 * edge;
        field.data[i*4+1] = 127.5 + (b*x + a*y) * 303 * edge;
        field.data[i*4+3] = 255;
    }
    c.putImageData(field, 0, 0);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'fixed';
    svg.innerHTML = `<defs><filter id="nightbar-warp" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage preserveAspectRatio="none" result="field"/>
        <feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G" scale="0">
            <animate attributeName="scale" begin="indefinite" dur="1.65s" keyTimes="0;.25;.52;.72;1" fill="freeze"/>
        </feDisplacementMap>
    </filter></defs>`;
    svg.querySelector('feImage').setAttribute('href', map.toDataURL());
    svg.querySelector('animate').setAttribute('values', [0,.05,.105,.07,.44].map(s => s * innerHeight).join(';'));
    document.body.append(svg);
    const timer = setTimeout(() => {
        const anim = svg.querySelector('animate');
        if (!anim?.beginElement) return;
        anim.beginElement();
        document.body.classList.add('nb-twist');
    }, 1040);
    return () => {
        clearTimeout(timer);
        document.body.classList.remove('nb-twist');
        svg.remove();
    };
}

// Draw the tapered ribbon and its curled offshoots once, then move the layer as a unit.
function spiral() {
    const canvas = document.createElement('canvas');
    canvas.className = 'spiral';
    const size = canvas.width = canvas.height = Math.min(2400, Math.ceil(Math.hypot(innerWidth,innerHeight)*1.15));
    const ctx = canvas.getContext('2d');
    ctx.translate(size/2, size/2);
    const unit = size * innerHeight / (Math.hypot(innerWidth,innerHeight)*1.15);
    ctx.scale(unit, unit);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = '#f41c65';
    const edge = .57 * Math.hypot(innerWidth,innerHeight) / innerHeight;
    let last = null, next = .056;
    for(let t=0; t < edge*41; t+=.025) {
        const r = .004 + t*.025 + .004*Math.sin(3*t) + .002*Math.cos(6*t);
        const x = r * Math.cos(t), y = r * Math.sin(t);
        const w = .006 + Math.min(.037, r*.036);
        if (last) {
            ctx.beginPath();
            ctx.moveTo(...last);
            ctx.lineTo(x,y);
            ctx.lineWidth = w * (1 + .16*Math.sin(t*5));
            ctx.stroke();
        }
        if (t > next) {
            const k = Math.floor(t*11);
            const side = k % 2 ? -1 : 1;
            const scale = Math.min(.062, .014 + .09*r) * (k%3 ? 1 : .63);
            ctx.save();
            ctx.translate(x,y);
            ctx.rotate(t+Math.PI/2);
            ctx.scale(scale, side*scale);
            ctx.lineWidth = .195;
            ctx.stroke(new Path2D('M-.72 0Q.12 .02 .38 .65C.7 1.48 -.69 1.5 -.48 .84Q-.37 .48 -.08 .72'));
            ctx.fill(new Path2D('M-.91 0 Q.18 .22 .41 .99 Q.22 -.01 .83 -.04Z'));
            ctx.restore();
            next = t + (.14 + .032*(k%4))/Math.max(.06,r);
        }
        last = [x,y];
    }
    return canvas;
}

function ringBell(stage) {
    const arm = document.createElement('div');
    arm.className = 'arm';
    const veil = document.createElement('div');
    veil.className = 'veil';
    stage.append(arm, spiral(), veil);
    return twist();
}
