/**
 * LÓGICA PRINCIPAL DEL CATÁLOGO Y PANEL DE ADMINISTRACIÓN
 */

// Cuentas de demostración (En producción con Firebase/Supabase esto se valida en el servidor)
const DEMO_ADMINS = [
  { email: "admin1@tienda.com", pass: "Admin2026*" },
  { email: "admin2@tienda.com", pass: "Tienda2026*" }
];

// Datos iniciales de ejemplo (solo se usan si aún no hay datos guardados)
const INITIAL_SECTIONS = ["Piñatería y Globos", "Capilar", "Papelería"];

const INITIAL_PRODUCTS = [
  {
    id: "prod-1",
    name: "Globo Sempertex R-9 x 50 unidades",
    price: 18500,
    category: "Piñatería y Globos",
    images: [
      "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=700&q=80",
      "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=700&q=80",
      "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=700&q=80"
    ],
    variants: [
      { name: "Surtido Pastel", color: "#f9a8d4", imageIndex: 0 },
      { name: "Dorado Festivo", color: "#eab308", imageIndex: 1 },
      { name: "Blanco Almendra", color: "#f5f5f4", imageIndex: 2 }
    ]
  },
  {
    id: "prod-2",
    name: "Mascarilla Matizante Prokpil 300ml",
    price: 28000,
    category: "Capilar",
    images: [
      "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?auto=format&fit=crop&w=700&q=80",
      "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=700&q=80"
    ],
    variants: [
      { name: "Rojo Intenso", color: "#dc2626", imageIndex: 0 },
      { name: "Perla / Plata", color: "#cbd5e1", imageIndex: 1 }
    ]
  },
  {
    id: "prod-3",
    name: "Resma Papel Opalina Blanca x 100",
    price: 22000,
    category: "Papelería",
    images: [
      "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?auto=format&fit=crop&w=700&q=80"
    ],
    variants: []
  }
];

// Estado global de la aplicación
let sections = JSON.parse(localStorage.getItem("catalogo_sections")) || [...INITIAL_SECTIONS];
let products = JSON.parse(localStorage.getItem("catalogo_products")) || [...INITIAL_PRODUCTS];
let activeSection = "Todas";
let searchQuery = "";
let currentAdmin = JSON.parse(sessionStorage.getItem("catalogo_admin")) || null;

// Estado temporal del formulario de producto
let formImages = [];
let formVariants = [];

// Formateador de moneda COP
function formatCOP(value) {
  return "$ " + Number(value).toLocaleString("es-CO") + " COP";
}

function saveToStorage() {
  localStorage.setItem("catalogo_sections", JSON.stringify(sections));
  localStorage.setItem("catalogo_products", JSON.stringify(products));
}

// ==========================================
// RENDERIZADO DEL CATÁLOGO Y SECCIONES
// ==========================================
function renderSections() {
  const container = document.getElementById("category-filters");
  const allTabs = ["Todas", ...sections];

  container.innerHTML = allTabs.map(sec => {
    const isActive = activeSection === sec;
    return `
      <button
        onclick="selectSection('${sec.replace(/'/g, "\'")}')"
        class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition ${
          isActive
            ? "bg-slate-900 text-white shadow-xs"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
        }">
        ${sec}
      </button>
    `;
  }).join("");
}

