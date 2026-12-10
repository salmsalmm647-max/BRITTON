import { Client, Account, Databases, Storage, ID, Query } from "https://cdn.jsdelivr.net/npm/appwrite@16.1.0/+esm";
import { APPWRITE_CONFIG as C } from "./appwrite-config.js";
const client=new Client().setEndpoint(C.endpoint).setProject(C.projectId);
const account=new Account(client),db=new Databases(client),storage=new Storage(client);
const $=id=>document.getElementById(id);
let products=[],categories=[],orders=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>`${Number(n||0).toLocaleString("ar-SA")} ر.س`;
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2400)}
function setMessage(id,s){$(id).textContent=s}
function imageUrl(id){if(!id)return"";return storage.getFileView(C.storageBucketId,id).toString()}
async function upload(file){if(!file)return null;const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");return storage.createFile(C.storageBucketId,ID.unique(),file)}
async function deleteImage(id){if(!id)return;try{await storage.deleteFile(C.storageBucketId,id)}catch(e){console.warn("تعذر حذف الصورة القديمة",e)}}
function showTab(name){document.querySelectorAll("[id^='tab-']").forEach(x=>x.classList.toggle("hidden",x.id!=="tab-"+name));document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x.dataset.tab===name));}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
async function list(collection){return db.listDocuments(C.databaseId,collection,[Query.limit(100)])}
async function refreshAll(){
  const res=await Promise.allSettled([list(C.productsCollectionId),list(C.categoriesCollectionId),list(C.ordersCollectionId)]);
  products=res[0].status==="fulfilled"?res[0].value.documents:[];
  categories=res[1].status==="fulfilled"?res[1].value.documents:[];
  orders=res[2].status==="fulfilled"?res[2].value.documents:[];
  renderProducts();renderCategories();renderOrders();renderStats();
  return res;
}
function renderStats(){$("statProducts").textContent=products.length;$("statCategories").textContent=categories.length;$("statOrders").textContent=orders.length;$("statRevenue").textContent=money(orders.reduce((s,o)=>s+Number(o.total||0),0))}
function fillCategorySelect(selected=""){$("productCategory").innerHTML=categories.map(c=>`<option value="${esc(c.name)}" ${c.name===selected?"selected":""}>${esc(c.name)}</option>`).join("")}
function renderProducts(){
 fillCategorySelect();
 $("productList").innerHTML=products.length?products.map(p=>`<div class="record">${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="">`:""}<div class="record-main"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${money(p.price)} · ${p.active===false?"مخفي":"ظاهر"}</small></div><div class="record-actions"><button class="btn" data-edit-product="${esc(p.$id)}">تعديل</button><button class="btn danger" data-delete-product="${esc(p.$id)}">حذف</button></div></div>`).join(""):'<p class="muted">لا توجد منتجات بعد.</p>';
 document.querySelectorAll("[data-edit-product]").forEach(b=>b.onclick=()=>editProduct(b.dataset.editProduct));
 document.querySelectorAll("[data-delete-product]").forEach(b=>b.onclick=()=>removeProduct(b.dataset.deleteProduct));
}
function editProduct(id){const p=products.find(x=>x.$id===id);if(!p)return;const f=$("productForm");f.elements.id.value=p.$id;f.elements.name.value=p.name||"";f.elements.category.value=p.category||"";f.elements.price.value=p.price||"";f.elements.oldPrice.value=p.oldPrice||"";f.elements.description.value=p.description||"";f.elements.active.checked=p.active!==false;setMessage("productMessage","تعديل المنتج: "+p.name);window.scrollTo({top:0,behavior:"smooth"})}
async function removeProduct(id){if(!confirm("هل تريد حذف هذا المنتج؟"))return;try{const p=products.find(x=>x.$id===id);await db.deleteDocument(C.databaseId,C.productsCollectionId,id);if(p?.imageFileId)await deleteImage(p.imageFileId);await refreshAll();toast("تم حذف المنتج")}catch(e){toast("تعذر الحذف: "+e.message)}}
$("productForm").onsubmit=async e=>{e.preventDefault();const f=e.target,id=f.elements.id.value,old=products.find(p=>p.$id===id);const submit=f.querySelector('[type="submit"]');submit.disabled=true;setMessage("productMessage","جارٍ الحفظ…");try{
 let file=null;if(f.elements.image.files[0])file=await upload(f.elements.image.files[0]);
 const data={name:f.elements.name.value.trim(),category:f.elements.category.value,price:Number(f.elements.price.value),oldPrice:Number(f.elements.oldPrice.value||0),description:f.elements.description.value.trim(),active:f.elements.active.checked,updatedAt:new Date().toISOString()};
 if(file){data.imageFileId=file.$id;data.imageUrl=imageUrl(file.$id)}
 if(id)await db.updateDocument(C.databaseId,C.productsCollectionId,id,data);else await db.createDocument(C.databaseId,C.productsCollectionId,ID.unique(),data);
 if(file&&old?.imageFileId)await deleteImage(old.imageFileId);
 f.reset();f.elements.id.value="";await refreshAll();setMessage("productMessage","تم حفظ المنتج بنجاح.");
 }catch(err){console.error(err);setMessage("productMessage","فشل الحفظ: "+err.message+" — تحقق من خصائص مجموعة المنتجات وصلاحيات الكتابة.")}finally{submit.disabled=false}};
$("resetProduct").onclick=()=>{setTimeout(()=>{ $("productForm").elements.id.value="";setMessage("productMessage","")},0)};
function renderCategories(){
 $("categoryList").innerHTML=categories.length?categories.map(c=>`<div class="record">${c.imageUrl?`<img src="${esc(c.imageUrl)}" alt="">`:""}<div class="record-main"><b>${esc(c.name)}</b></div><div class="record-actions"><button class="btn" data-edit-category="${esc(c.$id)}">تعديل</button><button class="btn danger" data-delete-category="${esc(c.$id)}">حذف</button></div></div>`).join(""):'<p class="muted">لا توجد أقسام بعد.</p>';
 document.querySelectorAll("[data-edit-category]").forEach(b=>b.onclick=()=>{const c=categories.find(x=>x.$id===b.dataset.editCategory);$("categoryForm").elements.id.value=c.$id;$("categoryForm").elements.name.value=c.name||"";setMessage("categoryMessage","تعديل القسم: "+c.name)});
 document.querySelectorAll("[data-delete-category]").forEach(b=>b.onclick=()=>removeCategory(b.dataset.deleteCategory));
 fillCategorySelect();
}
$("categoryForm").onsubmit=async e=>{e.preventDefault();const f=e.target,id=f.elements.id.value,old=categories.find(c=>c.$id===id);try{let file=null;if(f.elements.image.files[0])file=await upload(f.elements.image.files[0]);const data={name:f.elements.name.value.trim()};if(file){data.imageFileId=file.$id;data.imageUrl=imageUrl(file.$id)}if(id)await db.updateDocument(C.databaseId,C.categoriesCollectionId,id,data);else await db.createDocument(C.databaseId,C.categoriesCollectionId,ID.unique(),data);if(file&&old?.imageFileId)await deleteImage(old.imageFileId);f.reset();f.elements.id.value="";await refreshAll();setMessage("categoryMessage","تم حفظ القسم.")}catch(err){setMessage("categoryMessage","فشل الحفظ: "+err.message+" — تحقق من خصائص مجموعة الأقسام.")}};
async function removeCategory(id){if(!confirm("حذف القسم؟ لن نحذف المنتجات المرتبطة به تلقائياً."))return;try{const c=categories.find(x=>x.$id===id);await db.deleteDocument(C.databaseId,C.categoriesCollectionId,id);if(c?.imageFileId)await deleteImage(c.imageFileId);await refreshAll();toast("تم حذف القسم")}catch(e){toast("تعذر الحذف: "+e.message)}}
function parseItems(value){if(Array.isArray(value))return value;try{return JSON.parse(value||"[]")}catch{return []}}
function renderOrders(){
 $("orderList").innerHTML=orders.length?orders.slice().sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).map(o=>`<div class="record"><div class="record-main"><b>طلب ${esc(o.$id)}</b><small>${esc(o.customerName)} · ${esc(o.phone)} · ${esc(o.city)} / ${esc(o.district)}<br>${parseItems(o.items).map(x=>`${esc(x.name)} × ${x.qty}`).join("، ")}<br>الإجمالي: ${money(o.total)} · ${esc(o.createdAt||"")}</small></div><div class="record-actions"><select data-status="${esc(o.$id)}"><option ${o.status==="جديد"?"selected":""}>جديد</option><option ${o.status==="قيد التجهيز"?"selected":""}>قيد التجهيز</option><option ${o.status==="تم الشحن"?"selected":""}>تم الشحن</option><option ${o.status==="مكتمل"?"selected":""}>مكتمل</option><option ${o.status==="ملغي"?"selected":""}>ملغي</option></select></div></div>`).join(""):'<p class="muted">لا توجد طلبات حالياً.</p>';
 document.querySelectorAll("[data-status]").forEach(s=>s.onchange=async()=>{try{await db.updateDocument(C.databaseId,C.ordersCollectionId,s.dataset.status,{status:s.value});toast("تم تحديث حالة الطلب")}catch(e){toast("تعذر تحديث الطلب: "+e.message)}});
}
async function diagnostics(){
 $("diagnostics").innerHTML='<p class="muted">جارٍ الفحص…</p>';
 const names=[["المنتجات",C.productsCollectionId],["الأقسام",C.categoriesCollectionId],["الطلبات",C.ordersCollectionId]];
 const results=await Promise.allSettled(names.map(x=>list(x[1])));
 $("diagnostics").innerHTML=results.map((r,i)=>`<div class="record"><div class="record-main"><b>${names[i][0]}</b><small>${r.status==="fulfilled"?"نجح الاتصال — "+r.value.total+" مستند":"فشل — "+esc(r.reason?.message||"خطأ غير معروف")}</small></div><b style="color:${r.status==="fulfilled"?"#8bd6aa":"#ff9bb6"}">${r.status==="fulfilled"?"ناجح":"فشل"}</b></div>`).join("");
}
$("runDiagnostics").onclick=diagnostics;$("refreshOrders").onclick=async()=>{await refreshAll();toast("تم تحديث البيانات")};
$("loginForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);setMessage("loginMessage","جارٍ تسجيل الدخول…");try{await account.createEmailPasswordSession(String(f.get("email")),String(f.get("password")));await enterDashboard()}catch(err){setMessage("loginMessage","تعذر تسجيل الدخول: "+err.message)}};
async function enterDashboard(){ $("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");$("connection").textContent="تم تسجيل الدخول";const res=await refreshAll();$("connection").textContent="جلسة Appwrite نشطة";if(res.some(x=>x.status==="rejected")){showTab("diagnostics");await diagnostics()}}
$("logoutBtn").onclick=async()=>{try{await account.deleteSession("current")}catch(e){}$("dashboard").classList.add("hidden");$("loginPanel").classList.remove("hidden");$("logoutBtn").classList.add("hidden");$("connection").textContent="تم تسجيل الخروج"}; 
try{await account.get();await enterDashboard()}catch(e){/* المستخدم غير مسجل الدخول */$("connection").textContent="بانتظار تسجيل الدخول"}
