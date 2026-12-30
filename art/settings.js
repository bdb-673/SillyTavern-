import {bottleURL} from './arrival.js';

const storageKey = 'nightbar:launcher:v1';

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
        active(value) {
            open.disabled = value;
            open.textContent = value ? '已进入美化' : '进入美化';
            render(!value);
        },
        dispose() { panel.remove(); },
    };
}
