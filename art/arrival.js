export const bottleURL = i => new URL(i === 4 ? './astaquila.webp' : './b' + i + '.webp', import.meta.url).href;

export function showArrival(target) {
    // Local, offline copy. No requests for trivia during startup.
    // https://www.wsetglobal.com/news-insights/insight-opinion/what-determines-the-colour-of-wine/
    // https://www.champagne.fr/en/about-champagne/how-champagne-is-made/bottling-and-second-fermentation
    // https://www.scotch-whisky.org.uk/discover-scotch/faqs
    // https://www.ttb.gov/formulation/do-i-need-a-formula-spirits
    // https://www.ttb.gov/formulation/do-i-need-a-formula-spirits-imported/
    const facts = [
        '黑葡萄也能酿出白葡萄酒，\n秘诀是尽早把果皮和果汁分开。',
        '金酒那股像松针的香气，\n主要来自杜松子。',
        '香槟的气泡，来自酵母在瓶中\n第二次发酵时产生的二氧化碳。',
        '苏格兰威士忌装瓶时，\n酒精度至少要达到 40% vol。',
        '朗姆酒的原料来自甘蔗，\n可以用甘蔗汁，也可以用糖蜜。',
        '红葡萄酒和浓茶都会让嘴里发涩，\n这种口感与单宁有关。',
        '酒标上写着 12% vol，表示每 100 毫升\n酒里含有 12 毫升纯酒精。',
        '桃红葡萄酒的粉色，通常来自\n葡萄汁与深色果皮的短暂接触。',
        '苏格兰威士忌要在苏格兰的\n橡木桶里熟成至少三年。',
        '330 毫升的 5 度啤酒和 150 毫升的\n11 度葡萄酒，纯酒精含量相同。',
        '红葡萄酒的颜色主要来自果皮，\n多数深色葡萄的果汁其实接近无色。',
        '一瓶 12 年的威士忌再存放十年，\n酒龄依然是 12 年。',
    ];
    const scene = document.createElement('section');
    scene.id = 'nt-arrival';
    scene.lang = 'zh-CN';
    scene.innerHTML = `
        <div class="na-art" aria-hidden="true"></div>
        <div class="na-copy">
            <div class="na-title">酒鬼女神<small>的</small><span>酒诡</span></div>
            <div class="na-status" role="status">正在进入万魔殿<i aria-hidden="true"></i></div>
            <div class="na-pour" aria-hidden="true">
                <div class="na-cup"><div class="na-inside"><div class="na-liquid"></div></div></div>
                <div class="na-stream"></div>
                <img class="na-bottle" alt="">
            </div>
            <div class="na-fact"><div class="na-question">你知道吗？</div><div class="na-answer"></div></div>
        </div>`;
    const bottle = Math.floor(Math.random() * 9);
    scene.querySelector('.na-bottle').src = bottleURL(bottle);
    const answer = scene.querySelector('.na-answer');
    let current = -1;
    let remaining = [];
    function rotateFact() {
        if (!remaining.length) remaining = facts.map((_, i) => i);
        let i = Math.floor(Math.random() * remaining.length);
        if (remaining[i] === current) i = (i + 1) % remaining.length;
        [current] = remaining.splice(i, 1);
        answer.textContent = facts[current];
    }
    rotateFact();
    target.append(scene);
    const timer = setInterval(rotateFact, 4000);
    return () => clearInterval(timer);
}
