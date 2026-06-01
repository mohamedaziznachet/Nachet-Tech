
// Admin Dashboard JavaScript

let currentUser = null;
let products = [];
let orders = [];
let users = [];
let categories = [];

function isAdminRole(role) {
  const r = String(role || "").toLowerCase();
  return r === "admin" || r === "super_admin" || r === "moderator" || r === "manager";
}

// Check admin authentication on page load
document.addEventListener("DOMContentLoaded", async function () {
  await checkAdminAuth();
  if (currentUser && isAdminRole(currentUser.role)) {
    await loadDashboard();
  } else {
    showError("Accès refusé. Vous devez être administrateur.");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 2000);
  }
});

// Check if user is admin
async function checkAdminAuth() {
  try {
    const response = await API.checkAuth();
    if (response && response.logged_in && response.user) {
      currentUser = response.user;
      const adminNameEl = document.getElementById("adminName");
      if (adminNameEl) {
        adminNameEl.textContent = `Bonjour, ${currentUser.name}`;
      }
      return true;
    } else {
      window.location.href = "login.html";
      return false;
    }
  } catch (error) {
    console.error("Auth check failed:", error);
    window.location.href = "login.html";
    return false;
  }
}

// Load dashboard data
async function loadDashboard() {
  try {
    await Promise.all([
      loadCategories(),
      loadProducts(),
      loadOrders(),
      loadUsers(),
      loadStats(),
    ]);
  } catch (error) {
    console.error("Failed to load dashboard:", error);
    showError("Erreur lors du chargement des données.");
  }
}

// Load categories for product forms
async function loadCategories() {
  try {
    const response = await API.getCategories();
    categories =
      response && response.data
        ? response.data
        : Array.isArray(response)
        ? response
        : [];
    populateCategorySelect("addProductCategory");
    populateCategorySelect("editProductCategory");
  } catch (error) {
    console.error("Failed to load categories:", error);
  }
}

function populateCategorySelect(selectId, selectedId) {
  const select = document.getElementById(selectId);
  if (!select) return;

  const value = selectedId != null ? String(selectedId) : select.value;
  select.innerHTML = '<option value="">Choisir une catégorie</option>';

  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat.id;
    option.textContent = cat.name;
    select.appendChild(option);
  });

  if (value) {
    select.value = value;
  }
}

function setupImagePreview(fileInputId, previewId) {
  const fileInput = document.getElementById(fileInputId);
  const preview = document.getElementById(previewId);
  if (!fileInput || !preview) return;

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      preview.hidden = true;
      preview.removeAttribute("src");
      return;
    }
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  });
}

async function resolveProductImagePath(fileInputId, hiddenId, fallbackPath) {
  const fileInput = document.getElementById(fileInputId);
  if (fileInput && fileInput.files && fileInput.files[0]) {
    const upload = await API.uploadProductImage(fileInput.files[0]);
    return upload.path || (upload.data && upload.data.path) || "";
  }

  const hidden = document.getElementById(hiddenId);
  const hiddenVal = hidden ? hidden.value.trim() : "";
  if (hiddenVal) return hiddenVal;

  return fallbackPath || "";
}

function resetImagePreview(previewId, fileInputId) {
  const preview = document.getElementById(previewId);
  const fileInput = document.getElementById(fileInputId);
  if (preview) {
    preview.hidden = true;
    preview.removeAttribute("src");
  }
  if (fileInput) {
    fileInput.value = "";
  }
}

// Load products
async function loadProducts() {
  const productsList = document.getElementById("productsList");
  try {
    await PageLoader.run(productsList, async () => {
      const response = await API.getAdminProducts();
      products =
        response && response.data
          ? response.data
          : Array.isArray(response)
          ? response
          : [];
      renderProducts();
    });
  } catch (error) {
    console.error("Failed to load products:", error);
    const productsList = document.getElementById("productsList");
    if (productsList) {
      productsList.innerHTML =
        '<p class="error-message">Erreur lors du chargement des produits.</p>';
    }
  }
}

