(() => {
  const topRight = document.querySelector(".top-right");
  if (!topRight) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "auth-button";
  button.textContent = "Sign in";
  topRight.insertBefore(button, topRight.querySelector(".avatar"));

  const billingButton = document.createElement("button");
  billingButton.type = "button";
  billingButton.className = "auth-button billing-button";
  billingButton.hidden = true;
  billingButton.textContent = "Subscribe";
  topRight.insertBefore(billingButton, button);

  const backdrop = document.createElement("div");
  backdrop.className = "auth-backdrop";
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <section class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button class="auth-close" type="button" aria-label="Close">×</button>
      <div class="section-kicker">HACKER C ACCOUNT</div>
      <h2 id="auth-title">Sign in</h2>
      <form id="auth-form">
        <label class="field full auth-name-field" hidden><span>Name</span><input name="name" maxlength="80" autocomplete="name"></label>
        <label class="field full"><span>Email</span><input name="email" type="email" required maxlength="254" autocomplete="email"></label>
        <label class="field full"><span>Password</span><input name="password" type="password" required minlength="8" autocomplete="current-password"></label>
        <p class="auth-feedback" role="alert"></p>
        <button class="primary-button auth-submit" type="submit">Sign in</button>
      </form>
      <button class="auth-switch" type="button">Create an account</button>
    </section>`;
  document.body.appendChild(backdrop);

  const title = backdrop.querySelector("#auth-title");
  const form = backdrop.querySelector("#auth-form");
  const nameField = backdrop.querySelector(".auth-name-field");
  const password = form.elements.password;
  const switchButton = backdrop.querySelector(".auth-switch");
  const feedback = backdrop.querySelector(".auth-feedback");
  let mode = "login";
  let currentUser = null;

  function open() {
    backdrop.hidden = false;
    feedback.textContent = "";
  }

  function close() {
    backdrop.hidden = true;
  }

  function setMode(nextMode) {
    mode = nextMode;
    title.textContent = mode === "login" ? "Sign in" : "Create account";
    nameField.hidden = mode === "login";
    password.autocomplete = mode === "login" ? "current-password" : "new-password";
    backdrop.querySelector(".auth-submit").textContent = mode === "login" ? "Sign in" : "Create account";
    switchButton.textContent = mode === "login" ? "Create an account" : "Already have an account";
  }

  async function refreshUser() {
    try {
      const response = await fetch("/api/auth/me", { credentials: "same-origin" });
      const data = await response.json();
      currentUser = data.user;
      button.textContent = currentUser
        ? `${currentUser.name}${currentUser.role === "admin" ? " · Admin" : ""}`
        : "Sign in";
      button.dataset.userRole = currentUser?.role || "";
      document.documentElement.dataset.userRole = currentUser?.role || "";
      billingButton.hidden = !currentUser || currentUser.role === "admin";
      if (currentUser) {
        try {
          const billingResponse = await fetch("/api/billing/status", { credentials: "same-origin" });
          const billing = await billingResponse.json();
          billingButton.textContent = billing.subscribed ? "Manage plan" : "Subscribe";
        } catch {}
      }
    } catch {
      currentUser = null;
      button.textContent = "Sign in";
    }
  }

  button.addEventListener("click", async () => {
    if (currentUser) {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      await refreshUser();
      location.reload();
    } else {
      open();
    }
  });
  billingButton.addEventListener("click", async () => {
    if (!currentUser) {
      open();
      return;
    }
    try {
      const statusResponse = await fetch("/api/billing/status", { credentials: "same-origin" });
      const status = await statusResponse.json();
      if (!status.configured) {
        alert("Stripe subscriptions are not configured yet.");
        return;
      }
      const endpoint = status.subscribed ? "/api/billing/portal" : "/api/billing/checkout";
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to open billing.");
      window.location.assign(data.url);
    } catch (error) {
      alert(error.message);
    }
  });
  backdrop.querySelector(".auth-close").addEventListener("click", close);
  backdrop.addEventListener("click", event => {
    if (event.target === backdrop) close();
  });
  switchButton.addEventListener("click", () => setMode(mode === "login" ? "register" : "login"));

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const formData = new FormData(form);
    const payload = {
      email: String(formData.get("email") || ""),
      password: String(formData.get("password") || "")
    };
    if (mode === "register") payload.name = String(formData.get("name") || "");
    feedback.textContent = "";
    try {
      const response = await fetch(`/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to sign in.");
      await refreshUser();
      close();
      location.reload();
    } catch (error) {
      feedback.textContent = error.message;
    }
  });

  window.HACKER_C_AUTH = {
    refreshUser,
    getUser: () => currentUser
  };
  refreshUser();
})();
