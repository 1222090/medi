// Importamos la conexión estructurada y los métodos de Firebase
import {
  auth, db, storage,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged,
  collection, addDoc, doc, updateDoc, deleteDoc, onSnapshot,
  ref, uploadBytes, getDownloadURL
} from "./firebase.js";

// ==========================================================================
// ESTADO GLOBAL DE LA APLICACIÓN
// ==========================================================================
let listadoProductos = [];
let carrito = JSON.parse(localStorage.getItem("medipink_cart")) || [];
let usuarioActual = null;
let idProductoEditando = null;

// Número de WhatsApp corporativo para recibir los pedidos (Formato internacional, ej: 56912345678)
const TELEFONO_WHATSAPP = "56940332017"; 

// ==========================================================================
// SELECCIÓN DE ELEMENTOS DEL DOM
// ==========================================================================
const DOM = {
  productsGrid: document.getElementById("products-grid"),
  carouselTrack: document.getElementById("carousel-track"),
  searchImg: document.getElementById("search-input"),
  filterCategory: document.getElementById("category-filter"),
  
  // Carrito
  btnToggleCart: document.getElementById("btn-toggle-cart"),
  cartSidebar: document.getElementById("cart-sidebar"),
  btnCloseCart: document.getElementById("btn-close-cart"),
  cartItemsContainer: document.getElementById("cart-items-container"),
  cartTotalAmount: document.getElementById("cart-total-amount"),
  cartCount: document.getElementById("cart-count"),
  btnCheckoutWhatsapp: document.getElementById("btn-checkout-whatsapp"),
  
  // Autenticación
  btnOpenAuth: document.getElementById("btn-login-modal"),
  authModal: document.getElementById("auth-modal"),
  btnCloseAuth: document.getElementById("btn-close-auth"),
  authForm: document.getElementById("auth-form"),
  authTitle: document.getElementById("auth-title"),
  btnAuthSubmit: document.getElementById("btn-auth-submit"),
  toggleAuthMode: document.getElementById("toggle-auth-mode"),
  btnLogOutNavbar: document.getElementById("btn-logout-navbar"), // <-- AGREGA ESTA LÍNEA EXACTAMENTE AQUÍ
  
  // Interruptores de vistas Auth
  goToRegister: document.getElementById("go-to-register"),
  goToLogin: document.getElementById("go-to-login"),
  goToRecover: document.getElementById("go-to-recover"),
  backToLogin: document.getElementById("back-to-login"),
  
  // Formularios Auth
  formLogin: document.getElementById("form-login"),
  formRegister: document.getElementById("form-register"),
  formRecover: document.getElementById("form-recover"),
  
  // Administración
  btnAdminPanel: document.getElementById("btn-admin-panel"),
  adminSection: document.getElementById("admin-section"),
  btnLogout: document.getElementById("btn-logout"),
  formProduct: document.getElementById("form-product"),
  formAdminTitle: document.getElementById("form-admin-title"),
  adminProductsList: document.getElementById("admin-products-list"),
  btnCancelEdit: document.getElementById("btn-cancel-edit"),
  
  // Campos de formulario de Producto
  prodId: document.getElementById("product-id"),
  prodName: document.getElementById("prod-name"),
  prodDescription: document.getElementById("prod-description"),
  prodPrice: document.getElementById("prod-price"),
  prodStock: document.getElementById("prod-stock"),
  prodCategory: document.getElementById("prod-category"),
  prodSize: document.getElementById("prod-size"),
  prodImage: document.getElementById("prod-image")
};

// ==========================================================================
// INICIALIZACIÓN Y MONITOREO DE AUTENTICACIÓN (Roles: Admin y Cliente)
// ==========================================================================

// REEMPLAZA ESTE CORREO POR EL QUE VAS A USAR TÚ COMO ADMINISTRADORA
const CORREO_ADMINISTRADOR = "helen.morales2609@gmail.com"; 

