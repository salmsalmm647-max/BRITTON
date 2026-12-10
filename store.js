import { Client, Databases, Storage, ID, Query } from "https://cdn.jsdelivr.net/npm/appwrite@16.1.0/+esm";
import { APPWRITE_CONFIG as C } from "./appwrite-config.js";
const client = new Client().setEndpoint(C.endpoint).setProject(C.projectId);
const db = new Databases(client), storage = new Storage(client);
const $ = id => document.getElementById(id);
const money = n => `${Number(n||0).toLocaleString("ar-SA")} ر.س`;
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let products=[], categories=[], cart=readCart(), activeCategory="";
function readCart(){try{return JSON.parse(localStorage.getItem("britton_cart")||"[]")}catch{return []}}
function saveCart(){localStorage.setItem("britton_cart",JSON.stringify(cart));renderCart()}
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2300)}
function imageFor(p){if(p.imageUrl)return p.imageUrl;if(p.imageFileId){try{return storage.getFileView(C.storageBucketId,p.imageFileId).toString()}catch{}}return ""}
async function loadData(){
  $("categoryGrid").innerHTML='<p class="empty">جارٍ تحميل الأقسام…</p>';
  $("productGrid").innerHTML='<p class="empty">جارٍ تحميل المنتجات…</p>';
  const results=await Promise.allSettled([
    db.listDocuments(C.databaseId,C.categoriesCollectionId,[Query.limit(100)]),
    db.listDocuments(C.databaseId,C.productsCollectionId,[Query.limit(100)])
  ]);
  if(results[0].status==="fulfilled") categories=results[0].value.documents;
  else {$("categoryGrid").innerHTML='<p class="empty">تعذر تحميل الأقسام. تحقق من صلاحية القراءة في Appwrite.</p>';console.error("categories",results[0].reason)}
  if(results[1].status==="fulfilled") products=results[1].value.documents;
  else {$("productGrid").innerHTML='<p class="empty">تعذر تحميل المنتجات. تحقق من صلاحية القراءة في Appwrite.</p>';console.error("products",results[1].reason)}
  renderCategories();renderProducts();
}
function renderCategories(){
  $("categoryGrid").innerHTML=categories.length?categories.map(c=>`<button class="category-card" data-cat="${esc(c.name)}">${c.imageUrl?`<img src="${esc(c.imageUrl)}" alt="">`:""}<b>${esc(c.name)}</b></button>`).join(""):'<p class="empty">لا توجد أقسام منشورة حالياً.</p>';
  $("categoryFilter").innerHTML='<option value="">كل الأقسام</option>'+categories.map(c=>`<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
  document.querySelectorAll(".category-card").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;$("categoryFilter").value=activeCategory;$("productsTitle").textContent=activeCategory;renderProducts();location.hash="products"});
}
function renderProducts(){
  const term=$("searchInput").value.trim().toLowerCase(),cat=$("categoryFilter").value||activeCategory;
  const list=products.filter(p=>(p.active!==false)&&(!cat||p.category===cat)&&(!term||`${p.name} ${p.description||""}`.toLowerCase().includes(term)));
  $("productGrid").innerHTML=list.length?list.map(p=>{const im=imageFor(p);return `<article class="product-card"><div class="product-image">${im?`<img src="${esc(im)}" alt="${esc(p.name)}" loading="lazy">`:"<span>BRITTON</span>"}</div><div class="product-info"><h3>${esc(p.name)}</h3><p>${esc(p.description||"")}</p><div class="price-row"><div><span class="price">${money(p.price)}</span>${p.oldPrice?`<span class="old-price">${money(p.oldPrice)}</span>`:""}</div><button class="add-btn" data-add="${esc(p.$id)}">أضف للسلة</button></div></div></article>`}).join(""):'<p class="empty">لا توجد منتجات مطابقة حالياً.</p>';
  document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>addToCart(b.dataset.add));
}
function addToCart(id){const p=products.find(x=>x.$id===id);if(!p)return;const item=cart.find(x=>x.id===id);if(item)item.qty++;else cart.push({id,name:p.name,price:Number(p.price),image:imageFor(p),qty:1});saveCart();toast("تمت إضافة المنتج إلى السلة")}
function renderCart(){
  const count=cart.reduce((s,x)=>s+x.qty,0),total=cart.reduce((s,x)=>s+x.price*x.qty,0);
  $("cartCount").textContent=count;$("mobileCartCount").textContent=count;$("cartTotal").textContent=money(total);
  $("cartItems").innerHTML=cart.length?cart.map(x=>`<div class="cart-line"><img src="${esc(x.image||"")}" alt=""><div><b>${esc(x.name)}</b><small>${money(x.price)}</small></div><div class="qty-controls"><button data-dec="${esc(x.id)}">−</button><span>${x.qty}</span><button data-inc="${esc(x.id)}">+</button></div></div>`).join(""):'<p class="empty">السلة فارغة</p>';
  document.querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>changeQty(b.dataset.inc,1));
  document.querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>changeQty(b.dataset.dec,-1));
}
function changeQty(id,n){const x=cart.find(v=>v.id===id);if(!x)return;x.qty+=n;if(x.qty<=0)cart=cart.filter(v=>v.id!==id);saveCart()}
function openCart(){$("cartDrawer").classList.add("open");$("drawerBackdrop").classList.add("show")}
function closeCart(){$("cartDrawer").classList.remove("open");$("drawerBackdrop").classList.remove("show")}
$("cartBtn").onclick=openCart;$("mobileCart").onclick=openCart;$("closeCart").onclick=closeCart;$("drawerBackdrop").onclick=closeCart;
$("searchBtn").onclick=()=>{$("searchInput").focus();location.hash="products"};
$("searchInput").oninput=renderProducts;$("categoryFilter").onchange=()=>{activeCategory="";$("productsTitle").textContent=$("categoryFilter").value||"منتجات بريتون";renderProducts()};
$("checkoutBtn").onclick=()=>{if(!cart.length){toast("السلة فارغة");return}closeCart();$("checkoutModal").classList.add("show")};
$("closeCheckout").onclick=()=>$("checkoutModal").classList.remove("show");
$("checkoutModal").addEventListener("click",e=>{if(e.target===$("checkoutModal"))$("checkoutModal").classList.remove("show")});
$("checkoutForm").onsubmit=async e=>{
  e.preventDefault();if(!cart.length)return;
  const f=new FormData(e.target),items=cart.map(x=>({productId:x.id,name:x.name,price:x.price,qty:x.qty}));
  const data={customerName:String(f.get("customerName")).trim(),phone:String(f.get("phone")).trim(),city:String(f.get("city")).trim(),district:String(f.get("district")).trim(),nationalAddress:String(f.get("nationalAddress")||"").trim(),address:String(f.get("address")).trim(),items:JSON.stringify(items),total:cart.reduce((s,x)=>s+x.price*x.qty,0),status:"جديد",createdAt:new Date().toISOString()};
  $("orderResult").textContent="جارٍ إرسال الطلب…";
  try{await db.createDocument(C.databaseId,C.ordersCollectionId,ID.unique(),data);cart=[];saveCart();e.target.reset();$("orderResult").textContent="تم تسجيل طلبك بنجاح. سيتواصل معك المتجر لتأكيد التفاصيل.";toast("تم استلام الطلب")}
  catch(err){console.error(err);$("orderResult").textContent="تعذر حفظ الطلب. تحقق من صلاحية إنشاء المستندات وخصائص مجموعة الطلبات في Appwrite."}
};
$("year").textContent=new Date().getFullYear();
renderCart();loadData();
