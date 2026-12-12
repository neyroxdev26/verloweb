(function () {
  const TOKEN_KEY = "verlo_admin_token";
  let changed = false;

  /* ---------- Build the panel ---------- */
  const root = document.createElement("div");
  root.className = "adm-overlay";
  root.hidden = true;
  root.innerHTML = `
    <div class="adm-box" role="dialog" aria-modal="true" aria-label="Admin panel">
      <button class="adm-x" type="button" data-close aria-label="Close">×</button>

      <div id="adm-login">
        <h2>Admin Login</h2>
        <form id="adm-login-form">
          <input id="adm-user" type="text" placeholder="Username" autocomplete="username" required>
          <input id="adm-pass" type="password" placeholder="Password" autocomplete="current-password" required>
          <button class="adm-btn" type="submit">Log in</button>
          <p class="adm-msg err" id="adm-login-msg"></p>
        </form>
      </div>

      <div id="adm-main" hidden>
        <div class="adm-head">
          <h2>Control Panel</h2>
          <button type="button" class="adm-link" id="adm-logout">Log out</button>
        </div>

        <div class="adm-tabs">
          <button type="button" class="adm-tab active" data-tab="works">Works</button>
          <button type="button" class="adm-tab" data-tab="team">Team</button>
          <button type="button" class="adm-tab" data-tab="reviews">Reviews</button>
        </div>

        <section id="adm-tab-works">
          <form id="adm-work-form" class="adm-form">
            <input id="adm-w-title" placeholder="Project title" maxlength="80" required>
            <select id="adm-w-cat">
              <option value="bots">Discord Bots</option>
              <option value="websites">Websites</option>
              <option value="design">Graphic Design</option>
              <option value="mta">MTA</option>
              <option value="tweaks">Windows Tweaks</option>
            </select>
            <textarea id="adm-w-desc" rows="2" maxlength="300" placeholder="Short description"></textarea>
            <input id="adm-w-link" placeholder="Project link (optional) https://..." maxlength="300">
            <input id="adm-w-img" type="file" accept="image/*">
            <button class="adm-btn" type="submit">Add work</button>
          </form>
          <div id="adm-works-list" class="adm-list"></div>
        </section>

        <section id="adm-tab-team" hidden>
          <form id="adm-team-form" class="adm-form">
            <input id="adm-m-id" placeholder="Discord ID (numbers only)" inputmode="numeric" required>
            <input id="adm-m-role" placeholder="Role (e.g. Founder, Developer)" maxlength="40" required>
            <input id="adm-m-name" placeholder="Name (optional, uses Discord name if empty)" maxlength="40">
            <p class="adm-hint">The member must join the Lanyard Discord server first, so their avatar and status can show.</p>
            <button class="adm-btn" type="submit">Add member</button>
          </form>
          <div id="adm-team-list" class="adm-list"></div>
        </section>

        <section id="adm-tab-reviews" hidden>
          <form id="adm-review-form" class="adm-form">
            <input id="adm-r-name" placeholder="Customer name" maxlength="40" required>
            <select id="adm-r-rating">
              <option value="5">★★★★★ (5)</option>
              <option value="4">★★★★ (4)</option>
              <option value="3">★★★ (3)</option>
              <option value="2">★★ (2)</option>
              <option value="1">★ (1)</option>
            </select>
            <select id="adm-r-service">
              <option value="">Service (optional)</option>
              <option value="bots">Discord Bots</option>
              <option value="websites">Websites</option>
              <option value="design">Graphic Design</option>
              <option value="mta">MTA</option>
              <option value="tweaks">Windows Tweaks</option>
            </select>
            <input id="adm-r-id" placeholder="Customer Discord ID (optional, for the avatar)" inputmode="numeric">
            <textarea id="adm-r-text" rows="3" maxlength="400" placeholder="Review text" required></textarea>
            <p class="adm-hint">Only add real reviews from real customers.</p>
            <button class="adm-btn" type="submit">Add review</button>
          </form>
          <div id="adm-reviews-list" class="adm-list"></div>
        </section>

        <p class="adm-msg" id="adm-msg"></p>
      </div>
    </div>`;
  document.body.appendChild(root);

  const $ = (id) => root.querySelector("#" + id);

  /* ---------- Helpers ---------- */
  function flash(text, isErr) {
    const el = $("adm-msg");
    el.textContent = text;
    el.className = "adm-msg" + (isErr ? " err" : "");
  }

  async function api(action, payload = {}) {
    const token = sessionStorage.getItem(TOKEN_KEY) || "";
    const r = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ action, ...payload })
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) {
      logout();
      throw new Error("Session expired. Please log in again.");
    }
    if (!r.ok) throw new Error(j.error || "Request failed");
    return j;
  }

  function fileToDataUrl(file, maxW = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#0a0a0a";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read this image")); };
      img.src = url;
    });
  }

  /* ---------- Rendering ---------- */
  function render(data) {
    const works = data.works || [];
    const team = data.team || [];
    const reviews = data.reviews || [];

    $("adm-works-list").innerHTML = works.map(w => `
      <div class="adm-item">
        <div class="adm-av"><span>${esc((w.title || "?").charAt(0))}</span>${
          safeUrl(w.image) ? `<img src="${esc(safeUrl(w.image))}" alt="">` : ""}</div>
        <div class="adm-info">
          <strong>${esc(w.title)}</strong>
          <small>${esc(CATEGORY_LABELS[w.category] || w.category)}</small>
        </div>
        <button type="button" class="adm-del" data-del-work="${esc(w.id)}">Delete</button>
      </div>`).join("") || '<p class="adm-empty">No works yet.</p>';

    $("adm-team-list").innerHTML = team.map(m => `
      <div class="adm-item">
        <div class="adm-av round"><span>${esc((m.name || "?").charAt(0).toUpperCase())}</span>
          <img src="https://api.lanyard.rest/${esc(m.discordId)}.png" alt=""></div>
        <div class="adm-info">
          <strong>${esc(m.name)}</strong>
          <small>${esc(m.role)} · ${esc(m.discordId)}</small>
        </div>
        <button type="button" class="adm-del" data-del-member="${esc(m.discordId)}">Delete</button>
      </div>`).join("") || '<p class="adm-empty">No members yet.</p>';

    $("adm-reviews-list").innerHTML = reviews.map(r => `
      <div class="adm-item">
        <div class="adm-av round"><span>${esc((r.name || "?").charAt(0).toUpperCase())}</span>${
          r.discordId ? `<img src="https://api.lanyard.rest/${esc(r.discordId)}.png" alt="">` : ""}</div>
        <div class="adm-info">
          <strong>${esc(r.name)} · ${"★".repeat(Number(r.rating) || 0)}</strong>
          <small>${esc(r.text)}</small>
        </div>
        <button type="button" class="adm-del" data-del-review="${esc(r.id)}">Delete</button>
      </div>`).join("") || '<p class="adm-empty">No reviews yet.</p>';

    root.querySelectorAll(".adm-av img").forEach(i =>
      i.addEventListener("error", () => i.remove())
    );
  }

  /* ---------- Open / close / auth ---------- */
  function showLogin() {
    $("adm-main").hidden = true;
    $("adm-login").hidden = false;
  }

  async function showMain() {
    const res = await api("list");
    $("adm-login").hidden = true;
    $("adm-main").hidden = false;
    flash("");
    render(res.data);
  }

  async function open() {
    root.hidden = false;
    document.body.style.overflow = "hidden";
    if (sessionStorage.getItem(TOKEN_KEY)) {
      try { await showMain(); return; } catch { /* fall through to login */ }
    }
    showLogin();
  }

  function close() {
    root.hidden = true;
    document.body.style.overflow = "";
    if (changed) location.reload();
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
  }

  /* ---------- Events ---------- */
  root.addEventListener("click", async (e) => {
    if (e.target === root || e.target.closest("[data-close]")) return close();

    const tab = e.target.closest("[data-tab]");
    if (tab) {
      root.querySelectorAll(".adm-tab").forEach(t => t.classList.toggle("active", t === tab));
      ["works", "team", "reviews"].forEach(n => {
        $("adm-tab-" + n).hidden = tab.dataset.tab !== n;
      });
      return;
    }

    const delWork = e.target.closest("[data-del-work]");
    const delMember = e.target.closest("[data-del-member]");
    const delReview = e.target.closest("[data-del-review]");
    if (delWork || delMember || delReview) {
      if (!confirm("Delete this item?")) return;
      try {
        let res;
        if (delWork) res = await api("deleteWork", { id: delWork.dataset.delWork });
        else if (delMember) res = await api("deleteMember", { discordId: delMember.dataset.delMember });
        else res = await api("deleteReview", { id: delReview.dataset.delReview });
        changed = true;
        render(res.data);
        flash("Deleted ✓");
      } catch (err) { flash(err.message, true); }
    }
  });

  $("adm-logout").addEventListener("click", logout);

  $("adm-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("adm-login-msg");
    msg.textContent = "";
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: $("adm-user").value, password: $("adm-pass").value })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { msg.textContent = j.error || "Login failed"; return; }
      sessionStorage.setItem(TOKEN_KEY, j.token);
      $("adm-pass").value = "";
      await showMain();
    } catch {
      msg.textContent = "Could not reach the server";
    }
  });

  $("adm-work-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const file = $("adm-w-img").files[0];
      const image = file ? await fileToDataUrl(file) : "";
      const res = await api("addWork", {
        title: $("adm-w-title").value,
        category: $("adm-w-cat").value,
        description: $("adm-w-desc").value,
        link: $("adm-w-link").value,
        image
      });
      e.target.reset();
      changed = true;
      render(res.data);
      flash("Work added ✓");
    } catch (err) { flash(err.message, true); }
    btn.disabled = false;
  });

  $("adm-team-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const res = await api("addMember", {
        discordId: $("adm-m-id").value.trim(),
        role: $("adm-m-role").value,
        name: $("adm-m-name").value
      });
      e.target.reset();
      changed = true;
      render(res.data);
      flash("Member added ✓");
    } catch (err) { flash(err.message, true); }
    btn.disabled = false;
  });

  $("adm-review-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const res = await api("addReview", {
        name: $("adm-r-name").value,
        rating: $("adm-r-rating").value,
        service: $("adm-r-service").value,
        discordId: $("adm-r-id").value.trim(),
        text: $("adm-r-text").value
      });
      e.target.reset();
      changed = true;
      render(res.data);
      flash("Review added ✓");
    } catch (err) { flash(err.message, true); }
    btn.disabled = false;
  });

  /* ---------- Shortcut: Ctrl + Shift + L ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === "KeyL") {
      e.preventDefault();
      root.hidden ? open() : close();
    }
    if (e.key === "Escape" && !root.hidden) close();
  });

  /* ---------- Mobile: tap the bottom strip 5 times ---------- */
  const copy = document.querySelector(".footer-bottom");
  if (copy) {
    let taps = 0, timer;
    copy.addEventListener("click", () => {
      taps++;
      clearTimeout(timer);
      timer = setTimeout(() => (taps = 0), 2000);
      if (taps >= 5) { taps = 0; open(); }
    });
  }
})();