// Render products table
function renderProducts() {
  const container = document.getElementById("productsList");
  if (!container) return;

  if (!products || products.length === 0) {
    container.innerHTML = "<p>Aucun produit trouvé.</p>";
    return;
  }

  let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Image</th>
                    <th>Nom</th>
                    <th>Prix</th>
                    <th>Stock</th>
                    <th>Statut</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
    `;

  products.forEach((product) => {
    const statusClass =
      product.status === "active" ? "status-active" : "status-inactive";
    const statusText = product.status === "active" ? "Actif" : "Inactif";

    html += `
            <tr>
                <td>${product.id}</td>
                <td><img src="${product.image}" alt="${product.name}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;"></td>
                <td><strong>${product.name}</strong><br><small>${product.category_name || ""}${product.brand ? " · " + product.brand : ""}</small></td>
                <td>${product.price} TND</td>
                <td>${product.stock}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn-admin btn-edit" onclick="editProduct(${product.id})">Modifier</button>
                    <button class="btn-admin btn-delete" onclick="deleteProduct(${product.id})">Supprimer</button>
                </td>
            </tr>
        `;
  });

  html += `
            </tbody>
        </table>
    `;

  container.innerHTML = html;
}

// Load orders
async function loadOrders() {
  const ordersList = document.getElementById("ordersList");
  try {
    await PageLoader.run(ordersList, async () => {
      const response = await API.getAllOrders();
      orders =
        response && response.data
          ? response.data
          : Array.isArray(response)
          ? response
          : [];
      renderOrders();
    });
  } catch (error) {
    console.error("Failed to load orders:", error);
    const ordersList = document.getElementById("ordersList");
    if (ordersList) {
      ordersList.innerHTML =
        '<p class="error-message">Erreur lors du chargement des commandes.</p>';
    }
  }
}

// Render orders table organized by date
function renderOrders() {
  const container = document.getElementById("ordersList");
  if (!container) return;

  if (!orders || orders.length === 0) {
    container.innerHTML = "<p>Aucune commande trouvée.</p>";
    return;
  }

  // Sort orders by date (newest first)
  const sortedOrders = [...orders].sort((a, b) => {
    return new Date(b.created_at) - new Date(a.created_at);
  });

  // Group orders by date
  const ordersByDate = {};
  sortedOrders.forEach((order) => {
    const orderDate = new Date(order.created_at);
    const dateKey = orderDate.toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    
    if (!ordersByDate[dateKey]) {
      ordersByDate[dateKey] = [];
    }
    ordersByDate[dateKey].push(order);
  });

  let html = "";

  // Render orders grouped by date
  Object.keys(ordersByDate).forEach((dateKey) => {
    const dateOrders = ordersByDate[dateKey];
    
    html += `
      <div style="margin-bottom: 30px;">
        <h3 style="color: #1e1f29; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #ff6b6b;">
          📅 ${dateKey} (${dateOrders.length} commande${dateOrders.length > 1 ? 's' : ''})
        </h3>
        <table class="admin-table">
          <thead>
            <tr>
              <th>N° Commande</th>
              <th>Client</th>
              <th>Heure</th>
              <th>Total</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
    `;

    dateOrders.forEach((order) => {
      const statusClass = getStatusClass(order.status);
      const statusText = getStatusText(order.status);
      const date = new Date(order.created_at);
      const time = date.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });

      // Get row color based on status
      const rowColorClass = getStatusRowColor(order.status);

      html += `
        <tr class="${rowColorClass}">
          <td><strong>${order.order_number}</strong></td>
          <td>${order.shipping_firstname || ""} ${
        order.shipping_lastname || ""
      }<br><small>${order.shipping_email || ""}</small></td>
          <td>${time}</td>
          <td><strong>${order.total} TND</strong></td>
          <td>
            <select class="status-select" data-order-id="${order.id}" onchange="updateOrderStatusFromSelect(${order.id}, this.value)" style="padding: 5px 10px; border-radius: 5px; border: 1px solid #ddd; font-size: 14px; cursor: pointer; background: white;">
              <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>En attente</option>
              <option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Confirmée</option>
              <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>En traitement</option>
              <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Expédiée</option>
              <option value="delivered" ${order.status === 'delivered' ? 'selected' : ''}>Livrée</option>
              <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Annulée</option>
            </select>
          </td>
          <td>
            <button class="btn-admin btn-edit" onclick="viewOrder(${
              order.id
            })">Voir</button>
          </td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Load users
