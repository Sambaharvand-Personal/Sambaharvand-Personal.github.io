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
};
toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));

// Reveal on scroll
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealEls = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revealEls.forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 80}ms`;
    io.observe(el);
  });
} else {
  revealEls.forEach((el) => el.classList.add("in"));
}

// Animated counters
const counters = document.querySelectorAll(".stat-num");
const formatNum = (n) => n.toLocaleString("en-US");
const runCounter = (el) => {
  el.dataset.done = "1";
  const target = Number(el.dataset.count);
  const prefix = el.dataset.prefix || "";
  const suffix = el.dataset.suffix || "";
  if (reduceMotion) {
    el.textContent = prefix + formatNum(target) + suffix;
    return;
  }
  const duration = 1600;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = prefix + formatNum(Math.round(target * eased)) + suffix;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
if ("IntersectionObserver" in window) {
  const co = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          runCounter(e.target);
          co.unobserve(e.target);
        }
      });
    },
    { threshold: 0.6 }
  );
  counters.forEach((c) => co.observe(c));
} else {
  counters.forEach(runCounter);
}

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

  const h3 = document.createElement("h3");
  h3.dir = "auto";
  const link = document.createElement("a");
  link.href = p.url;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = p.title;
  h3.appendChild(link);

  const meta = document.createElement("p");
  meta.dir = "auto";
  meta.textContent = [p.authors, p.venue].filter(Boolean).join(" · ");

  art.append(year, h3, meta);
  if (p.citations > 0) {
    const c = document.createElement("span");
    c.className = "pub-cites";
    c.textContent = `Cited by ${p.citations}`;
    art.appendChild(c);
  }
  return art;
};

const setStat = (el, value) => {
  el.dataset.count = value;
  if (el.dataset.done) el.textContent = Number(value).toLocaleString("en-US");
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
      const statCitations = document.getElementById("statCitations");
      if (statCitations && data.stats) setStat(statCitations, data.stats.citations);

      const updated = document.getElementById("pubUpdated");
      if (updated && data.updated) {
        const d = new Date(data.updated + "T00:00:00Z");
        updated.textContent = "Synced from Google Scholar · " +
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
