// Gestionnaire du panier (avec fallback localStorage)
// Mohamed Aziz Nachet

class CartManager {
    constructor() {
        this.isLoggedIn = false;
        this._cartCache = null;
        this._cartPromise = null;
        this.initPromise = this.init();
    }

    async init() {
        try {
            const authCheck = await API.checkAuth();
            this.isLoggedIn = authCheck.logged_in || false;
        } catch (error) {
            console.log('Erreur auth check, utilisation panier local');
            this.isLoggedIn = false;
        }
    }

    // Récupérer le panier (BDD si connecté, localStorage sinon)
    async getCart(force = false) {
        await this.initPromise;
        if (!force && this._cartCache) {
            return this._cartCache;
        }

        if (!force && this._cartPromise) {
            return this._cartPromise;
        }

        const loadCart = async () => {
            if (this.isLoggedIn) {
                try {
                    const response = await API.getCart();
                    return response.data || [];
                } catch (error) {
                    console.error('Erreur API panier, utilisation panier local:', error);
                    return this.getLocalCart();
                }
            } else {
                return this.getLocalCart();
            }
        };

        this._cartPromise = loadCart()
            .then((cart) => {
                this._cartCache = cart;
                this._cartPromise = null;
                return cart;
            })
            .catch((error) => {
                this._cartPromise = null;
                throw error;
            });

        return this._cartPromise;
    }

    getLocalCart() {
        const cart = localStorage.getItem('cart');
        return cart ? JSON.parse(cart) : [];
    }

    // Ajouter un produit au panier
    async addToCart(productId, productName, price, quantity = 1, image = null) {
        await this.initPromise;
        if (this.isLoggedIn) {
            try {
                await API.addToCart(productId, quantity);
                this._cartCache = null;
                this._cartPromise = null;
                return { success: true, message: `${productName} a été ajouté au panier !` };
            } catch (error) {
                console.error('Erreur API addToCart:', error);
                return this.addToLocalCart(productId, productName, price, quantity, image);
            }
        } else {
            return this.addToLocalCart(productId, productName, price, quantity, image);
        }
    }

    addToLocalCart(productId, productName, price, quantity, image = null) {
        let cart = this.getLocalCart();
        const existingItemIndex = cart.findIndex(item => (item.id === productId || item.product_id === productId));

        if (existingItemIndex > -1) {
            cart[existingItemIndex].quantity += quantity;
            if (!cart[existingItemIndex].image && image) {
                cart[existingItemIndex].image = image;
            }
        } else {
            cart.push({
                id: productId,
                product_id: productId,
                name: productName,
                price: parseFloat(price),
                quantity,
                image: image || null
            });
        }

        localStorage.setItem('cart', JSON.stringify(cart));
        this._cartCache = cart;
        return { success: true, message: `${productName} a été ajouté au panier !` };
    }

    // Mettre à jour la quantité d'un produit
    async updateQuantity(productId, quantity) {
        await this.initPromise;
        if (this.isLoggedIn) {
            try {
                await API.updateCartItem(productId, quantity);
                this._cartCache = null;
                this._cartPromise = null;
                return { success: true };
            } catch (error) {
                console.error('Erreur API updateQuantity:', error);
                return this.updateLocalCartQuantity(productId, quantity);
            }
        } else {
            return this.updateLocalCartQuantity(productId, quantity);
        }
    }

    updateLocalCartQuantity(productId, quantity) {
        let cart = this.getLocalCart();
        const itemIndex = cart.findIndex(item => (item.id === productId || item.product_id === productId));

        if (itemIndex > -1) {
            cart[itemIndex].quantity = Math.max(1, Math.min(10, quantity));
            localStorage.setItem('cart', JSON.stringify(cart));
            this._cartCache = cart;
            return { success: true };
        }
        return { success: false };
    }

    // Supprimer un produit du panier
    async removeFromCart(productId) {
        await this.initPromise;
        if (this.isLoggedIn) {
            try {
                await API.removeFromCart(productId);
                this._cartCache = null;
                this._cartPromise = null;
                return { success: true };
            } catch (error) {
                console.error('Erreur API removeFromCart:', error);
                return this.removeFromLocalCart(productId);
            }
        } else {
            return this.removeFromLocalCart(productId);
        }
    }

    removeFromLocalCart(productId) {
        let cart = this.getLocalCart();
        cart = cart.filter(item => (item.id !== productId && item.product_id !== productId));
        localStorage.setItem('cart', JSON.stringify(cart));
        this._cartCache = cart;
        return { success: true };
    }

    // Compter le nombre total d'articles
    async getCartCount() {
        const cart = await this.getCart();
        return cart.reduce((sum, item) => sum + item.quantity, 0);
    }

    // Calculer le sous-total du panier
    async getCartSubtotal() {
        const cart = await this.getCart();
        return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }

    // Vider le panier
    async clearCart() {
        await this.initPromise;
        if (this.isLoggedIn) {
            const cart = await this.getCart();
            for (const item of cart) {
                try {
                    await API.removeFromCart(item.product_id || item.id);
                } catch (error) {
                    console.error('Erreur lors du vidage du panier:', error);
                }
            }
        }
        localStorage.removeItem('cart');
        this._cartCache = [];
        this._cartPromise = null;
    }
}

const cartManager = new CartManager();
