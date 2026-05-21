document.addEventListener("DOMContentLoaded", async () => {
  const current = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  document.querySelectorAll(".nav-link").forEach(a => {
    const v = (a.getAttribute("data-nav") || "").toLowerCase();
    if (v === current) a.classList.add("active");
  });

  const hello = document.getElementById("hello");
  const loginBtn = document.getElementById("loginBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const authOnly = document.querySelectorAll("[data-auth-only]");

  async function refreshUser() {
    try {
      const me = await API.me();
      if (hello) {
        hello.style.display = "";
        hello.textContent = `${me.nickname}`;
      }
      if (loginBtn) loginBtn.style.display = "none";
      if (logoutBtn) logoutBtn.style.display = "";
      authOnly.forEach(el => el.style.display = "");
      document.documentElement.dataset.auth = "1";
    } catch {
      if (hello) hello.style.display = "none";
      if (loginBtn) loginBtn.style.display = "";
      if (logoutBtn) logoutBtn.style.display = "none";
      authOnly.forEach(el => el.style.display = "none");
      document.documentElement.dataset.auth = "0";
    }
  }

  logoutBtn?.addEventListener("click", () => {
    API.setToken(null);
    window.location.href = "/index.html";
  });

  if (window.Cart) Cart.updateBadge();
  window.addEventListener("cart:change", () => window.Cart && Cart.updateBadge());

  await refreshUser();
});