async function loadUsers() {
  const usersList = document.getElementById("usersList");
  try {
    await PageLoader.run(usersList, async () => {
      const response = await API.getAllUsers();
      users =
        response && response.data
          ? response.data
          : Array.isArray(response)
          ? response
          : [];
      renderUsers();
    });
  } catch (error) {
    console.error("Failed to load users:", error);
    const usersList = document.getElementById("usersList");
    if (usersList) {
      usersList.innerHTML =
        '<p class="error-message">Erreur lors du chargement des utilisateurs.</p>';
    }
  }
}

// Render users table
function renderUsers() {
  const container = document.getElementById("usersList");
  if (!container) return;

  if (!users || users.length === 0) {
    container.innerHTML = "<p>Aucun utilisateur trouvé.</p>";
    return;
  }

  let html = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Téléphone</th>
                    <th>Ville</th>
                    <th>Statut</th>
                    <th>Date d'inscription</th>
                </tr>
            </thead>
            <tbody>
    `;

  users.forEach((user) => {
    const statusClass =
      user.status === "active" ? "status-active" : "status-inactive";
    const statusText = user.status === "active" ? "Actif" : "Inactif";
    const date = new Date(user.created_at).toLocaleDateString("fr-FR");

    html += `
            <tr>
                <td>${user.id}</td>
                <td><strong>${user.firstname} ${user.lastname}</strong></td>
                <td>${user.email}</td>
                <td>${user.phone || "-"}</td>
                <td>${user.city || "-"}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${date}</td>
            </tr>
        `;
  });

  html += `
            </tbody>
        </table>
    `;

  container.innerHTML = html;
}

// Load statistics
async function loadStats() {
  try {
    const response = await API.getAdminStats();
    const stats = response && response.data ? response.data : response;

    const statProducts = document.getElementById("statProducts");
    const statOrders = document.getElementById("statOrders");
    const statUsers = document.getElementById("statUsers");
    const statRevenue = document.getElementById("statRevenue");

    if (statProducts) {
      statProducts.textContent =
        stats && stats.products
          ? stats.products
          : products
          ? products.length
          : 0;
    }
    if (statOrders) {
      statOrders.textContent =
        stats && stats.orders ? stats.orders : orders ? orders.length : 0;
    }
    if (statUsers) {
      statUsers.textContent =
        stats && stats.users ? stats.users : users ? users.length : 0;
    }
    if (statRevenue) {
      statRevenue.textContent =
        (stats && stats.revenue ? stats.revenue : 0).toFixed(2) + " TND";
    }
  } catch (error) {
    console.error("Failed to load stats:", error);
    // Fallback to counting loaded data
    const statProducts = document.getElementById("statProducts");
    const statOrders = document.getElementById("statOrders");
    const statUsers = document.getElementById("statUsers");

    if (statProducts && products) statProducts.textContent = products.length;
    if (statOrders && orders) statOrders.textContent = orders.length;
    if (statUsers && users) statUsers.textContent = users.length;
  }
}

// Switch tabs
function switchTab(tabName, event) {
  // Update tab buttons
  document.querySelectorAll(".admin-tab").forEach((tab) => {
    tab.classList.remove("active");
  });
  if (event && event.target) {
    event.target.classList.add("active");
  } else {
    // Find the button by tab name
    const buttons = document.querySelectorAll(".admin-tab");
    buttons.forEach((btn) => {
      if (btn.textContent.trim().toLowerCase().includes(tabName.toLowerCase())) {
        btn.classList.add("active");
      }
    });
  }

  // Update tab content
  document.querySelectorAll(".tab-content").forEach((content) => {
    content.classList.remove("active");
  });
  const tabContent = document.getElementById(`tab-${tabName}`);
  if (tabContent) {
    tabContent.classList.add("active");
  }
}

// Delete product
async function deleteProduct(productId) {
  if (!confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) {
    return;
  }

  try {
    await API.deleteProduct(productId);
    showSuccess("Produit supprimé avec succès.");
    await loadProducts();
    await loadStats();
  } catch (error) {
    showError("Erreur lors de la suppression du produit.");
  }
}

// Edit product
function editProduct(productId) {
  const product = products.find((p) => p.id == productId);
  if (!product) {
    showError("Produit introuvable.");
    return;
  }

  // Populate form with product data
  document.getElementById("editProductId").value = product.id;
  document.getElementById("editProductName").value = product.name || "";
  document.getElementById("editProductPrice").value = product.price || "";
  document.getElementById("editProductStock").value = product.stock || 0;
  document.getElementById("editProductBrand").value = product.brand || "";
  document.getElementById("editProductStatus").value = product.status || "active";
  document.getElementById("editProductImage").value = product.image || "";
  populateCategorySelect("editProductCategory", product.category_id || "");

  const editPreview = document.getElementById("editProductImagePreview");
  if (editPreview && product.image) {
    editPreview.src = product.image;
    editPreview.hidden = false;
  }
  const editFile = document.getElementById("editProductImageFile");
  if (editFile) editFile.value = "";
  document.getElementById("editProductShortDescription").value = product.short_description || "";
  document.getElementById("editProductDescription").value = product.description || "";
  document.getElementById("editProductScreen").value = product.screen || "";
  document.getElementById("editProductRam").value = product.ram || "";
  document.getElementById("editProductStorage").value = product.storage || "";
  document.getElementById("editProductCamera").value = product.camera || "";
  document.getElementById("editProductBattery").value = product.battery || "";
  document.getElementById("editProductProcessor").value = product.processor || "";
  document.getElementById("editProductOS").value = product.operating_system || "";
  document.getElementById("editProductColor").value = product.color || "";

  // Show modal
  const modal = document.getElementById("editProductModal");
  if (modal) {
    modal.classList.add("active");
  }
}

// Close edit modal
function closeEditModal() {
  const modal = document.getElementById("editProductModal");
  if (modal) {
    modal.classList.remove("active");
  }
  // Reset form
  document.getElementById("editProductForm").reset();
}

// Save product (update)
async function saveProduct(event) {
  event.preventDefault();

  const productId = document.getElementById("editProductId").value;
  if (!productId) {
    showError("ID du produit manquant.");
    return;
  }

  const categoryId = document.getElementById("editProductCategory").value;
  if (!categoryId) {
    showError("Veuillez choisir une catégorie.");
    return;
  }

  let imagePath;
  try {
    imagePath = await resolveProductImagePath(
      "editProductImageFile",
      "editProductImage",
      document.getElementById("editProductImage").value.trim()
    );
  } catch (error) {
    showError(error.message || "Erreur lors de l'envoi de l'image.");
    return;
  }

  if (!imagePath) {
    showError("Une image est requise.");
    return;
  }

  const productData = {
    name: document.getElementById("editProductName").value.trim(),
    price: parseFloat(document.getElementById("editProductPrice").value),
    stock: parseInt(document.getElementById("editProductStock").value),
    brand: document.getElementById("editProductBrand").value.trim(),
    status: document.getElementById("editProductStatus").value,
    category_id: parseInt(categoryId, 10),
    image: imagePath,
    short_description: document.getElementById("editProductShortDescription").value.trim(),
    description: document.getElementById("editProductDescription").value.trim(),
    screen: document.getElementById("editProductScreen").value.trim(),
    ram: document.getElementById("editProductRam").value.trim(),
    storage: document.getElementById("editProductStorage").value.trim(),
    camera: document.getElementById("editProductCamera").value.trim(),
    battery: document.getElementById("editProductBattery").value.trim(),
    processor: document.getElementById("editProductProcessor").value.trim(),
    operating_system: document.getElementById("editProductOS").value.trim(),
    color: document.getElementById("editProductColor").value.trim(),
  };

  // Remove empty fields
  Object.keys(productData).forEach((key) => {
    if (productData[key] === "" || productData[key] === null) {
      delete productData[key];
    }
  });

  try {
    await API.updateProduct(productId, productData);
    showSuccess("Produit modifié avec succès.");
    closeEditModal();
    await loadProducts();
    await loadStats();
  } catch (error) {
    console.error("Failed to update product:", error);
    showError("Erreur lors de la modification du produit: " + (error.message || "Erreur inconnue"));
  }
}

// Close modal when clicking outside or pressing Escape
document.addEventListener("DOMContentLoaded", function () {
  setupImagePreview("addProductImageFile", "addProductImagePreview");
  setupImagePreview("editProductImageFile", "editProductImagePreview");

  const editModal = document.getElementById("editProductModal");
  if (editModal) {
    editModal.addEventListener("click", function (event) {
      if (event.target === editModal) {
        closeEditModal();
      }
    });
  }

  const addModal = document.getElementById("addProductModal");
  if (addModal) {
    addModal.addEventListener("click", function (event) {
      if (event.target === addModal) {
        closeAddModal();
      }
    });
  }

  const orderDetailsModal = document.getElementById("orderDetailsModal");
  if (orderDetailsModal) {
    orderDetailsModal.addEventListener("click", function (event) {
      if (event.target === orderDetailsModal) {
        closeOrderDetailsModal();
      }
    });
  }

  // Close modal on Escape key
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      const editModal = document.getElementById("editProductModal");
      if (editModal && editModal.classList.contains("active")) {
        closeEditModal();
      }
      const addModal = document.getElementById("addProductModal");
      if (addModal && addModal.classList.contains("active")) {
        closeAddModal();
      }
      const orderDetailsModal = document.getElementById("orderDetailsModal");
      if (orderDetailsModal && orderDetailsModal.classList.contains("active")) {
        closeOrderDetailsModal();
      }
    }
  });
});

// View order details
async function viewOrder(orderId) {
  try {
    const response = await API.getOrderDetails(orderId);
    const order = response && response.data ? response.data : response;
    
    if (!order) {
      showError("Commande introuvable.");
      return;
    }

    // Format dates
    const createdDate = new Date(order.created_at).toLocaleDateString("fr-FR", {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    const updatedDate = order.updated_at ? new Date(order.updated_at).toLocaleDateString("fr-FR", {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : 'N/A';

    // Build items HTML
    let itemsHtml = '';
    if (order.items && order.items.length > 0) {
      order.items.forEach((item) => {
        itemsHtml += `
          <div style="display: flex; align-items: center; padding: 15px; border-bottom: 1px solid #eee;">
            <img src="${item.product_image || './img/placeholder.jpg'}" alt="${item.product_name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 5px; margin-right: 15px;">
            <div style="flex: 1;">
              <h4 style="margin: 0 0 5px 0;">${item.product_name}</h4>
              <p style="margin: 5px 0; color: #666; font-size: 14px;">Quantité: ${item.quantity} × ${item.price} TND</p>
            </div>
            <div style="font-weight: bold; color: #ff6b6b; font-size: 18px;">
              ${item.subtotal} TND
            </div>
          </div>
        `;
      });
    } else {
      itemsHtml = '<p style="text-align: center; padding: 20px; color: #666;">Aucun article trouvé.</p>';
    }

    // Payment method text
    const paymentMethods = {
      'cash_on_delivery': 'Paiement à la livraison',
      'credit_card': 'Carte de crédit',
      'bank_transfer': 'Virement bancaire',
      'paypal': 'PayPal'
    };

    // Payment status text
    const paymentStatusText = {
      'pending': 'En attente',
      'paid': 'Payé',
      'failed': 'Échoué',
      'refunded': 'Remboursé'
    };

    // Populate modal
    document.getElementById("orderDetailsContent").innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
        <div>
          <h3 style="margin-top: 0; color: #1e1f29; border-bottom: 2px solid #ff6b6b; padding-bottom: 10px;">Informations de la commande</h3>
          <p><strong>N° Commande:</strong> ${order.order_number}</p>
          <p><strong>Date de création:</strong> ${createdDate}</p>
          <p><strong>Dernière mise à jour:</strong> ${updatedDate}</p>
          <p><strong>Statut:</strong> <span class="status-badge ${getStatusClass(order.status)}">${getStatusText(order.status)}</span></p>
        </div>
        <div>
          <h3 style="margin-top: 0; color: #1e1f29; border-bottom: 2px solid #ff6b6b; padding-bottom: 10px;">Informations de paiement</h3>
          <p><strong>Méthode de paiement:</strong> ${paymentMethods[order.payment_method] || order.payment_method}</p>
          <p><strong>Statut du paiement:</strong> ${paymentStatusText[order.payment_status] || order.payment_status}</p>
          ${order.payment_reference ? `<p><strong>Référence:</strong> ${order.payment_reference}</p>` : ''}
        </div>
      </div>

      <div style="margin-bottom: 20px;">
        <h3 style="margin-top: 0; color: #1e1f29; border-bottom: 2px solid #ff6b6b; padding-bottom: 10px;">Adresse de livraison</h3>
        <p><strong>Nom:</strong> ${order.shipping_firstname || ''} ${order.shipping_lastname || ''}</p>
        <p><strong>Email:</strong> ${order.shipping_email || ''}</p>
        <p><strong>Téléphone:</strong> ${order.shipping_phone || 'N/A'}</p>
        <p><strong>Adresse:</strong> ${order.shipping_address || 'N/A'}</p>
        <p><strong>Ville:</strong> ${order.shipping_city || 'N/A'}</p>
        <p><strong>Code postal:</strong> ${order.shipping_postal_code || 'N/A'}</p>
        <p><strong>Pays:</strong> ${order.shipping_country || 'N/A'}</p>
      </div>

      <div style="margin-bottom: 20px;">
        <h3 style="margin-top: 0; color: #1e1f29; border-bottom: 2px solid #ff6b6b; padding-bottom: 10px;">Articles commandés</h3>
        <div style="background: #f8f9fa; border-radius: 5px; overflow: hidden;">
          ${itemsHtml}
        </div>
      </div>

      <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 20px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <span>Sous-total:</span>
          <strong>${order.subtotal} TND</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
          <span>Frais de livraison:</span>
          <strong>${order.shipping_cost || 0} TND</strong>
        </div>
        <div style="display: flex; justify-content: space-between; padding-top: 10px; border-top: 2px solid #ddd; font-size: 18px; font-weight: bold; color: #ff6b6b;">
          <span>Total:</span>
          <span>${order.total} TND</span>
        </div>
      </div>

      ${order.customer_notes ? `
        <div style="background: #fff3cd; padding: 15px; border-radius: 5px; border-left: 4px solid #ffc107;">
          <h4 style="margin: 0 0 10px 0; color: #856404;">Notes du client:</h4>
          <p style="margin: 0; color: #856404;">${order.customer_notes}</p>
        </div>
      ` : ''}
    `;

    // Show modal
    const modal = document.getElementById("orderDetailsModal");
    if (modal) {
      modal.classList.add("active");
    }
  } catch (error) {
    console.error("Failed to load order details:", error);
    showError("Erreur lors du chargement des détails de la commande: " + (error.message || "Erreur inconnue"));
  }
}

