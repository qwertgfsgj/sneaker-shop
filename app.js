const tg = window.Telegram ? window.Telegram.WebApp : null;
if (tg) {
    tg.expand();
}

const urlParams = new URLSearchParams(window.location.search);
const verifiedOrders = parseInt(urlParams.get('orders') || '0');
const serverBonus = parseInt(urlParams.get('bonus') || '0');

if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
    document.getElementById('userNameDisplay').innerText = tg.initDataUnsafe.user.first_name;
}

let localBonus = parseInt(localStorage.getItem('kv_bonus') || '0');
let syncedServerBonus = parseInt(localStorage.getItem('kv_synced_server') || '0');
if (serverBonus > syncedServerBonus) {
    localBonus += (serverBonus - syncedServerBonus);
    localStorage.setItem('kv_synced_server', serverBonus);
    localStorage.setItem('kv_bonus', localBonus);
}

function updateStatsUI() {
    document.getElementById('headerBonus').innerText = localBonus;
    document.getElementById('profileBonus').innerText = localBonus + ' ₽';
    document.getElementById('confirmedOrders').innerText = verifiedOrders;
    document.getElementById('availBonusText').innerText = localBonus;
}
updateStatsUI();

const products = [
    { id: 1, brand: 'Nike', title: 'Air Force 1 Low Panda', priceNum: 14900, tag: 'HIT', bg: 'linear-gradient(135deg, #1e293b, #334155)' },
    { id: 2, brand: 'Jordan', title: 'Air Jordan 1 Retro High', priceNum: 24500, tag: 'LIMITED', bg: 'linear-gradient(135deg, #450a0a, #991b1b)' },
    { id: 3, brand: 'NB', title: 'New Balance 9060 Grey', priceNum: 19800, tag: 'TOP', bg: 'linear-gradient(135deg, #1e1b4b, #4338ca)' },
    { id: 4, brand: 'Nike', title: 'SB Dunk Low Travis', priceNum: 32400, tag: 'RARE', bg: 'linear-gradient(135deg, #27272a, #52525b)' },
    { id: 5, brand: 'Jordan', title: 'Air Jordan 4 Military', priceNum: 28900, tag: 'NEW', bg: 'linear-gradient(135deg, #064e3b, #047857)' },
    { id: 6, brand: 'NB', title: 'New Balance 550 White', priceNum: 15200, tag: 'SALE', bg: 'linear-gradient(135deg, #311042, #701a75)' }
];

let currentProduct = null;
let selectedSize = '41';
let selectedPay = 'Самовывоз (Наличные на месте)';
let finalPrice = 0;
let usedBonusAmount = 0;

function switchTab(tabName, btn) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('tab-' + tabName).classList.add('active');
    btn.classList.add('active');
    checkGameCooldown();
}

function renderCatalog(filter) {
    const grid = document.getElementById('catalog');
    grid.innerHTML = '';
    const list = filter === 'all' ? products : products.filter(p => p.brand === filter);
    list.forEach(p => {
        grid.innerHTML += `
            <div class="card">
                <div>
                    <div class="sneaker-banner" style="background: ${p.bg}">
                        <span class="tag">${p.tag}</span>👟
                    </div>
                    <div class="brand">${p.brand}</div>
                    <div class="title">${p.title}</div>
                </div>
                <div>
                    <div class="price">${p.priceNum.toLocaleString('ru-RU')} ₽</div>
                    <button class="btn-select" onclick="openModal(${p.id})">Выбрать</button>
                </div>
            </div>
        `;
    });
}

function filterItems(brand, btn) {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderCatalog(brand);
}

function openModal(id) {
    currentProduct = products.find(p => p.id === id);
    document.getElementById('mBrand').innerText = currentProduct.brand;
    document.getElementById('mTitle').innerText = currentProduct.title;
    document.getElementById('useBonusCheck').checked = false;
    recalcPrice();
    document.getElementById('orderModal').classList.add('open');
}

function recalcPrice() {
    const useBonus = document.getElementById('useBonusCheck').checked;
    const maxDiscount = Math.floor(currentProduct.priceNum * 0.15);
    usedBonusAmount = useBonus ? Math.min(localBonus, maxDiscount) : 0;
    finalPrice = currentProduct.priceNum - usedBonusAmount;
    document.getElementById('mPrice').innerText = finalPrice.toLocaleString('ru-RU') + ' ₽' + (usedBonusAmount > 0 ? ` (скидка -${usedBonusAmount} Б)` : '');
}

function closeModal() {
    document.getElementById('orderModal').classList.remove('open');
}

function selectSize(el, size) {
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
    el.classList.add('selected');
    selectedSize = size;
}

function selectPay(el, method) {
    document.querySelectorAll('.pay-btn').forEach(b => b.classList.remove('selected'));
    el.classList.add('selected');
    selectedPay = method;
}

function checkGameCooldown() {
    const lastSpin = parseInt(localStorage.getItem('kv_last_spin') || '0');
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const btn = document.getElementById('spinBtn');
    const cdText = document.getElementById('cooldownText');

    if (now - lastSpin < dayMs) {
        btn.disabled = true;
        const hoursLeft = Math.ceil((dayMs - (now - lastSpin)) / (1000 * 60 * 60));
        cdText.innerText = `Следующая попытка будет доступна через ~${hoursLeft} ч.`;
    } else {
        btn.disabled = false;
        cdText.innerText = 'Попытка активна! Нажми, чтобы забрать бонус.';
    }
}

function playGame() {
    const lastSpin = parseInt(localStorage.getItem('kv_last_spin') || '0');
    if (Date.now() - lastSpin < 24 * 60 * 60 * 1000) return;

    const btn = document.getElementById('spinBtn');
    const box = document.getElementById('rouletteBox');
    btn.disabled = true;

    let ticks = 0;
    const interval = setInterval(() => {
        const rndWin = (Math.floor(Math.random() * 5) + 1) * 50;
        box.innerText = '🎲 +' + rndWin + ' Б';
        ticks++;
        if (ticks > 15) {
            clearInterval(interval);
            const win = (Math.floor(Math.random() * 5) + 1) * 50;
            box.innerText = `🎉 ВЫИГРЫШ: +${win} Б!`;
            localBonus += win;
            localStorage.setItem('kv_bonus', localBonus);
            localStorage.setItem('kv_last_spin', Date.now().toString());
            updateStatsUI();
            checkGameCooldown();
        }
    }, 80);
}

function submitOrder() {
    const contact = document.getElementById('clientPhone').value.trim();
    if (!contact) {
        alert('Укажите @username или телефон!');
        return;
    }
    if (usedBonusAmount > 0) {
        localBonus -= usedBonusAmount;
        localStorage.setItem('kv_bonus', localBonus);
    }
    if (tg) {
        tg.sendData(JSON.stringify({
            model: currentProduct.title,
            price: finalPrice.toLocaleString('ru-RU') + ' ₽',
            size: selectedSize,
            pay_method: selectedPay,
            bonus_used: usedBonusAmount,
            contact: contact
        }));
    }
}

renderCatalog('all');
checkGameCooldown();