onAuthStateChanged(auth, (user) => {
  if (user) {
      usuarioActual = user;
      DOM.btnLogOutNavbar.classList.remove("hidden"); // Muestra el botón si hay sesión activa
      
      if (user.email === CORREO_ADMINISTRADOR.toLowerCase().trim()) {
          DOM.btnOpenAuth.textContent = "Admin Activo";
          DOM.btnAdminPanel.classList.remove("hidden");
          DOM.adminSection.classList.remove("hidden");
          if (listadoProductos.length > 0) renderizarListaAdmin();
      } else {
          DOM.btnOpenAuth.textContent = "Mi Cuenta";
          DOM.btnAdminPanel.classList.add("hidden");
          DOM.adminSection.classList.add("hidden");
      }
  } else {
      usuarioActual = null;
      DOM.btnOpenAuth.textContent = "Iniciar Sesión";
      DOM.btnLogOutNavbar.classList.add("hidden"); // Oculta el botón si nadie ha iniciado sesión
      DOM.btnAdminPanel.classList.add("hidden");
      DOM.adminSection.classList.add("hidden");
  }
});

// Escuchador en tiempo real de Firestore (Sincronización automática sin refrescar)
onSnapshot(collection(db, "productos"), (snapshot) => {
  listadoProductos = [];
  snapshot.forEach((docSnap) => {
      listadoProductos.push({ id: docSnap.id, ...docSnap.data() });
  });
  renderizarCatalogo();
  renderizarCarrusel();
  if (usuarioActual) renderizarListaAdmin();
});

// ==========================================================================
// GESTIÓN DEL CATÁLOGO Y RENDERIZADO VISUAL
// ==========================================================================
function renderizarCatalogo() {
  const busqueda = DOM.searchImg.value.toLowerCase();
  const categoria = DOM.filterCategory.value;

  const productosFiltrados = listadoProductos.filter(p => {
      const coincideBusqueda = p.nombre.toLowerCase().includes(busqueda) || p.descripcion.toLowerCase().includes(busqueda);
      const coincideCategoria = categoria === "todos" || p.categoria === categoria;
      return coincideBusqueda && coincideCategoria;
  });

  DOM.productsGrid.innerHTML = "";

  if (productosFiltrados.length === 0) {
      DOM.productsGrid.innerHTML = `<p class="help-text" style="grid-column: 1/-1; text-align: center; font-size: 1.1rem;">No se encontraron joyas en esta selección.</p>`;
      return;
  }

  productosFiltrados.forEach(p => {
      const tarjeta = document.createElement("div");
      // Evalúa si el administrador definió tamaño de tarjeta "large" (Destacado) o "normal"
      tarjeta.className = `product-card ${p.size === "large" ? "large" : ""}`;
      
      const tieneStock = p.stock > 0;
      
      tarjeta.innerHTML = `
          <div class="product-image-container">
              <img src="${p.imagenUrl || 'https://via.placeholder.com/400x400?text=MediPink'}" alt="${p.nombre}" class="product-img" loading="lazy">
          </div>
          <div class="product-info">
              <span class="product-category">${p.categoria}</span>
              <h3 class="product-title">${p.nombre}</h3>
              <p class="product-description">${p.descripcion}</p>
              <div class="product-meta">
                  <span class="product-price">$${Number(p.price).toLocaleString("es-CL")}</span>
                  <span class="product-stock ${!tieneStock ? 'out-of-stock' : ''}">
                      ${tieneStock ? `Stock: ${p.stock} u.` : 'Agotado'}
                  </span>
              </div>
              <button class="btn-premium btn-add-cart" data-id="${p.id}" ${!tieneStock ? 'disabled' : ''}>
                  ${tieneStock ? 'Añadir al Carrito' : 'Sin Existencias'}
              </button>
          </div>
      `;
      DOM.productsGrid.appendChild(tarjeta);
  });

  // Delegación de eventos para agregar elementos al carrito
  document.querySelectorAll(".btn-add-cart").forEach(btn => {
      btn.addEventListener("click", (e) => {
          const id = e.target.getAttribute("data-id");
          agregarAlCarrito(id);
      });
  });
}

