/* ===== Mobile menu ===== */
const burger = document.getElementById("burger");
const menu = document.getElementById("menu");

if (burger && menu) {
  burger.addEventListener("click", () => menu.classList.toggle("open"));
  menu.querySelectorAll("a").forEach(link =>
    link.addEventListener("click", () => menu.classList.remove("open"))
  );
}

/* ===== Helpers ===== */
const CATEGORY_LABELS = {
  bots: "Discord Bots",
  websites: "Websites",
  design: "Graphic Design",
  mta: "MTA",
  tweaks: "Windows Tweaks"
};

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

const safeUrl = (u = "") => (/^(https?:\/\/|images\/|\/api\/img\/)/i.test(u) ? u : "");

/* ===== Site data (server first, local fallback for previews) ===== */
let _sitePromise = null;
function loadSite() {
  if (!_sitePromise) {
    _sitePromise = fetch("/api/data")
      .then(r => { if (!r.ok) throw new Error("no api"); return r.json(); })
      .catch(() => (typeof SITE_DATA !== "undefined" ? SITE_DATA : { works: [], team: [], reviews: [] }));
  }
  return _sitePromise;
}

/* ===== Our Work ===== */
(function () {
  const grid = document.getElementById("works-grid");
  if (!grid) return;

  const filters = document.querySelectorAll(".filter-btn");

  loadSite().then(site => {
    const works = site.works || [];

    function render(filter) {
      const list = filter === "all" ? works : works.filter(w => w.category === filter);

      if (!list.length) {
        grid.innerHTML = '<p class="empty">No projects here yet.</p>';
        return;
      }

      grid.innerHTML = list.map(w => {
        const img = safeUrl(w.image);
        const link = safeUrl(w.link);
        const label = CATEGORY_LABELS[w.category] || w.category || "";
        return `
          <article class="work-card">
            <div class="work-thumb">
              <span class="ph">${esc((w.title || "?").charAt(0))}</span>
              ${img ? `<img src="${esc(img)}" alt="${esc(w.title)}" loading="lazy">` : ""}
              <span class="work-tag">${esc(label)}</span>
            </div>
            <div class="work-body">
              <h3>${esc(w.title)}</h3>
              <p>${esc(w.description)}</p>
              ${link ? `<a class="work-link" href="${esc(link)}" target="_blank" rel="noopener">View project →</a>` : ""}
            </div>
          </article>`;
      }).join("");

      grid.querySelectorAll(".work-thumb img").forEach(i =>
        i.addEventListener("error", () => i.remove())
      );
    }

    filters.forEach(btn =>
      btn.addEventListener("click", () => {
        filters.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        render(btn.dataset.filter);
      })
    );

    render("all");
  });
})();

/* ===== Our Team (avatar + status from Discord via Lanyard) ===== */
(function () {
  const grid = document.getElementById("team-grid");
  if (!grid) return;

  const STATUS = {
    online:  ["Online", "#23a55a"],
    idle:    ["Idle", "#f0b232"],
    dnd:     ["Do Not Disturb", "#f23f43"],
    offline: ["Offline", "#80848e"]
  };

  async function updatePresence(card) {
    const id = card.dataset.id;
    if (!/^\d{15,25}$/.test(id)) return;

    try {
      const r = await fetch("https://api.lanyard.rest/v1/users/" + id);
      const j = await r.json();
      if (!j.success) return;

      const [label, color] = STATUS[j.data.discord_status] || STATUS.offline;
      card.style.setProperty("--st", color);
      card.querySelector(".presence").textContent = label;

      const user = j.data.discord_user || {};
      const box = card.querySelector(".avatar");
      if (user.avatar && /^\w+$/.test(user.avatar) && !box.querySelector("img")) {
        const ext = user.avatar.startsWith("a_") ? "gif" : "png";
        const img = new Image();
        img.alt = card.querySelector("h3").textContent;
        img.src = `https://cdn.discordapp.com/avatars/${id}/${user.avatar}.${ext}?size=256`;
        img.addEventListener("error", () => img.remove());
        box.appendChild(img);
      }
    } catch { /* keep defaults */ }
  }

  loadSite().then(site => {
    const team = site.team || [];

    if (!team.length) {
      grid.innerHTML = '<p class="empty">Team coming soon.</p>';
      return;
    }

    grid.innerHTML = team.map(m => `
      <article class="team-card" data-id="${esc(m.discordId || "")}">
        <div class="avatar-wrap">
          <div class="avatar"><span>${esc((m.name || "?").charAt(0).toUpperCase())}</span></div>
          <span class="status-dot"></span>
        </div>
        <h3>${esc(m.name)}</h3>
        <span class="role">${esc(m.role)}</span>
        <div class="presence"></div>
      </article>`).join("");

    const cards = [...grid.querySelectorAll(".team-card")];
    const refresh = () => cards.forEach(updatePresence);
    refresh();
    setInterval(refresh, 60000);
  });
})();

/* ===== Customer Reviews (added under the Team section on the About page) ===== */
(function () {
  const teamGrid = document.getElementById("team-grid");
  if (!teamGrid) return;
  const teamSection = teamGrid.closest("section");
  if (!teamSection) return;

  const section = document.createElement("section");
  section.className = "reviews";
  section.innerHTML = `
    <div class="container">
      <div class="svc-panel reviews-panel">
        <h2 class="svc-title">Customer Reviews</h2>
        <div class="reviews-grid" id="reviews-grid"></div>
      </div>
    </div>`;
  teamSection.after(section);

  loadSite().then(site => {
    const list = site.reviews || [];
    if (!list.length) { section.remove(); return; }

    const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

    const grid = section.querySelector("#reviews-grid");
    grid.innerHTML = list.map(r => {
      const n = Math.min(5, Math.max(1, Number(r.rating) || 5));
      const id = /^\d{15,25}$/.test(r.discordId || "") ? r.discordId : "";
      return `
        <article class="review-card">
          <div class="stars" role="img" aria-label="${n} out of 5">${stars(n)}</div>
          <p class="review-text">“${esc(r.text)}”</p>
          <div class="review-user">
            <div class="r-av">
              <span>${esc((r.name || "?").charAt(0).toUpperCase())}</span>
              ${id ? `<img src="https://api.lanyard.rest/${id}.png" alt="" loading="lazy">` : ""}
            </div>
            <div>
              <strong>${esc(r.name)}</strong>
              <small>${esc(CATEGORY_LABELS[r.service] || "Verified customer")}</small>
            </div>
          </div>
        </article>`;
    }).join("");

    grid.querySelectorAll(".r-av img").forEach(i =>
      i.addEventListener("error", () => i.remove())
    );
  });
})();
