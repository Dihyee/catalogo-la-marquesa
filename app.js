  // Inicializar Firebase
  firebase.initializeApp(STORE_CONFIG.FIREBASE_CONFIG);

  const auth = firebase.auth();
  const db = firebase.firestore();

  // Mantener la sesión solo en memoria; al recargar se solicitarán credenciales.
  auth.setPersistence(firebase.auth.Auth.Persistence.NONE)
    .then(() => {
      console.log("Persistencia de sesión configurada");
    })
    .catch((error) => {
      console.error("Error configurando la sesión:", error);
    });


// Aplicar nombre de la tienda en encabezado y footer
document.title = `${STORE_CONFIG.STORE_NAME} — Catálogo Digital`;
document.getElementById("store-title").textContent = STORE_CONFIG.STORE_NAME;
document.getElementById("footer-store-name").textContent = STORE_CONFIG.STORE_NAME;

// Estado global
let sections = [];
let products = [];
let activeSection = "Todas";
let searchQuery = "";
let currentAdmin = null;
let isUploadingImages = false;

// Estado temporal del formulario
let formImages = [];
let formVariants = [];

// Formateador de moneda COP
function formatCOP(value) {
  return "$ " + Number(value).toLocaleString("es-CO") + " COP";
}

// ==========================================
// ESCUCHA EN TIEMPO REAL DESDE FIRESTORE
// ==========================================
function initRealtimeListeners() {
  // Escuchar secciones ordenadas alfabéticamente
  db.collection("sections").orderBy("name").onSnapshot(
    snapshot => {
      sections = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      renderSections();
      populateCategorySelect();
    },
    err => {
      console.error("Error cargando secciones:", err);
    }
  );

  // Escuchar productos ordenados por fecha de creación (más recientes primero)
  db.collection("products").orderBy("createdAt", "desc").onSnapshot(
    snapshot => {
      products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      document.getElementById("loading-state").classList.add("hidden");
      document.getElementById("products-grid").classList.remove("hidden");
      renderProducts();
    },
    err => {
      console.error("Error cargando productos:", err);
      document.getElementById("loading-state").innerHTML =
        `<p class="text-red-500 text-sm">Error conectando con la base de datos. Revisa config.js y las reglas de Firestore.</p>`;
    }
  );
}