// Close order details modal
function closeOrderDetailsModal() {
  const modal = document.getElementById("orderDetailsModal");
  if (modal) {
    modal.classList.remove("active");
  }
}

// Get row color class based on status
function getStatusRowColor(status) {
  const colors = {
    pending: "order-row-pending",
    confirmed: "order-row-confirmed",
    processing: "order-row-processing",
    shipped: "order-row-shipped",
    delivered: "order-row-delivered",
    cancelled: "order-row-cancelled",
  };
  return colors[status] || "";
}

// Update order status from select dropdown
async function updateOrderStatusFromSelect(orderId, newStatus) {
  const order = orders.find((o) => o.id == orderId);
  if (!order) {
    showError("Commande introuvable.");
    return;
  }

  if (newStatus === order.status) {
    return; // No change needed
  }

  if (!confirm(`Voulez-vous changer le statut de la commande ${order.order_number} de "${getStatusText(order.status)}" à "${getStatusText(newStatus)}" ?`)) {
    // Reset select to original value
    const select = document.querySelector(`select[data-order-id="${orderId}"]`);
    if (select) {
      select.value = order.status;
    }
    return;
  }

  try {
    await API.updateOrderStatus(orderId, newStatus);
    showSuccess("Statut de la commande mis à jour avec succès.");
    await loadOrders();
  } catch (error) {
    console.error("Failed to update order status:", error);
    showError("Erreur lors de la mise à jour du statut: " + (error.message || "Erreur inconnue"));
    // Reset select to original value on error
    const select = document.querySelector(`select[data-order-id="${orderId}"]`);
    if (select) {
      select.value = order.status;
    }
  }
}

