// Gestion et mise à jour de la navigation
// Mohamed Aziz Nachet

(function applyEarlyAuthNav() {
    try {
        const raw = sessionStorage.getItem('nachet_auth');
        if (!raw) return;
        const auth = JSON.parse(raw);
        if (!auth.logged_in) return;
        document.documentElement.classList.add('auth-logged-in');
        if (auth.role === 'admin') {
            document.documentElement.classList.add('auth-admin');
        }
    } catch (e) {
        /* ignore */
    }
})();

document.addEventListener("DOMContentLoaded", async function () {
    await updateNavigation();
    await redirectIfLoggedInOnAuthPages();
});

function isAdminRole(role) {
    const r = String(role || "").toLowerCase();
    return r === "admin" || r === "super_admin" || r === "moderator" || r === "manager";
}

async function redirectIfLoggedInOnAuthPages() {
    const page = window.location.pathname.split("/").pop() || "";
    if (page !== "login.html" && page !== "signup.html") return;

    try {
        const authCheck = await API.checkAuth();
        if (authCheck && authCheck.logged_in) {
            if (authCheck.user && isAdminRole(authCheck.user.role)) {
                window.location.href = "admin.html";
                return;
            }
            if (page === "signup.html") {
                window.location.href = "index.html";
                return;
            }
        }
    } catch (e) {
        /* ignore */
    }
}

function setNavVisible(el, visible) {
    if (!el) return;
    el.style.display = visible ? 'inline-block' : 'none';
    if (visible) {
        el.removeAttribute('hidden');
        el.classList.remove('nav-hidden');
    } else {
        el.setAttribute('hidden', '');
        el.classList.add('nav-hidden');
    }
}

function hideSignupAndLoginLinks() {
    document.querySelectorAll(
        '#navSignup, #navLogin, a.nav-guest, header nav a[href*="signup.html"], header nav a[href="login.html"]'
    ).forEach((el) => setNavVisible(el, false));
}

function syncAuthHtmlClass(isLoggedIn, isAdmin) {
    const html = document.documentElement;
    html.classList.toggle('auth-logged-in', isLoggedIn);
    html.classList.toggle('auth-admin', isAdmin);
    try {
        if (isLoggedIn) {
            sessionStorage.setItem(
                'nachet_auth',
                JSON.stringify({ logged_in: true, role: isAdmin ? 'admin' : 'customer' })
            );
        } else {
            sessionStorage.removeItem('nachet_auth');
        }
    } catch (e) {
        /* ignore */
    }
}

async function updateNavigation() {
    try {
        const authCheck = await API.checkAuth(true);
        const navLogin = document.getElementById('navLogin');
        const navSignup = document.getElementById('navSignup');
        const navAdmin = document.getElementById('navAdmin');
        const navCart = document.getElementById('navCart');
        const navOrders = document.getElementById('navOrders');
        const signupFormLink = document.getElementById('signupFormLink');
        const nav = document.querySelector('header nav');

        const isLoggedIn = !!(authCheck && authCheck.logged_in);
        const role =
            authCheck && authCheck.user
                ? authCheck.user.role || 'customer'
                : isLoggedIn
                ? 'customer'
                : '';
        const isAdmin = isLoggedIn && isAdminRole(role);

        document.body.classList.toggle('is-logged-in', isLoggedIn);
        document.body.classList.toggle('is-admin', isAdmin);
        document.body.classList.toggle('is-customer', isLoggedIn && !isAdmin);
        syncAuthHtmlClass(isLoggedIn, isAdmin);

        if (isLoggedIn) {
            hideSignupAndLoginLinks();
            if (signupFormLink) setNavVisible(signupFormLink, false);

            setNavVisible(navAdmin, isAdmin);

            if (navOrders) {
                setNavVisible(navOrders, !isAdmin);
            }

            if (nav && !document.getElementById('navLogout')) {
                const logoutLink = document.createElement('a');
                logoutLink.id = 'navLogout';
                logoutLink.href = '#';
                logoutLink.textContent = 'Déconnexion';
                logoutLink.onclick = function (e) {
                    e.preventDefault();
                    logout();
                };
                logoutLink.style.color = '#d93025';
                nav.appendChild(logoutLink);
            }
        } else {
            setNavVisible(navLogin, true);
            if (navLogin) {
                navLogin.textContent = 'Login';
                navLogin.href = 'login.html';
            }
            setNavVisible(navSignup, true);
            if (signupFormLink) setNavVisible(signupFormLink, true);
            setNavVisible(navAdmin, false);

            if (navOrders) setNavVisible(navOrders, false);

            const navLogout = document.getElementById('navLogout');
            if (navLogout) navLogout.remove();
        }

        // Nombre de produits panier
        if (navCart) {
            try {
                const count = await cartManager.getCartCount();
                navCart.textContent = `Panier (${count || 0})`;
            } catch (error) {
                try {
                    const cart = JSON.parse(localStorage.getItem('cart')) || [];
                    const count = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
                    navCart.textContent = `Panier (${count})`;
                } catch (e) {
                    navCart.textContent = 'Panier (0)';
                }
            }
        }
    } catch (error) {
        console.error('Erreur de mise à jour navigation:', error);
        const navCart = document.getElementById('navCart');
        if (navCart) {
            try {
                const cart = JSON.parse(localStorage.getItem('cart')) || [];
                const count = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
                navCart.textContent = `Panier (${count})`;
            } catch (e) {
                navCart.textContent = 'Panier (0)';
            }
        }
    }
}

async function logout() {
    try {
        await API.logout();
    } catch (error) {
        console.error('Erreur déconnexion:', error);
    }
    API._authCache = null;
    API._authPromise = null;
    try {
        localStorage.removeItem('cart');
        sessionStorage.removeItem('nachet_auth');
    } catch (e) {
        /* ignore */
    }
    window.location.href = 'index.html';
}

window.updateNavigation = updateNavigation;
