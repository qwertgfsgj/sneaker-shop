const tg = window.Telegram.WebApp;
tg.expand();
tg.ready();

const products = [
    { id: 1, brand: 'Nike', name: 'Nike Dunk Low Panda', price: 12990, img: 'https://unsplash.com' },
    { id: 2, brand: 'Jordan', name: 'Air Jordan 1 Chicago', price: 18500, img: 'https://unsplash.com' },
    { id: 3, brand: 'Adidas', name: 'Yeezy Boost 350 V2', price: 16400, img: 'https://unsplash.com' },
    { id: 4, brand: 'Nike', name: 'Air Force 1 Low White', price: 11500, img: 'https://unsplash.com' },
    { id: 5, brand: 'Adidas', name: 'Adidas Campus 00s', price: 10900, img: 'https://unsplash.com' },
    { id: 6, brand: 'Jordan', name: 'Air Jordan 4 Retro', price: 21900, img: 'https://unsplash.com' }
];

let cart = [];
let selProd = null;
let selSize = '41';
let disc = 0;
let orders = 0;

if (tg.initDataUnsafe && tg.initDataUnsafe.user) {
    const u = tg.initDataUnsafe.user;
    document.getElementById('u-name').innerText = u.first_name;
    document.getElementById('u-id').innerText = 'ID: ' + u.id;
    document.getElementById('u-ava').innerText = u.first_name.charAt(0).toUpperCase();
}

function render(filter = 'all') {
    const box = document.getElementById('catalog');
    box.innerHTML = '';
    const list = filter === 'all' ? products : products.filter(p => p.brand === filter);
    list.forEach(p => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = '<div><img src="' + p.img + '"><div class="brand">' + p.brand + '</div><div class="title">' + p.name + '</div></div><div class="bottom"><div class="price">' + p.price + ' ₽</div><button class="add" onclick="openModal(' + p.id + ')">+</button></div>';
        box.appendChild(card);
    });
}

function filterItems(brand, btn) {
    document.querySelectorAll('.f-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render(brand);
}

function openModal(id) {
    selProd = products.find(p => p.id === id);
    document.getElementById('m-title').innerText = selProd.name;
    const grid = document.getElementById('s-grid');
    grid.innerHTML = '';
    ['39', '40', '41', '42', '43', '44'].forEach(s => {
        const b = document.createElement('button');
        b.className = 's-btn' + (s === selSize ? ' sel' : '');
        b.innerText = s;
        b.onclick = function() {
            selSize = s;
            document.querySelectorAll('.s-btn').forEach(x => x.classList.remove('sel'));
            b.classList.add('sel');
        };
        grid.appendChild(b);
    });
    document.getElementById('s-modal').classList.add('open');
}

function closeModal() {
    document.getElementById('s-modal').classList.remove('open');
}

function confirmAdd() {
    cart.push({ id: selProd.id, name: selProd.name, price: selProd.price, img: selProd.img, size: selSize, uid: Date.now() });
    closeModal();
    updCart();
}

function delItem(uid) {
    cart = cart.filter(i => i.uid !== uid);
    updCart();
}

function updCart() {
    const badge = document.getElementById('badge');
    badge.innerText = cart.length;
    badge.style.display = cart.length > 0 ? 'block' : 'none';
    const list = document.getElementById('cart-items');
    const ctrl = document.getElementById('cart-ctrl');
    if (cart.length === 0) {
        list.innerHTML = '<p style="text-align:center;color:#8e8e93;margin-top:40px">Корзина пуста</p>';
        ctrl.style.display = 'none';
        return;
    }
    ctrl.style.display = 'block';
    list.innerHTML = '';
    let sub = 0;
    cart.forEach(item => {
        sub += item.price;
        const el = document.createElement('div');
        el.className = 'c-item';
        el.innerHTML = '<img src="' + item.img + '"><div style="flex:1"><b>' + item.name + '</b><p style="font-size:12px;color:#8e8e93">Размер: ' + item.size + ' EU</p><b style="color:#ccff00">' + item.price + ' ₽</b></div><button class="del" onclick="delItem(' + item.uid + ')">Удалить</button>';
        list.appendChild(el);
    });
    const dSum = Math.round(sub * (disc / 100));
    document.getElementById('sub-p').innerText = sub + ' ₽';
    document.getElementById('disc-p').innerText = '-' + dSum + ' ₽';
    document.getElementById('tot-p').innerText = (sub - dSum) + ' ₽';
}

function copyPromo() {
    navigator.clipboard.writeText('START');
    tg.showAlert('Промокод START скопирован!');
}

function applyPromo() {
    if (document.getElementById('promo-in').value.trim().toUpperCase() === 'START') {
        disc = 10;
        updCart();
        tg.showAlert('Скидка 10% активирована!');
    } else {
        tg.showAlert('Неверный промокод');
    }
}

function tab(name, btn) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.n-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('p-' + name).classList.add('active');
    btn.classList.add('active');
}

function sendOrder() {
    if (cart.length === 0) return;
    const sub = cart.reduce((a, i) => a + i.price, 0);
    const total = sub - Math.round(sub * (disc / 100));
    const data = {
        items: cart.map(i => i.name + ' (' + i.size + ' EU) — ' + i.price + ' ₽'),
        total: total,
        promo: disc > 0 ? 'START (-10%)' : 'Нет'
    };
    orders++;
    document.getElementById('o-cnt').innerText = orders;
    tg.sendData(JSON.stringify(data));
}

render();
updCart();