function selectSection(sec) {
  activeSection = sec;
  renderSections();
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("products-grid");
  const emptyState = document.getElementById("empty-state");

  const filtered = products.filter(p => {
    const matchSec = activeSection === "Todas" || p.category === activeSection;
    const q = searchQuery.toLowerCase();
    const matchName = p.name.toLowerCase().includes(q);
    const matchVariant = (p.variants || []).some(v => v.name.toLowerCase().includes(q));
    return matchSec && (matchName || matchVariant);
  });

  if (filtered.length === 0) {
    grid.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  grid.innerHTML = filtered.map(p => {
    const mainImg = p.images && p.images.length > 0
      ? p.images[0]
      : "https://via.placeholder.com/400x400?text=Sin+Imagen";

    const variantsDots = (p.variants && p.variants.length > 0)
      ? `<div class="flex items-center gap-1.5 mt-2.5">
          ${p.variants.slice(0, 6).map(v => `
            <span class="w-3.5 h-3.5 rounded-full border border-slate-300 inline-block" style="background-color:${v.color}" title="${v.name}"></span>
          `).join("")}
          ${p.variants.length > 6 ? `<span class="text-[11px] text-slate-400">+${p.variants.length - 6}</span>` : ""}
         </div>`
      : "";

    const adminControls = currentAdmin
      ? `<div class="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-slate-100" onclick="event.stopPropagation()">
          <button onclick="openEditProduct('${p.id}')" class="text-xs font-semibold py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
            Editar
          </button>
          <button onclick="deleteProduct('${p.id}')" class="text-xs font-semibold py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition">
            Eliminar
          </button>
         </div>`
      : "";

    return `
      <article onclick="openDetailModal('${p.id}')" class="product-card bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md cursor-pointer flex flex-col justify-between">
        <div>
          <div class="aspect-square bg-slate-100 overflow-hidden">
            <img src="${mainImg}" alt="${p.name}" loading="lazy" class="w-full h-full object-cover" />
          </div>
          <div class="p-4">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">${p.category}</span>
            <h3 class="text-base font-semibold text-slate-900 mt-1 line-clamp-2">${p.name}</h3>
            <p class="text-lg font-bold text-slate-900 mt-2">${formatCOP(p.price)}</p>
            ${variantsDots}
          </div>
        </div>
        ${adminControls ? `<div class="px-4 pb-4">${adminControls}</div>` : ""}
      </article>
    `;
  }).join("");
}

// ==========================================
// VISTA DETALLADA Y SINCRONIZACIÓN TONO <-> FOTO
// ==========================================
let activeDetailProduct = null;
let activeDetailImageIndex = 0;
let activeDetailVariantIndex = -1;

function openDetailModal(productId) {
  const product = products.find(p => p.id === productId);
  if (!product) return;

  activeDetailProduct = product;
  activeDetailImageIndex = 0;
  activeDetailVariantIndex = (product.variants && product.variants.length > 0) ? 0 : -1;

  if (activeDetailVariantIndex >= 0 && typeof product.variants[0].imageIndex === "number") {
    activeDetailImageIndex = product.variants[0].imageIndex;
  }

  document.getElementById("detail-category").textContent = product.category;
  document.getElementById("detail-name").textContent = product.name;
  document.getElementById("detail-price").textContent = formatCOP(product.price);

  updateDetailGalleryAndVariants();

  const modal = document.getElementById("detail-modal");
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

function updateDetailGalleryAndVariants() {
  const p = activeDetailProduct;
  const images = p.images && p.images.length ? p.images : ["https://via.placeholder.com/400x400?text=Sin+Imagen"];
  const safeImgIdx = Math.min(activeDetailImageIndex, images.length - 1);

  document.getElementById("detail-main-img").src = images[safeImgIdx];

  // Miniaturas
  const thumbsContainer = document.getElementById("detail-thumbnails");
  thumbsContainer.innerHTML = images.map((img, idx) => `
    <button type="button" onclick="selectDetailImage(${idx})"
      class="w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
        idx === safeImgIdx ? "border-indigo-600 ring-2 ring-indigo-200" : "border-transparent opacity-70 hover:opacity-100"
      }">
      <img src="${img}" class="w-full h-full object-cover" />
    </button>
  `).join("");

  // Variantes / Tonos
  const variantsWrapper = document.getElementById("detail-variants-wrapper");
  const variantsList = document.getElementById("detail-variants-list");
  const variantNameLabel = document.getElementById("detail-selected-variant-name");

  if (p.variants && p.variants.length > 0) {
    variantsWrapper.classList.remove("hidden");
    const currentVar = p.variants[activeDetailVariantIndex] || p.variants[0];
    variantNameLabel.textContent = currentVar.name;

    variantsList.innerHTML = p.variants.map((v, idx) => `
      <button type="button" onclick="selectDetailVariant(${idx})"
        class="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
          idx === activeDetailVariantIndex
            ? "border-indigo-600 bg-indigo-50 text-indigo-900 font-semibold"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
        }">
        <span class="w-3.5 h-3.5 rounded-full border border-slate-300" style="background-color:${v.color}"></span>
        ${v.name}
      </button>
    `).join("");
  } else {
    variantsWrapper.classList.add("hidden");
  }

  // Enlace dinámico WhatsApp
  let message = `Hola, me interesa este producto de ${STORE_CONFIG.STORE_NAME}:\n\n*Producto:* ${p.name}\n`;
  if (p.variants && p.variants.length > 0 && activeDetailVariantIndex >= 0) {
    message += `*Tono / Variante:* ${p.variants[activeDetailVariantIndex].name}\n`;
  }
  message += `*Precio:* ${formatCOP(p.price)}\n\n¿Está disponible?`;

  const waUrl = `https://wa.me/${STORE_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  document.getElementById("detail-whatsapp-btn").href = waUrl;
}

function selectDetailVariant(variantIdx) {
  activeDetailVariantIndex = variantIdx;
  const variant = activeDetailProduct.variants[variantIdx];
  if (variant && typeof variant.imageIndex === "number" && activeDetailProduct.images[variant.imageIndex]) {
    activeDetailImageIndex = variant.imageIndex;
  }
  updateDetailGalleryAndVariants();
}

function selectDetailImage(imgIdx) {
  activeDetailImageIndex = imgIdx;
  if (activeDetailProduct.variants && activeDetailProduct.variants.length > 0) {
    const linkedVariantIdx = activeDetailProduct.variants.findIndex(v => v.imageIndex === imgIdx);
    if (linkedVariantIdx !== -1) {
      activeDetailVariantIndex = linkedVariantIdx;
    }
  }
  updateDetailGalleryAndVariants();
}

// ==========================================
// AUTENTICACIÓN ADMINISTRATIVA
// ==========================================
function syncAdminUI() {
  const adminBar = document.getElementById("admin-bar");
  const emailBadge = document.getElementById("admin-email-badge");

  if (currentAdmin) {
    adminBar.classList.remove("hidden");
    emailBadge.textContent = currentAdmin.email;
  } else {
    adminBar.classList.add("hidden");
  }
  renderProducts();
}

document.getElementById("login-form").addEventListener("submit", e => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const pass = document.getElementById("login-password").value;
  const errorEl = document.getElementById("login-error");

  const valid = DEMO_ADMINS.find(a => a.email.toLowerCase() === email && a.pass === pass);
  if (!valid) {
    errorEl.textContent = "Credenciales incorrectas o cuenta no autorizada.";
    errorEl.classList.remove("hidden");
    return;
  }

  errorEl.classList.add("hidden");
  currentAdmin = { email: valid.email };
  sessionStorage.setItem("catalogo_admin", JSON.stringify(currentAdmin));
  closeModal("login-modal");
  syncAdminUI();
});

document.getElementById("btn-logout").addEventListener("click", () => {
  currentAdmin = null;
  sessionStorage.removeItem("catalogo_admin");
  syncAdminUI();
});

// ==========================================
// GESTIÓN DE PRODUCTOS Y SECCIONES (ADMIN)
// ==========================================
function populateCategorySelect(selectedCat = "") {
  const select = document.getElementById("product-category");
  select.innerHTML = sections.map(s => `
    <option value="${s}" ${s === selectedCat ? "selected" : ""}>${s}</option>
  `).join("");
}

function renderFormImages() {
  const container = document.getElementById("form-images-preview");
  container.innerHTML = formImages.map((img, idx) => `
    <div class="relative aspect-square rounded-lg overflow-hidden border border-slate-300 bg-white group">
      <img src="${img}" class="w-full h-full object-cover" />
      <span class="absolute top-1 left-1 bg-slate-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
        #${idx + 1}
      </span>
      <button type="button" onclick="removeFormImage(${idx})"
        class="absolute top-1 right-1 bg-red-600 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center opacity-90 hover:opacity-100">
        ×
      </button>
    </div>
  `).join("");
  renderFormVariants();
}

function removeFormImage(idx) {
  formImages.splice(idx, 1);
  renderFormImages();
}

function renderFormVariants() {
  const container = document.getElementById("form-variants-list");
  if (formVariants.length === 0) {
    container.innerHTML = `<p class="text-xs text-slate-400 italic">Sin variantes configuradas.</p>`;
    return;
  }

  container.innerHTML = formVariants.map((v, idx) => `
    <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white p-2 rounded-lg border border-slate-200">
      <input type="color" value="${v.color}" onchange="updateVariant(${idx}, 'color', this.value)"
             class="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" title="Color visual" />
      <input type="text" value="${v.name}" placeholder="Nombre del tono (ej. Blanco Almendra)"
             oninput="updateVariant(${idx}, 'name', this.value)"
             class="flex-1 min-w-[140px] px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs outline-none" />
      <select onchange="updateVariant(${idx}, 'imageIndex', Number(this.value))"
              class="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-slate-50 outline-none">
        ${formImages.length === 0
          ? `<option value="0">Sube fotos primero</option>`
          : formImages.map((_, imgIdx) => `
              <option value="${imgIdx}" ${v.imageIndex === imgIdx ? "selected" : ""}>Foto #${imgIdx + 1}</option>
            `).join("")
        }
      </select>
      <button type="button" onclick="removeFormVariant(${idx})" class="text-red-500 hover:text-red-700 px-2 text-sm font-bold">×</button>
    </div>
  `).join("");
}

function updateVariant(idx, field, val) {
  formVariants[idx][field] = val;
}

function removeFormVariant(idx) {
  formVariants.splice(idx, 1);
  renderFormVariants();
}

// Carga de archivos locales con compresión ligera para almacenamiento
document.getElementById("product-image-files").addEventListener("change", async e => {
  const files = Array.from(e.target.files);
  for (const file of files) {
    const dataUrl = await compressImage(file);
    formImages.push(dataUrl);
  }
  e.target.value = "";
  renderFormImages();
});

function compressImage(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 800;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById("btn-add-image-url").addEventListener("click", () => {
  const input = document.getElementById("product-image-url");
  const url = input.value.trim();
  if (!url) return;
  formImages.push(url);
  input.value = "";
  renderFormImages();
});

document.getElementById("btn-add-variant").addEventListener("click", () => {
  formVariants.push({ name: "", color: "#6366f1", imageIndex: 0 });
  renderFormVariants();
});

function openNewProductModal() {
  document.getElementById("product-modal-title").textContent = "Nuevo Producto";
  document.getElementById("product-id").value = "";
  document.getElementById("product-name").value = "";
  document.getElementById("product-price").value = "";
  populateCategorySelect(sections[0] || "");
  formImages = [];
  formVariants = [];
  renderFormImages();
  openModal("product-modal");
}

function openEditProduct(id) {
  const p = products.find(item => item.id === id);
  if (!p) return;
  document.getElementById("product-modal-title").textContent = "Editar Producto";
  document.getElementById("product-id").value = p.id;
  document.getElementById("product-name").value = p.name;
  document.getElementById("product-price").value = p.price;
  populateCategorySelect(p.category);
  formImages = [...(p.images || [])];
  formVariants = (p.variants || []).map(v => ({ ...v }));
  renderFormImages();
  openModal("product-modal");
}

function deleteProduct(id) {
  if (!confirm("¿Seguro que deseas eliminar este producto del catálogo?")) return;
  products = products.filter(p => p.id !== id);
  saveToStorage();
  renderProducts();
}

document.getElementById("product-form").addEventListener("submit", e => {
  e.preventDefault();
  if (formImages.length === 0) {
    alert("Por favor agrega al menos una imagen del producto.");
    return;
  }

  const id = document.getElementById("product-id").value;
  const name = document.getElementById("product-name").value.trim();
  const price = Number(document.getElementById("product-price").value);
  const category = document.getElementById("product-category").value;
  const cleanVariants = formVariants.filter(v => v.name.trim() !== "");

  if (id) {
    const idx = products.findIndex(p => p.id === id);
    if (idx !== -1) {
      products[idx] = { ...products[idx], name, price, category, images: [...formImages], variants: cleanVariants };
    }
  } else {
    products.unshift({
      id: "prod-" + Date.now(),
      name,
      price,
      category,
      images: [...formImages],
      variants: cleanVariants
    });
  }

  saveToStorage();
  closeModal("product-modal");
  renderProducts();
});

// Crear nueva sección
document.getElementById("section-form").addEventListener("submit", e => {
  e.preventDefault();
  const input = document.getElementById("new-section-name");
  const name = input.value.trim();
  if (!name) return;

  if (!sections.some(s => s.toLowerCase() === name.toLowerCase())) {
    sections.push(name);
    saveToStorage();
    renderSections();
    populateCategorySelect(name);
  }
  input.value = "";
  closeModal("section-modal");
});

// ==========================================
// UTILIDADES DE MODALES Y EVENTOS
// ==========================================
function openModal(id) {
  const el = document.getElementById(id);
  el.classList.remove("hidden");
  el.classList.add("flex");
}

function closeModal(id) {
  const el = document.getElementById(id);
  el.classList.add("hidden");
  el.classList.remove("flex");
}

document.getElementById("btn-footer-admin").addEventListener("click", () => {
  if (currentAdmin) return;
  openModal("login-modal");
});
document.getElementById("close-login-modal").addEventListener("click", () => closeModal("login-modal"));
document.getElementById("close-detail-modal").addEventListener("click", () => closeModal("detail-modal"));
document.getElementById("btn-open-product-modal").addEventListener("click", openNewProductModal);
document.getElementById("close-product-modal").addEventListener("click", () => closeModal("product-modal"));
document.getElementById("cancel-product-modal").addEventListener("click", () => closeModal("product-modal"));
document.getElementById("btn-open-section-modal").addEventListener("click", () => openModal("section-modal"));
document.getElementById("btn-inline-new-section").addEventListener("click", () => openModal("section-modal"));
document.getElementById("close-section-modal").addEventListener("click", () => closeModal("section-modal"));

document.getElementById("search-input").addEventListener("input", e => {
  searchQuery = e.target.value;
  renderProducts();
});

// Inicialización
if (window.location.hash === "#admin" && !currentAdmin) {
  openModal("login-modal");
}
renderSections();
syncAdminUI();
