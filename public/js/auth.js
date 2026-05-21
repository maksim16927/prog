document.addEventListener("DOMContentLoaded", () => {
  const tabs = document.querySelectorAll(".tab");
  const forms = {
    login: document.getElementById("loginForm"),
    register: document.getElementById("registerForm"),
  };
  const errBox = document.getElementById("authError");
  const okBox = document.getElementById("authSuccess");

  function showError(msg) {
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.style.display = "block";
    if (okBox) okBox.style.display = "none";
  }
  function showOk(msg) {
    if (!okBox) return;
    okBox.textContent = msg;
    okBox.style.display = "block";
    if (errBox) errBox.style.display = "none";
  }

  tabs.forEach(t => {
    t.addEventListener("click", () => {
      tabs.forEach(x => x.classList.remove("active"));
      t.classList.add("active");
      const key = t.dataset.tab;
      Object.values(forms).forEach(f => f?.classList.remove("active"));
      forms[key]?.classList.add("active");
      if (errBox) errBox.style.display = "none";
      if (okBox) okBox.style.display = "none";
    });
  });

  forms.login?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      const data = await API.request("/api/auth/login", { method: "POST", body: { email, password }, auth: false });
      API.setToken(data.token);
      showOk("Успешный вход. Перенаправляю…");
      setTimeout(() => (window.location.href = "/index.html"), 600);
    } catch (err) {
      showError(err.message || "Ошибка входа");
    }
  });

  forms.register?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const nickname = document.getElementById("regNickname").value.trim();
      const email = document.getElementById("regEmail").value.trim();
      const password = document.getElementById("regPassword").value;
      const data = await API.request("/api/auth/register", { method: "POST", body: { nickname, email, password }, auth: false });
      API.setToken(data.token);
      showOk("Регистрация успешна. Перенаправляю…");
      setTimeout(() => (window.location.href = "/index.html"), 600);
    } catch (err) {
      showError(err.message || "Ошибка регистрации");
    }
  });
});
