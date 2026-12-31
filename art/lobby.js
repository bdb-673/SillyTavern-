// Avatar filenames survive a re-sort of SillyTavern's character array.
// Keep only the most recent pick across reloads in this tab.
const lastKey = 'nightbar:last-cup';
let last;
try { last = sessionStorage.getItem(lastKey); } catch {}
const visited = new Set();

function identity(character) {
    const avatar = character?.avatar;
    return avatar && avatar !== 'none' ? avatar : character;
}

export function deal(characters = []) {
    const pool = new Set();
    for (const character of characters) {
        if (character?.name?.trim()) pool.add(identity(character));
    }
    if (!pool.size) return [];
    if (pool.size > 1) pool.delete(last);
    const fresh = [], seen = [];
    for (const key of pool) (visited.has(key) ? seen : fresh).push(key);
    if (!fresh.length) visited.clear();
    const cups = [];
    while (cups.length < 3 && (fresh.length || seen.length)) {
        const options = fresh.length ? fresh : seen;
        const index = Math.floor(Math.random() * options.length);
        cups.push(options[index]);
        options[index] = options[options.length - 1];
        options.pop();
    }
    // For small libraries keep all three glasses usable.
    while (cups.length < 3) cups.push(cups[0]);
    return cups;
}

export function resolveCup(characters, key) {
    if (!key) return null;
    const id = characters?.findIndex(c => c?.name && identity(c) === key);
    return id >= 0 ? {id, character:characters[id]} : null;
}

export function rememberCup(key) {
    last = key;
    visited.add(key);
    try {
        if (typeof key === 'string') sessionStorage.setItem(lastKey, key);
        else sessionStorage.removeItem(lastKey);
    } catch {}
}

// Display the supplied illustration through a silhouette, leaving its original pixels intact.
export function makeDoll() {
    const doll = document.createElement('button');
    doll.id = 'nt-doll';
    doll.type = 'button';
    doll.setAttribute('aria-label','临时对话');
    doll.innerHTML = `
        <svg viewBox="45 108 1360 825" aria-hidden="true" focusable="false">
            <defs>
              <path id="nt-doll-shape" d="
                M74 497 Q183 536 233 485 Q254 459 272 376
                C281 295 334 165 394 182 Q507 201 585 315
                Q711 222 852 272 Q968 120 1026 132 Q1102 137 1134 210
                Q1187 318 1261 359 Q1304 380 1383 380 Q1367 419 1312 437
                Q1233 457 1140 403 Q1130 505 1170 565 Q1166 573 1120 539
                Q1035 475 1038 337 Q1048 232 1024 205 Q977 193 889 291
                Q967 365 978 456 Q1006 440 1026 445 Q1020 473 988 509
                Q1004 509 1017 549 Q998 557 962 531 Q930 583 854 605
                Q868 615 865 644 L882 653 859 660 Q878 681 889 754
                L898 762 895 771 Q926 770 943 794 Q995 789 958 847
                Q926 897 880 882 L870 870 851 879 827 873 828 891 795 877 786 891
                L763 885 751 875 725 893 718 874 677 880 663 883
                Q606 896 577 837 Q561 783 626 804 Q643 782 664 781
                Q655 739 676 655 L660 652 667 644 666 627 Q601 618 563 597
                Q558 625 541 635 Q534 621 535 579 Q499 562 479 534 Q485 520 526 538
                Q503 454 561 342 Q418 243 393 328 Q479 516 414 590
                Q390 628 346 658 Q343 658 350 615 Q359 549 344 507
                Q298 604 235 600 Q164 595 83 511Z"/>
              <clipPath id="nt-doll-outline"><use href="#nt-doll-shape"/></clipPath>
              <linearGradient id="nt-doll-light" x1="1" y1="0" x2=".28" y2="1">
                <stop stop-color="#ca648a" stop-opacity=".21"/>
                <stop offset=".44" stop-color="#7c334f" stop-opacity=".14"/>
                <stop offset="1" stop-color="#1c0818" stop-opacity=".40"/>
              </linearGradient>
              <radialGradient id="nt-doll-shade">
                <stop stop-color="#050107" stop-opacity=".95"/>
                <stop offset=".65" stop-color="#090309" stop-opacity=".78"/>
                <stop offset="1" stop-color="#0b040a" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <ellipse cx="761" cy="875" rx="364" ry="52" fill="url(#nt-doll-shade)"/>
            <image width="1440" height="1072" clip-path="url(#nt-doll-outline)"/>
            <use href="#nt-doll-shape" fill="url(#nt-doll-light)" stroke="#100b14" stroke-linejoin="round" stroke-width="11"/>
        </svg>`;
    doll.querySelector('image').setAttribute('href', new URL('./doll.jpg', import.meta.url).href);
    return doll;
}