function renderizarCarrusel() {
  DOM.carouselTrack.innerHTML = "";
  // Duplicamos el array para generar un efecto de loop infinito continuo y fluido en CSS
  const itemsCarrusel = [...listadoProductos, ...listadoProductos];
  
  if(listadoProductos.length === 0) {
      DOM.carouselTrack.innerHTML = "<p class='help-text' style='padding: 20px;'>Cargando colección exclusiva...</p>";
      return;
  }

  itemsCarrusel.forEach(p => {
      const img = document.createElement("img");
      img.src = p.imagenUrl;
      img.alt = p.nombre;
      img.className = "carousel-img";
      DOM.carouselTrack.appendChild(img);
  });
}

// ==========================================================================
// INTERACTIVIDAD Y LÓGICA DEL CARRITO DE COMPRAS
// ==========================================================================
function agregarAlCarrito(id) {
  const producto = listadoProductos.find(p => p.id === id);
  if (!producto) return;

  const itemEnCarrito = carrito.find(item => item.id === id);
  if (itemEnCarrito) {
      if (itemEnCarrito.cantidad < producto.stock) {
          itemEnCarrito.cantidad++;
      } else {
          alert("Has alcanzado el límite máximo disponible de esta pieza única.");
          return;
      }
  } else {
      carrito.push({ id: producto.id, nombre: producto.nombre, price: producto.price, imagenUrl: producto.imagenUrl, cantidad: 1 });
  }

  actualizarCarrito();
}

function actualizarCarrito() {
  localStorage.setItem("medipink_cart", JSON.stringify(carrito));
  DOM.cartItemsContainer.innerHTML = "";
  let total = 0;
  let totalUnidades = 0;

  carrito.forEach(item => {
      total += item.price * item.cantidad;
      totalUnidades += item.cantidad;

      const row = document.createElement("div");
      row.className = "cart-item";
      row.innerHTML = `
          <img src="${item.imagenUrl}" alt="${item.nombre}" class="cart-item-img">
          <div class="cart-item-details">
              <h4 class="cart-item-title">${item.nombre}</h4>
              <p class="cart-item-price">${item.cantidad} x $${Number(item.price).toLocaleString("es-CL")}</p>
          </div>
          <button class="cart-item-remove" data-id="${item.id}">&times;</button>
      `;
      DOM.cartItemsContainer.appendChild(row);
  });

  DOM.cartTotalAmount.textContent = `$${total.toLocaleString("es-CL")}`;
  DOM.cartCount.textContent = totalUnidades;

  // Control de eliminación individual
  document.querySelectorAll(".cart-item-remove").forEach(btn => {
      btn.addEventListener("click", (e) => {
          const id = btn.getAttribute("data-id");
          carrito = carrito.filter(item => item.id !== id);
          actualizarCarrito();
      });
  });
}

// Procesar pedido y enviar mensaje directo y formateado a WhatsApp
DOM.btnCheckoutWhatsapp.addEventListener("click", () => {
  if (carrito.length === 0) {
      alert("Tu carrito está vacío.");
      return;
  }

  let mensaje = `✨ *Pedido - MediPink Joyería de Lujo* ✨\n\nHola, me interesa adquirir las siguientes piezas exclusivas:\n\n`;
  let total = 0;

  carrito.forEach((item, index) => {
      const subtotal = item.price * item.cantidad;
      mensaje += `${index + 1}. *${item.nombre}* (x${item.cantidad}) - $${subtotal.toLocaleString("es-CL")}\n`;
      total += subtotal;
  });

  mensaje += `\n💰 *Total del pedido:* $${total.toLocaleString("es-CL")}\n\nPor favor, confírmenme la disponibilidad para proceder con la entrega. Thank you.`;
  
  const url = `https://api.whatsapp.com/send?phone=${TELEFONO_WHATSAPP}&text=${encodeURIComponent(mensaje)}`;
  window.open(url, "_blank");
});