// Update order status (legacy function - kept for compatibility)
async function updateOrderStatus(orderId) {
  const order = orders.find((o) => o.id == orderId);
  if (!order) return;

  const newStatus = prompt(
    `Statut actuel: ${getStatusText(
      order.status
    )}\n\nNouveau statut (pending/confirmed/processing/shipped/delivered/cancelled):`,
    order.status
  );

  if (newStatus && newStatus !== order.status) {
    try {
      await API.updateOrderStatus(orderId, newStatus);
      showSuccess("Statut de la commande mis à jour.");
      await loadOrders();
    } catch (error) {
      showError("Erreur lors de la mise à jour du statut.");
    }
  }
}

// Show add product form
function showAddProductForm() {
  document.getElementById("addProductForm").reset();
  document.getElementById("addProductStatus").value = "active";
  document.getElementById("addProductImage").value = "";
  populateCategorySelect("addProductCategory");
  resetImagePreview("addProductImagePreview", "addProductImageFile");

  // Show modal
  const modal = document.getElementById("addProductModal");
  if (modal) {
    modal.classList.add("active");
  }
}

// Close add modal
function closeAddModal() {
  const modal = document.getElementById("addProductModal");
  if (modal) {
    modal.classList.remove("active");
  }
  // Reset form
  document.getElementById("addProductForm").reset();
}

