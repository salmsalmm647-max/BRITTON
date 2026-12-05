import { Client, Databases, Storage, ID, Query } from "https://cdn.jsdelivr.net/npm/appwrite@16.1.0/+esm";
import { APPWRITE_CONFIG as C } from "./appwrite-config.js";

const client = new Client().setEndpoint(C.endpoint).setProject(C.projectId);
const db = new Databases(client), storage = new Storage(client);
const $ = id => document.getElementById(id);

let products = [], categories = [], cart = JSON.parse(localStorage.getItem("britton_cart") || "[]");
const money = n => `${Number(n || 0).toLocaleString("ar-SA")} ر.س`;

function toast(s) { $("toast").textContent = s; setTimeout(() => $("toast").textContent = "", 2600); }
function configured() { return C.projectId !== "PUT_YOUR_PROJECT_ID_HERE"; }

async function list(collection) {
    if (!configured()) return [];
    try { return (await db.listDocuments(C.databaseId, collection, [Query.limit(100)])).documents; } 
    catch (e) { console.error(e); return []; }
}

function safeImage(p) {
    if (p.imageUrl) return p.imageUrl;
    if (p.imageFileId && configured()) {
        try { return storage.getFileView(C.storageBucketId, p.imageFileId).toString(); } catch { }
    }
    return "";
}

function renderCategories() {
    let strip = $("categoryStrip"), filter = $("categoryFilter");
    if (!strip) return;
    strip.innerHTML = ""; filter.innerHTML = '<option value="">كل الأقسام</option>';
    categories.forEach(c => {
        let a = document.createElement("button");
        a.className = "category";
        a.innerHTML = `<span class="placeholder">✦</span><span></span>`;
        a.querySelector("span:last-child").textContent = c.name;
        a.onclick = () => { filter.value = c.name; renderProducts(); };
        if (c.imageUrl) {
            let img = document.createElement("img");
            img.src = c.imageUrl; img.alt = c.name;
            a.querySelector(".placeholder").replaceWith(img);
        }
        strip.append(a);
        let o = document.createElement("option");
        o.value = c.name; o.textContent = c.name; filter.append(o);
    });
}

function renderProducts() {
    let grid = $("productGrid");
    if (!grid) return;
    let q = ($("searchInput")?.value || "").trim().toLowerCase(), cat = $("categoryFilter")?.value || "";
    let shown = products.filter(p => (!cat || p.category === cat) && (!q || (`${p.name} ${p.description || ""}`).toLowerCase().includes(q)));
    grid.innerHTML = "";
    if (!shown.length) {
        grid.innerHTML = '<p class="muted">لا توجد منتجات منشورة حاليًا.</p>';
        return;
    }
    shown.forEach(p => {
        let card = document.createElement("article");
        card.className = "product-card";
        let img = document.createElement("img");
        img.src = safeImage(p) || "https://placehold.co/600x600/281525/f2a2c1?text=BRITTON";
        img.alt = p.name;
        let info = document.createElement("div");
        info.className = "product-info";
        let h = document.createElement("h3"); h.textContent = p.name;
        let d = document.createElement("p"); d.textContent = p.description || "اختيار أنيق من بريتون";
        let price = document.createElement("div"); price.className = "price"; price.textContent = money(p.price);
        let btn = document.createElement("button"); btn.className = "primary"; btn.textContent = "أضف إلى السلة";
        btn.onclick = () => addCart(p);
        info.append(h, d, price, btn);
        card.append(img, info);
        grid.append(card);
    });
}

function saveCart() {
    localStorage.setItem("britton_cart", JSON.stringify(cart));
    let count = cart.reduce((s, x) => s + x.qty, 0);
    if ($("cartCount")) $("cartCount").textContent = count;
    renderCart();
}

function addCart(p) {
    let x = cart.find(i => i.id === p.$id);
    if (x) x.qty++;
    else cart.push({ id: p.$id, name: p.name, price: Number(p.price), qty: 1 });
    saveCart();
    toast("تمت إضافة المنتج إلى السلة");
}