// Eventos de apertura/cierre de barra de carrito
DOM.btnToggleCart.addEventListener("click", () => DOM.cartSidebar.classList.toggle("open"));
DOM.btnCloseCart.addEventListener("click", () => DOM.cartSidebar.classList.remove("open"));

// Firing listeners de filtros
DOM.searchImg.addEventListener("input", renderizarCatalogo);
DOM.filterCategory.addEventListener("change", renderizarCatalogo);

// ==========================================================================
// FLUJO Y CONTROL DEL MODAL DE AUTENTICACIÓN
// ==========================================================================
function cambiarVistaAuth(vistaMostrar) {
  DOM.viewLogin.classList.add("hidden");
  DOM.viewRegister.classList.add("hidden");
  DOM.viewRecover.classList.add("hidden");
  vistaMostrar.classList.remove("hidden");
}

DOM.btnOpenAuth.addEventListener("click", () => {
  if (usuarioActual) {
      // Si el administrador ya está logueado, al pulsar se desplaza directo al panel de control
      DOM.adminSection.scrollIntoView({ behavior: 'smooth' });
  } else {
      DOM.authModal.classList.add("open");
      cambiarVistaAuth(DOM.viewLogin);
  }
});

DOM.btnCloseAuth.addEventListener("click", () => DOM.authModal.classList.remove("open"));

DOM.goToRegister.addEventListener("click", (e) => { e.preventDefault(); cambiarVistaAuth(DOM.viewRegister); });
DOM.goToLogin.addEventListener("click", (e) => { e.preventDefault(); cambiarVistaAuth(DOM.viewLogin); });
DOM.goToRecover.addEventListener("click", (e) => { e.preventDefault(); cambiarVistaAuth(DOM.viewRecover); });
DOM.backToLogin.addEventListener("click", (e) => { e.preventDefault(); cambiarVistaAuth(DOM.viewLogin); });

// Procesamiento de formularios de Autenticación
DOM.formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const pass = document.getElementById("login-password").value;
  try {
      await signInWithEmailAndPassword(auth, email, pass);
      DOM.authModal.classList.remove("open");
      DOM.formLogin.reset();
  } catch (err) {
      alert("Credenciales incorrectas o problemas de acceso.");
  }
});

DOM.formRegister.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("register-email").value.trim();
  const pass = document.getElementById("register-password").value;
  try {
      await createUserWithEmailAndPassword(auth, email, pass);
      DOM.authModal.classList.remove("open");
      DOM.formRegister.reset();
  } catch (err) {
      alert("Error en el registro: " + err.message);
  }
});

DOM.formRecover.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("recover-email").value.trim();
  try {
      await sendPasswordResetEmail(auth, email);
      alert("Enlace enviado con éxito. Revisa tu bandeja de entrada.");
      cambiarVistaAuth(DOM.viewLogin);
      DOM.formRecover.reset();
  } catch (err) {
      alert("Ocurrió un error al procesar la solicitud.");
  }
});

DOM.btnLogout.addEventListener("click", () => signOut(auth));

// ==========================================================================
// PANEL DE ADMINISTRACIÓN - OPERACIONES CRUD COMPLETAS
// ==========================================================================
function renderizarListaAdmin() {
  DOM.adminProductsList.innerHTML = "";
  listadoProductos.forEach(p => {
      const row = document.createElement("div");
      row.className = "admin-item-row";
      row.innerHTML = `
          <div class="admin-item-info">
              <img src="${p.imagenUrl}" class="admin-item-thumb" alt="">
              <div>
                  <p class="admin-item-name">${p.nombre}</p>
                  <p class="admin-item-meta">$${Number(p.price).toLocaleString("es-CL")} | Stock: ${p.stock} u. | Cat: ${p.categoria}</p>
              </div>
          </div>
          <div class="admin-item-actions">
              <button class="btn-edit-inline" data-id="${p.id}">✏️ Editar</button>
              <button class="btn-delete-inline" data-id="${p.id}">🗑️ Eliminar</button>
          </div>
      `;
      DOM.adminProductsList.appendChild(row);
  });

  // Enlace de manejadores para edición y borrado directo
  document.querySelectorAll(".btn-edit-inline").forEach(btn => {
      btn.addEventListener("click", () => cargarProductoEnFormulario(btn.getAttribute("data-id")));
  });
  document.querySelectorAll(".btn-delete-inline").forEach(btn => {
      btn.addEventListener("click", () => eliminarProductoTienda(btn.getAttribute("data-id")));
  });
}