// ==========================================
// RENDERIZADO DE SECCIONES Y PRODUCTOS
// ==========================================
function renderSections() {
  const container = document.getElementById("category-filters");
  const sectionNames = sections.map(s => s.name);
  const allTabs = ["Todas", ...sectionNames];

  if (!allTabs.includes(activeSection)) {
    activeSection = "Todas";
  }

  container.innerHTML = `
    <button
      onclick="selectSection('Todas')"
      class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition ${
        activeSection === "Todas"
          ? "bg-slate-900 text-white shadow-xs"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }">
      Todas
    </button>
    ${sections.map(section => {
      const isActive = activeSection === section.name;
      return `
        <div class="inline-flex items-center gap-1">
          <button
            onclick="selectSection('${section.name.replace(/'/g, "\\'")}')"
            class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition ${
              isActive
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }">
            ${section.name}
          </button>
          ${currentAdmin ? `
            <button
              type="button"
              onclick="deleteSection('${section.id}')"
              aria-label="Eliminar sección ${section.name}"
              title="Eliminar sección"
              class="text-red-600 hover:text-red-700 text-sm font-bold px-1"
            >×</button>
          ` : ""}
        </div>
      `;
    }).join("")}
  `;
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
    const matchName = (p.name || "").toLowerCase().includes(q);
    const matchVariant = (p.variants || []).some(v => (v.name || "").toLowerCase().includes(q));
    return matchSec && (matchName || matchVariant);
  });

  // Ordenar productos
  const sortMode = document.getElementById("sort-products")?.value || "default";

  const sorted = [...filtered];

  if (sortMode === "price-asc") {
    sorted.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));

  } else if (sortMode === "price-desc") {
    sorted.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));

  } else if (sortMode === "name-asc") {
    sorted.sort((a, b) =>
      (a.name || "").localeCompare(b.name || "", "es", {
        sensitivity: "base"
      })
    );

  } else if (sortMode === "name-desc") {
    sorted.sort((a, b) =>
      (b.name || "").localeCompare(a.name || "", "es", {
        sensitivity: "base"
      })
    );
  }

  if (sorted.length === 0) {
    grid.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  grid.innerHTML = sorted.map(p => {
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

  const thumbsContainer = document.getElementById("detail-thumbnails");
  thumbsContainer.innerHTML = images.map((img, idx) => `
    <button type="button" onclick="selectDetailImage(${idx})"
      class="w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
        idx === safeImgIdx ? "border-indigo-600 ring-2 ring-indigo-200" : "border-transparent opacity-70 hover:opacity-100"
      }">
      <img src="${img}" class="w-full h-full object-cover" />
    </button>
  `).join("");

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

  let message = `Hola, me interesa este producto de *${STORE_CONFIG.STORE_NAME}*:\n\n*Producto:* ${p.name}\n`;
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
// AUTENTICACIÓN REAL CON FIREBASE AUTH
// ==========================================
auth.onAuthStateChanged(user => {
  currentAdmin = user;
  const adminBar = document.getElementById("admin-bar");
  const emailBadge = document.getElementById("admin-email-badge");

  if (user) {
    adminBar.classList.remove("hidden");
    emailBadge.textContent = user.email;
  } else {
    adminBar.classList.add("hidden");
  }
  renderSections();
  renderProducts();
});

document.getElementById("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const pass = document.getElementById("login-password").value;
  const errorEl = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit-btn");

  errorEl.classList.add("hidden");
  submitBtn.disabled = true;
  submitBtn.textContent = "Verificando...";

  try {
    await auth.signInWithEmailAndPassword(email, pass);
    document.getElementById("login-form").reset();
    closeModal("login-modal");
  } catch (err) {
    console.error("Error de login:", err);
    errorEl.textContent = "Correo o contraseña incorrectos, o dominio no autorizado en Firebase.";
    errorEl.classList.remove("hidden");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Ingresar al Panel";
  }
});

document.getElementById("btn-logout").addEventListener("click", async () => {
  await auth.signOut();
});

// ==========================================
// SUBIDA DIRECTA DE FOTOS A CLOUDINARY
// ==========================================
async function uploadToCloudinary(file) {
  const url = `https://api.cloudinary.com/v1_1/${STORE_CONFIG.CLOUDINARY_CLOUD_NAME}/image/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", STORE_CONFIG.CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(url, {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    throw new Error("Error subiendo imagen a Cloudinary");
  }

  const data = await response.json();
  // Optimización automática WebP y calidad automática de Cloudinary
  return data.secure_url.replace("/upload/", "/upload/f_auto,q_auto/");
}

document.getElementById("product-image-files").addEventListener("change", async e => {
  const files = Array.from(e.target.files);
  if (files.length === 0) return;

  const statusText = document.getElementById("upload-status-text");
  const saveBtn = document.getElementById("save-product-btn");

  isUploadingImages = true;
  saveBtn.disabled = true;
  statusText.classList.remove("hidden");

  try {
    for (let i = 0; i < files.length; i++) {
      statusText.textContent = `Subiendo foto ${i + 1} de ${files.length} a la nube...`;
      const secureUrl = await uploadToCloudinary(files[i]);
      formImages.push(secureUrl);
      renderFormImages();
    }
    statusText.textContent = "Fotos subidas correctamente.";
    setTimeout(() => statusText.classList.add("hidden"), 2500);
  } catch (err) {
    console.error(err);
    alert("Hubo un error subiendo las fotos. Verifica tu Cloud Name y Upload Preset Unsigned en config.js.");
    statusText.classList.add("hidden");
  } finally {
    isUploadingImages = false;
    saveBtn.disabled = false;
    e.target.value = "";
  }
});

// ==========================================
// CRUD DE PRODUCTOS Y SECCIONES EN FIRESTORE
// ==========================================
function populateCategorySelect(selectedCat = "") {
  const select = document.getElementById("product-category");
  if (sections.length === 0) {
    select.innerHTML = `<option value="">Crea primero una sección (+)</option>`;
    return;
  }
  select.innerHTML = sections.map(s => `
    <option value="${s.name}" ${s.name === selectedCat ? "selected" : ""}>${s.name}</option>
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
  populateCategorySelect(sections[0] ? sections[0].name : "");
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

async function deleteProduct(id) {
  if (!confirm("¿Seguro que deseas eliminar este producto del catálogo?")) return;
  try {
    await db.collection("products").doc(id).delete();
  } catch (err) {
    console.error(err);
    alert("No se pudo eliminar el producto. Verifica que tu sesión siga activa.");
  }
}

async function deleteSection(id) {
  if (!currentAdmin) return;

  const section = sections.find(item => item.id === id);
  if (!section) return;

  try {
    const productsInSection = await db.collection("products")
      .where("category", "==", section.name)
      .limit(1)
      .get();

    if (!productsInSection.empty) {
      alert(`No se puede eliminar "${section.name}" porque todavía tiene productos. Cambia esos productos a otra sección o elimínalos primero.`);
      return;
    }

    if (!confirm(`¿Seguro que deseas eliminar la sección "${section.name}"?`)) return;
    await db.collection("sections").doc(id).delete();
  } catch (err) {
    console.error(err);
    alert("No se pudo eliminar la sección. Verifica que tu sesión siga activa.");
  }
}

document.getElementById("product-form").addEventListener("submit", async e => {
  e.preventDefault();
  if (isUploadingImages) {
    alert("Espera a que terminen de subir las fotos.");
    return;
  }
  if (formImages.length === 0) {
    alert("Por favor agrega al menos una imagen del producto.");
    return;
  }

  const category = document.getElementById("product-category").value;
  if (!category) {
    alert("Por favor crea o selecciona una sección antes de guardar.");
    return;
  }

  const id = document.getElementById("product-id").value;
  const name = document.getElementById("product-name").value.trim();
  const price = Number(document.getElementById("product-price").value);
  const cleanVariants = formVariants.filter(v => v.name.trim() !== "");

  const saveBtn = document.getElementById("save-product-btn");
  saveBtn.disabled = true;
  saveBtn.textContent = "Guardando...";

  try {
    if (id) {
      await db.collection("products").doc(id).update({
        name,
        price,
        category,
        images: [...formImages],
        variants: cleanVariants,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    } else {
      await db.collection("products").add({
        name,
        price,
        category,
        images: [...formImages],
        variants: cleanVariants,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    closeModal("product-modal");
  } catch (err) {
    console.error(err);
    alert("Error al guardar el producto en la nube.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Guardar Producto";
  }
});

// Crear nueva sección en Firestore
document.getElementById("section-form").addEventListener("submit", async e => {
  e.preventDefault();
  const input = document.getElementById("new-section-name");
  const name = input.value.trim();
  if (!name) return;

  const btn = document.getElementById("save-section-btn");
  btn.disabled = true;

  try {
    const exists = sections.some(s => s.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      await db.collection("sections").add({
        name,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    input.value = "";
    closeModal("section-modal");
    setTimeout(() => populateCategorySelect(name), 300);
  } catch (err) {
    console.error(err);
    alert("Error creando la sección.");
  } finally {
    btn.disabled = false;
  }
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

document.getElementById("sort-products").addEventListener("change", () => {
  renderProducts();
});

// Arrancar la escucha en tiempo real
if (window.location.hash === "#admin" && !currentAdmin) {
  openModal("login-modal");
}
initRealtimeListeners();