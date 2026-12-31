import {bottleURL} from './arrival.js';

const storageKey = 'nightbar:launcher:v1';
const cards = {
    'nt-role': ['角色', 'c3.webp'],
    'nt-check': ['查验', 'inspect.png'],
    'nt-break': ['碎杯破局', 'hammer-card.png'],
    'nt-shortcuts': ['快速回复', 'c7.webp'],
    'nt-exit': ['退出美化', 'c4.webp'],
};

function setupHand(panel) {
    const key = 'nightbar:hand:v1';
    const defaults = Object.keys(cards);
    let order = defaults.slice(), selected = null, dragging = null;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved) && saved.length === defaults.length && defaults.every(id => saved.includes(id))) order = saved;
    } catch {}
    const list = panel.querySelector('.nb-cards');
    const entries = new Map();
    const arrange = () => {
        const hand = document.getElementById('nt-cards');
        if (hand) for (const id of order) {
            const card = hand.querySelector('#' + id);
            if (card) hand.append(card);
        }
    };
    function highlight(id) {
        selected = id;
        for (const [key, el] of entries) el.setAttribute('aria-pressed', String(key === id));
    }
    function render() {
        highlight(null);
        order.forEach((id, index) => {
            const el = entries.get(id);
            el.title = '第 ' + (index + 1) + ' 张 · ' + cards[id][0];
            list.append(el);
        });
    }
    function swap(a,b) {
        if (a === b) return highlight(null);
        if (!a) order = defaults.slice();
        else {
            const i = order.indexOf(a), j = order.indexOf(b);
            [order[i], order[j]] = [b, a];
        }
        render();
        arrange();
        try { localStorage.setItem(key, JSON.stringify(order)); } catch {}
        if (a) entries.get(a).focus({preventScroll:true});
    }
    for (const id of defaults) {
        const [label, file] = cards[id];
        const el = document.createElement('button');
        el.type = 'button';
        el.draggable = true;
        el.style.backgroundImage = 'url("' + new URL(file, import.meta.url).href + '")';
        const text = document.createElement('span');
        text.textContent = label;
        el.append(text);
        el.onclick = () => selected ? swap(selected, id) : highlight(id);
        el.onkeydown = e => {
            if (e.key === 'Escape') highlight(null);
            if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            const neighbor = order[order.indexOf(id) + (e.key === 'ArrowRight' ? 1 : -1)];
            if (neighbor) swap(id,neighbor);
        };
        el.ondragstart = e => {
            dragging = id;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('application/x-nightbar-card', id);
            highlight(id);
        };
        el.ondragover = e => {
            if (!dragging) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
        };
        el.ondrop = e => {
            if (!dragging) return;
            e.preventDefault();
            e.stopPropagation();
            swap(dragging, id);
            dragging = null;
        };
        el.ondragend = () => { dragging = null; highlight(null); };
        entries.set(id, el);
    }
    panel.querySelector('.nb-reset').onclick = () => swap(null, 'default');
    render();
    return arrange;
}

export function configureLauncher(names, button, image, place, enter) {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    let visible = saved?.visible !== false;
    let random = saved?.random === true;
    let fixed = names[saved?.fixed] && Number.isInteger(saved.fixed) ? saved.fixed : 4;
    let current = Number.isInteger(saved?.last) && names[saved.last] ? saved.last : fixed;
    const panel = document.createElement('div');
    panel.id = 'nightbar-settings';
    panel.className = 'extension_container';
    panel.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>酒鬼女神的酒诡</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <label class="checkbox_label"><input type="checkbox" id="nightbar-show">显示酒瓶悬浮窗</label>
                <label class="checkbox_label"><input type="checkbox" id="nightbar-random">每次随机酒瓶</label>
                <div class="nb-selection">悬浮瓶样式 <span aria-live="polite"></span></div>
                <div class="nb-bottles" role="group" aria-label="选择悬浮瓶样式"></div>
                <small>点选即可固定，随机模式会在刷新或退出时换瓶。</small>
                <div class="nb-selection">左下角手牌顺序 <button class="nb-reset" type="button">恢复默认</button></div>
                <div class="nb-cards" role="group" aria-label="左下角手牌顺序"></div>
                <small>拖动或依次点选两张牌交换位置，也可用左右方向键。</small>
                <button type="button" class="menu_button nb-enter">进入美化</button>
            </div>
        </div>`;
    const showBox = panel.querySelector('#nightbar-show');
    const randomBox = panel.querySelector('#nightbar-random');
    const open = panel.querySelector('.nb-enter');
    const list = panel.querySelector('.nb-bottles');
    const options = names.map((name, i) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.title = name;
        const icon = new Image();
        icon.alt = '';
        icon.draggable = false;
        icon.src = bottleURL(i);
        option.append(icon, document.createTextNode(name));
        option.onclick = () => {
            fixed = i;
            random = false;
            render();
        };
        list.append(option);
        return option;
    });

    function render(shuffle = false) {
        if (!random) current = fixed;
        else if (shuffle) current = (current + 1 + Math.floor(Math.random() * (names.length - 1))) % names.length;
        showBox.checked = visible;
        randomBox.checked = random;
        panel.querySelector('.nb-selection span').textContent = (random ? '随机 · ' : '') + names[current];
        options.forEach((option, i) => option.setAttribute('aria-pressed', String(i === current)));
        image.src = bottleURL(current);
        button.title = names[current] + ' · 点击进入万魔殿，拖动调整位置';
        button.hidden = !visible || open.disabled;
        place();
        try { localStorage.setItem(storageKey, JSON.stringify({visible, fixed, random, last:current})); } catch {}
    }
    showBox.onchange = () => {
        visible = showBox.checked;
        render(visible);
    };
    randomBox.onchange = () => {
        random = randomBox.checked;
        render(true);
    };
    open.onclick = () => {
        document.querySelector('#extensions-settings-button > .drawer-toggle > .openIcon')?.click();
        enter();
    };
    const target = document.querySelector('#extensions_settings2') || document.querySelector('#extensions_settings');
    target?.append(panel);
    render(true);
    return {
        arrange: setupHand(panel),
        active(value) {
            open.disabled = value;
            open.textContent = value ? '已进入美化' : '进入美化';
            render(!value);
        },
        dispose() { panel.remove(); },
    };
}
