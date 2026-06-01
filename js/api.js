// Fonctions API pour communiquer avec le backend
// Mohamed Aziz Nachet

const API_BASE_URL = 'api';

class API {
    // Wrapper générique pour fetch
    static async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}/${endpoint}`;
        
        const config = {
            method: 'GET',
            ...options,
        };

        config.headers = {
            ...(options.headers || {})
        };

        if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
            config.body = JSON.stringify(config.body);
            config.headers['Content-Type'] = 'application/json';
        }

        try {
            const response = await fetch(url, config);
            
            let data;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                const text = await response.text();
                throw new Error(text || 'Échec de la requête');
            }
            
            if (!response.ok) {
                throw new Error(data.message || data.error || 'Échec de la requête');
            }
            
            return data;
        } catch (error) {
            console.error('Erreur API:', error);
            if (error.message) {
                throw error;
            } else {
                throw new Error('Une erreur est survenue. Veuillez réessayer.');
            }
        }
    }

    // --- PRODUITS ---
    static async getProducts(category = null, brand = null) {
        let url = 'products.php';
        const params = new URLSearchParams();
        if (category) params.append('category', category);
        if (brand) params.append('brand', brand);
        if (params.toString()) url += '?' + params.toString();
        
        return await this.request(url);
    }

    static async getProduct(id) {
        return await this.request(`products.php?id=${id}`);
    }

    static async createProduct(productData) {
        return await this.request('products.php', {
            method: 'POST',
            body: productData
        });
    }

    // --- UTILISATEURS ---
    static async register(userData) {
        return await this.request('users.php?action=register', {
            method: 'POST',
            body: userData
        });
    }

    static async login(email, password) {
        API._authCache = null;
        API._authPromise = null;

        return await this.request('users.php?action=login', {
            method: 'POST',
            body: { email, password }
        });
    }

    static async logout() {
        const result = await this.request('users.php?action=logout', {
            method: 'POST'
        });
        
        API._authCache = null;
        API._authPromise = null;

        return result;
    }

    static async getProfile() {
        return await this.request('users.php?action=profile');
    }

    // Cache local pour éviter de spammer la session check
    static async checkAuth(force = false) {
        if (!force && API._authCache) {
            return API._authCache;
        }

        if (!force && API._authPromise) {
            return API._authPromise;
        }

        API._authPromise = this.request('users.php?action=check')
            .then((data) => {
                API._authCache = data;
                API._authPromise = null;
                return data;
            })
            .catch((error) => {
                API._authPromise = null;
                throw error;
            });

        return API._authPromise;
    }

    // --- PANIER ---
    static async getCart() {
        return await this.request('cart.php');
    }

    static async addToCart(productId, quantity = 1) {
        return await this.request('cart.php', {
            method: 'POST',
            body: { product_id: productId, quantity }
        });
    }

    static async updateCartItem(productId, quantity) {
        return await this.request('cart.php', {
            method: 'PUT',
            body: { product_id: productId, quantity }
        });
    }

    static async removeFromCart(productId) {
        return await this.request(`cart.php?product_id=${productId}`, {
            method: 'DELETE'
        });
    }

    // --- COMMANDES ---
    static async createOrder(orderData) {
        return await this.request('orders.php', {
            method: 'POST',
            body: orderData
        });
    }

    static async getOrders() {
        return await this.request('orders.php');
    }

    static async getOrderDetails(orderId) {
        return await this.request(`admin.php?action=order_details&id=${orderId}`);
    }

    static async getUserOrderDetails(orderId) {
        return await this.request(`orders.php?id=${orderId}`);
    }

    // --- ADMIN ---
    static async getAllUsers() {
        return await this.request('admin.php?action=users');
    }

    static async getAllOrders() {
        return await this.request('admin.php?action=orders');
    }

    static async getAdminProducts() {
        return await this.request('admin.php?action=products');
    }

    static async deleteProduct(productId) {
        return await this.request(`admin.php?action=delete_product&id=${productId}`, {
            method: 'DELETE'
        });
    }

    static async updateProduct(productId, productData) {
        return await this.request('admin.php?action=update_product', {
            method: 'PUT',
            body: { id: productId, ...productData }
        });
    }

    static async updateOrderStatus(orderId, status) {
        return await this.request('admin.php?action=update_order', {
            method: 'PUT',
            body: { order_id: orderId, status }
        });
    }

    static async getCategories() {
        return await this.request('admin.php?action=categories');
    }

    static async uploadProductImage(file) {
        const formData = new FormData();
        formData.append('image', file);
        return await this.request('upload.php', {
            method: 'POST',
            body: formData
        });
    }

    static async getAdminStats() {
        const response = await this.request('admin.php?action=stats');
        return response.data || response;
    }

    // --- PAIEMENT ---
    static async processPayment(orderId, paymentMethod, paymentDetails = null) {
        return await this.request('payment.php?action=process', {
            method: 'POST',
            body: {
                order_id: orderId,
                payment_method: paymentMethod,
                payment_details: paymentDetails
            }
        });
    }

    static async verifyPayment(orderId) {
        return await this.request(`payment.php?action=verify&order_id=${orderId}`);
    }
}

API._authCache = null;
API._authPromise = null;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
}
