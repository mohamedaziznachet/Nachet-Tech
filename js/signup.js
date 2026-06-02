document.addEventListener("DOMContentLoaded", function () {
    const signupForm = document.getElementById("signupForm");
    const errorMessage = document.getElementById("errorMessage");

    if (!signupForm) return;

    signupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const firstname = document.getElementById("firstname").value.trim();
        const lastname = document.getElementById("lastname").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const address = document.getElementById("address").value.trim();
        const city = document.getElementById("city").value.trim();
        const postal_code = document.getElementById("postal_code").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        // Reset error
        if (errorMessage) {
            errorMessage.style.display = "none";
            errorMessage.textContent = "";
        }

        // Validation
        if (!firstname || !lastname || !email || !password || !confirmPassword) {
            showError("Veuillez remplir tous les champs obligatoires (*).");
            return;
        }

        if (!email.includes("@")) {
            showError("Veuillez entrer une adresse email valide.");
            return;
        }

        if (password.length < 8) {
            showError("Le mot de passe doit contenir au moins 8 caractères.");
            return;
        }

        if (password !== confirmPassword) {
            showError("Les mots de passe ne correspondent pas.");
            return;
        }

        try {
            const userData = {
                firstname: firstname,
                lastname: lastname,
                email: email,
                password: password,
                phone: phone,
                address: address,
                city: city,
                postal_code: postal_code
            };

            const result = await API.register(userData);

            if (result && result.success) {
                if (window.showToast) {
                    window.showToast("Inscription réussie ! Redirection vers la page de connexion...", "success");
                } else {
                    alert("Inscription réussie ! Redirection...");
                }
                setTimeout(() => {
                    window.location.href = "login.html";
                }, 2000);
            } else {
                showError(result.message || "Erreur lors de l'inscription");
            }
        } catch (error) {
            showError(error.message || "Une erreur est survenue lors de l'inscription.");
        }
    });

    function showError(message) {
        if (errorMessage) {
            errorMessage.textContent = message;
            errorMessage.style.display = "block";
        } else {
            alert(message);
        }
    }
});