// Save new product
async function saveNewProduct(event) {
  event.preventDefault();

  const categoryId = document.getElementById("addProductCategory").value;
  if (!categoryId) {
    showError("Veuillez choisir une catégorie.");
    return;
  }

  const fileInput = document.getElementById("addProductImageFile");
  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    showError("Veuillez choisir une image.");
    return;
  }

  let imagePath;
  try {
    imagePath = await resolveProductImagePath("addProductImageFile", "addProductImage");
  } catch (error) {
    showError(error.message || "Erreur lors de l'envoi de l'image.");
    return;
  }

  if (!imagePath) {
    showError("Veuillez choisir une image.");
    return;
  }

  const productData = {
    name: document.getElementById("addProductName").value.trim(),
    price: parseFloat(document.getElementById("addProductPrice").value),
    stock: parseInt(document.getElementById("addProductStock").value),
    brand: document.getElementById("addProductBrand").value.trim(),
    status: document.getElementById("addProductStatus").value,
    category_id: parseInt(categoryId, 10),
    image: imagePath,
    short_description: document.getElementById("addProductShortDescription").value.trim(),
    description: document.getElementById("addProductDescription").value.trim(),
    screen: document.getElementById("addProductScreen").value.trim(),
    ram: document.getElementById("addProductRam").value.trim(),
    storage: document.getElementById("addProductStorage").value.trim(),
    camera: document.getElementById("addProductCamera").value.trim(),
    battery: document.getElementById("addProductBattery").value.trim(),
    processor: document.getElementById("addProductProcessor").value.trim(),
    operating_system: document.getElementById("addProductOS").value.trim(),
    color: document.getElementById("addProductColor").value.trim(),
  };

  // Remove empty fields (except required ones)
  Object.keys(productData).forEach((key) => {
    if (productData[key] === "" || productData[key] === null) {
      if (
        key !== "name" &&
        key !== "price" &&
        key !== "image" &&
        key !== "stock" &&
        key !== "status" &&
        key !== "category_id"
      ) {
        delete productData[key];
      }
    }
  });

  try {
    await API.createProduct(productData);
    showSuccess("Produit ajouté avec succès.");
    closeAddModal();
    await loadProducts();
    await loadStats();
  } catch (error) {
    console.error("Failed to create product:", error);
    showError("Erreur lors de l'ajout du produit: " + (error.message || "Erreur inconnue"));
  }
}

// Helper functions
function getStatusClass(status) {
  const classes = {
    pending: "status-pending",
    confirmed: "status-confirmed",
    processing: "status-confirmed",
    shipped: "status-confirmed",
    delivered: "status-delivered",
    cancelled: "status-cancelled",
  };
  return classes[status] || "status-pending";
}

function getStatusText(status) {
  const texts = {
    pending: "En attente",
    confirmed: "Confirmée",
    processing: "En traitement",
    shipped: "Expédiée",
    delivered: "Livrée",
    cancelled: "Annulée",
  };
  return texts[status] || status;
}

function showError(message) {
  const errorDiv = document.getElementById("errorMessage");
  if (errorDiv) {
    errorDiv.textContent = message;
    errorDiv.style.display = "block";
    setTimeout(() => {
      if (errorDiv) {
        errorDiv.style.display = "none";
      }
    }, 5000);
  } else {
    alert(message);
  }
}

function showSuccess(message) {
  const successDiv = document.getElementById("successMessage");
  if (successDiv) {
    successDiv.textContent = message;
    successDiv.style.display = "block";
    setTimeout(() => {
      if (successDiv) {
        successDiv.style.display = "none";
      }
    }, 3000);
  } else {
    alert(message);
  }
}
