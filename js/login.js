document.addEventListener("DOMContentLoaded", function () {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;

  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const errorMessage = document.getElementById("errorMessage");

  if (!email || !password || !errorMessage) {
    return;
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    errorMessage.textContent = "";
    errorMessage.style.display = "none";

    if (email.value.trim() === "") {
      errorMessage.textContent = "Veuillez entrer votre adresse email.";
      errorMessage.style.display = "block";
      email.focus();
      return;
    }

    if (!email.value.includes("@")) {
      errorMessage.textContent = "Veuillez entrer une adresse email valide.";
      errorMessage.style.display = "block";
      email.focus();
      return;
    }

    if (password.value.trim() === "") {
      errorMessage.textContent = "Veuillez entrer votre mot de passe.";
      errorMessage.style.display = "block";
      password.focus();
      return;
    }

    try {
      const response = await API.login(email.value, password.value);

      if (response && response.success) {
        API._authCache = null;
        API._authPromise = null;

        const role = (response.user && response.user.role) || "";
        try {
          sessionStorage.setItem(
            "nachet_auth",
            JSON.stringify({
              logged_in: true,
              role: role === "admin" ? "admin" : "customer",
            })
          );
        } catch (e) {
          /* ignore */
        }

        if (role === "admin") {
          window.location.href = "admin.html";
          return;
        }

        const urlParams = new URLSearchParams(window.location.search);
        const redirect = urlParams.get("redirect");
        if (redirect === "checkout") {
          window.location.href = "checkout.html";
        } else {
          window.location.href = "index.html";
        }
      }
    } catch (error) {
      errorMessage.textContent =
        error.message || "Email ou mot de passe incorrect.";
      errorMessage.style.display = "block";
    }
  });
});
