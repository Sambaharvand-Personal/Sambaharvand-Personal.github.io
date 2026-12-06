// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Nav background on scroll
const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 20);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Mobile menu
const toggle = document.getElementById("navToggle");
const links = document.getElementById("navLinks");
const setMenu = (open) => {
  links.classList.toggle("open", open);
  nav.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Publications from Google Scholar (assets/data/publications.json, refreshed monthly).
// Shows the newest 5; "See all" expands the rest. If the file can't load, the
// static list in the HTML stays as a fallback.
const PUBS_VISIBLE = 5;
const pubList = document.getElementById("pubList");
const pubToggle = document.getElementById("pubToggle");

const pubEl = (p, hidden) => {
  const art = document.createElement("article");
  art.className = "pub" + (hidden ? " pub-extra" : "");
  if (hidden) art.hidden = true;

  const year = document.createElement("span");
  year.className = "pub-year";
  year.textContent = p.year || "";

  const body = document.createElement("div");
  body.className = "pub-body";

  const h3 = document.createElement("h3");
  h3.dir = "auto";
  const link = document.createElement("a");
  link.href = p.url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = p.title;
  h3.appendChild(link);

  body.appendChild(h3);
  for (const [cls, text] of [["pub-authors", p.authors], ["pub-venue", p.venue]]) {
    if (!text) continue;
    const line = document.createElement("p");
    line.className = cls;
    line.dir = "auto";
    line.textContent = text;
    body.appendChild(line);
  }
  if (p.citations > 0) {
    const c = document.createElement("span");
    c.className = "pub-cites";
    c.textContent = `Cited by ${p.citations}`;
    body.appendChild(c);
  }
  art.append(year, body);
  return art;
};

if (pubList) {
  fetch("assets/data/publications.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((data) => {
      const pubs = data.publications || [];
      if (!pubs.length) return;

      pubList.replaceChildren(...pubs.map((p, i) => pubEl(p, i >= PUBS_VISIBLE)));

      const stats = { count: data.count, ...(data.stats || {}) };
      document.querySelectorAll("[data-stat]").forEach((el) => {
        const v = stats[el.dataset.stat];
        if (v != null) el.textContent = Number(v).toLocaleString("en-US");
      });

      const updated = document.getElementById("pubUpdated");
      if (updated && data.updated) {
        const d = new Date(data.updated + "T00:00:00Z");
        updated.textContent = "List synced from Google Scholar in " +
          d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
      }

      const extra = pubs.length - PUBS_VISIBLE;
      if (extra > 0 && pubToggle) {
        const label = () => (pubToggle.getAttribute("aria-expanded") === "true"
          ? "Show fewer"
          : `See all ${pubs.length} publications`);
        pubToggle.textContent = label();
        pubToggle.hidden = false;
        pubToggle.addEventListener("click", () => {
          const open = pubToggle.getAttribute("aria-expanded") !== "true";
          pubToggle.setAttribute("aria-expanded", String(open));
          pubList.querySelectorAll(".pub-extra").forEach((el) => { el.hidden = !open; });
          pubToggle.textContent = label();
          if (!open) document.getElementById("research").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
        });
      }
    })
    .catch(() => { /* keep the static fallback list */ });
}

// Hero video: plays once (shards assemble, then smile) and holds on the final frame.
// Reduced-motion users see the finished portrait straight away.
const video = document.getElementById("heroVideo");
if (video) {
  if (reduceMotion) {
    video.removeAttribute("autoplay");
    video.pause();
    video.poster = video.dataset.final;
  } else {
    const p = video.play();
    if (p && p.catch) p.catch(() => { video.poster = video.dataset.final; });
  }
}