async function cargarProductoEnFormulario(id) {
  const prod = listadoProductos.find(p => p.id === id);
  if (!prod) return;

  idProductoEditando = id;
  DOM.formAdminTitle.textContent = "Editar Pieza de Joyería";
  DOM.prodName.value = prod.nombre;
  DOM.prodDescription.value = prod.descripcion;
  DOM.prodPrice.value = prod.price;
  DOM.prodStock.value = prod.stock;
  DOM.prodCategory.value = prod.categoria;
  DOM.prodSize.value = prod.size || "normal";
  DOM.btnCancelEdit.classList.remove("hidden");
  DOM.adminSection.scrollIntoView({ behavior: 'smooth' });
}

DOM.btnCancelEdit.addEventListener("click", limpiarFormularioAdmin);
// Hace que el botón de la barra superior también cierre la sesión en Firebase
DOM.btnLogOutNavbar.addEventListener("click", () => signOut(auth));
function limpiarFormularioAdmin() {
  idProductoEditando = null;
  DOM.formProduct.reset();
  DOM.formAdminTitle.textContent = "Agregar Nuevo Producto";
  DOM.btnCancelEdit.classList.add("hidden");
}

DOM.formProduct.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  const nombre = DOM.prodName.value.trim();
  const descripcion = DOM.prodDescription.value.trim();
  const price = Number(DOM.prodPrice.value);
  const stock = Number(DOM.prodStock.value);
  const categoria = DOM.prodCategory.value;
  const size = DOM.prodSize.value;
  const archivoImg = DOM.prodImage.files[0];

  try {
      let imagenUrl = "";

      // Si se seleccionó una imagen desde el computador, se sube al Storage
      if (archivoImg) {
          const storageRef = ref(storage, `joyas/${Date.now()}_${archivoImg.name}`);
          const snapshot = await uploadBytes(storageRef, archivoImg);
          imagenUrl = await getDownloadURL(snapshot.ref);
      } else if (idProductoEditando) {
          // Si editamos y no se subió una nueva, recuperamos la url de la imagen actual
          const prodActual = listadoProductos.find(p => p.id === idProductoEditando);
          imagenUrl = prodActual ? prodActual.imagenUrl : "";
      }

      const datosProducto = { nombre, descripcion, price, stock, categoria, size, imagenUrl };

      if (idProductoEditando) {
          // Actualización automática en Firebase Firestore
          const docRef = doc(db, "productos", idProductoEditando);
          await updateDoc(docRef, datosProducto);
          alert("Pieza actualizada con éxito.");
      } else {
          // Inserción de nuevo producto
          if (!imagenUrl) {
              alert("Por favor selecciona una imagen de presentación para el producto.");
              return;
          }
          await addDoc(collection(db, "productos"), datosProducto);
          alert("Nueva joya incorporada al catálogo premium.");
      }

      limpiarFormularioAdmin();
  } catch (err) {
      alert("Error de sincronización con la base de datos: " + err.message);
  }
});

async function eliminarProductoTienda(id) {
  if (confirm("¿Estás completamente seguro de que deseas eliminar permanentemente esta pieza del catálogo?")) {
      try {
          await deleteDoc(doc(db, "productos", id));
          alert("Producto removido.");
          if (idProductoEditando === id) limpiarFormularioAdmin();
      } catch (err) {
          alert("No se pudo eliminar el registro seleccionado.");
      }
  }
}

// Inicialización de la persistencia local del carrito en el arranque
actualizarCarrito();