function renderCart() {
    // تحديث السلة (سواء كانت في صفحة منبثقة أو صفحة مستقلة)
    let box = $("cartItems") || $("cartItemsPage");
    let totalBox = $("cartTotal") || $("cartTotalPage");
    if (!box) return;

    box.innerHTML = "";
    cart.forEach(x => {
        let row = document.createElement("div");
        row.className = "cart-row";
        let name = document.createElement("span"); name.textContent = `${x.name} × ${x.qty}`;
        let side = document.createElement("span"); side.textContent = money(x.price * x.qty);
        let del = document.createElement("button"); del.textContent = "حذف";
        del.onclick = () => { cart = cart.filter(y => y.id !== x.id); saveCart(); };
        row.append(name, side, del);
        box.append(row);
    });
    if (totalBox) totalBox.textContent = money(cart.reduce((s, x) => s + x.price * x.qty, 0));
}

// ==========================================
// 🚀 نظام التبويبات (الشريط السفلي) - تمت الإضافة
// ==========================================
function initTabs() {
    const navBtns = document.querySelectorAll('.nav-btn');
    const pages = document.querySelectorAll('.page-view');

    navBtns.forEach(btn => {
        btn.onclick = (e) => {
            e.preventDefault();
            // إزالة التفعيل من الكل
            navBtns.forEach(b => b.classList.remove('active'));
            pages.forEach(p => p.classList.remove('active'));

            // تفعيل الزر والصفحة المطلوبة
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            const targetPage = document.getElementById(targetId);
            if (targetPage) targetPage.classList.add('active');
            
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
    });
}

// ==========================================
// أحداث السلة والدفع
// ==========================================
if ($("cartBtn")) $("cartBtn").onclick = () => { document.querySelector('.nav-btn[data-target="page-cart"]').click(); };
if ($("closeCart")) $("closeCart").onclick = () => { document.querySelector('.nav-btn[data-target="page-home"]').click(); };

if ($("searchBtn")) $("searchBtn").onclick = () => { $("searchPanel").classList.toggle("hidden"); $("searchInput").focus(); };
if ($("searchInput")) $("searchInput").oninput = renderProducts;
if ($("categoryFilter")) $("categoryFilter").onchange = renderProducts;

// زر الانتقال لصفحة الفاتورة
const goCheckout = (e) => {
    if (e) e.preventDefault();
    if (!cart.length) return toast("السلة فارغة");
    document.querySelector('.nav-btn[data-target="page-checkout"]')?.click();
    // إذا لم يكن هناك زر في الشريط السفلي للفاتورة، سنظهرها يدوياً
    document.querySelectorAll('.page-view').forEach(p => p.classList.remove('active'));
    if($("page-checkout")) $("page-checkout").classList.add('active');
};
if ($("checkoutBtn")) $("checkoutBtn").onclick = goCheckout;
if ($("checkoutBtnPage")) $("checkoutBtnPage").onclick = goCheckout;

if ($("checkoutForm")) {
    $("checkoutForm").onsubmit = async e => {
        e.preventDefault();
        if (!configured()) return toast("أكمل إعداد Appwrite أولاً");
        let f = new FormData(e.target), total = cart.reduce((s, x) => s + x.price * x.qty, 0);
        let order = {
            customerName: f.get("name"), phone: f.get("phone"), city: f.get("city"),
            district: f.get("district"), nationalAddress: f.get("nationalAddress"),
            address: f.get("address"), items: JSON.stringify(cart), total,
            status: "جديد", createdAt: new Date().toISOString()
        };
        try {
            let saved = await db.createDocument(C.databaseId, C.ordersCollectionId, ID.unique(), order);
            $("orderResult").innerHTML = `<p>تم تسجيل طلبك. رقم الفاتورة: <b>${saved.$id}</b></p><button class="primary wide" id="printInvoice">طباعة الفاتورة</button>`;
            $("printInvoice").onclick = () => window.print();
            cart = []; saveCart(); e.target.reset(); toast("تم تسجيل الطلب");
        } catch (err) {
            console.error(err); toast("تعذر حفظ الطلب. تحقق من إعدادات Appwrite");
        }
    };
}

async function init() {
    if ($("year")) $("year").textContent = new Date().getFullYear();
    saveCart();
    initTabs(); // تشغيل نظام التبويب عند تحميل الصفحة

    if (!configured()) {
        if ($("productGrid")) $("productGrid").innerHTML = '<p class="muted">المتجر جاهز للربط. أضف بيانات Appwrite.</p>';
        return;
    }
    
    [products, categories] = await Promise.all([list(C.productsCollectionId), list(C.categoriesCollectionId)]);
    renderCategories();
    renderProducts();
}

init();
