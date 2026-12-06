// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

document.documentElement.classList.add("js");
const nav = document.getElementById("nav");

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

// Scroll-linked story chrome: nav turns solid after the opening scene, the progress
// bar tracks the whole page, and the journey line fills as you travel through it.
const progressBar = document.getElementById("progressBar");
const journey = document.getElementById("journey");
const journeyItems = journey ? [...journey.children] : [];
let ticking = false;
const onScroll = () => {
  ticking = false;
  const y = window.scrollY;
  const vh = window.innerHeight;
  nav.classList.toggle("scrolled", y > vh * 0.55);
  const max = document.documentElement.scrollHeight - vh;
  progressBar.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
  if (journey) {
    const r = journey.getBoundingClientRect();
    const p = Math.min(Math.max((vh * 0.6 - r.top) / r.height, 0), 1);
    journey.style.setProperty("--p", p.toFixed(3));
    const line = r.top + p * r.height;
    const tops = journeyItems.map((li) => li.getBoundingClientRect().top); // read all, then write
    journeyItems.forEach((li, i) => li.classList.toggle("reached", tops[i] + 8 <= line));
  }
};
const requestScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
requestScroll();
window.addEventListener("scroll", requestScroll, { passive: true });
window.addEventListener("resize", requestScroll);

// Chapter tracker in the nav, plus one reveal per chapter opener.
const chapterNow = document.getElementById("chapterNow");
const chapters = [...document.querySelectorAll("[data-chapter]")];
const navAnchors = [...links.querySelectorAll("a")];
if ("IntersectionObserver" in window) {
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); reveal.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -15% 0px" });
  chapters.forEach((c) => reveal.observe(c));

  const track = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = chapters.indexOf(e.target);
      const numbered = chapters.filter((c) => c.matches(".chapter"));
      const n = numbered.indexOf(e.target);
      chapterNow.innerHTML = n >= 0
        ? `<b>${n + 1}/${numbered.length}</b>${e.target.dataset.chapter}`
        : e.target.dataset.chapter;
      chapterNow.classList.add("on");
      navAnchors.forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#${chapters[i].id}`));
      navAnchors.forEach((a) => { if (a.hasAttribute("aria-current")) a.setAttribute("aria-current", "true"); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  chapters.forEach((c) => track.observe(c));

  // Chapter 2: the scene in the middle of the screen is the one in focus.
  const scenes = document.querySelectorAll(".scene");
  const focus = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("is-active", e.isIntersecting));
  }, { rootMargin: "-40% 0px -40% 0px" });
  scenes.forEach((s) => focus.observe(s));

  // Each chapter's content fades in as it scrolls into view, with its own direction:
  // the work rises and its expertise slides from the right, the pilot figures grow,
  // the journey steps in from the timeline side, credentials meet from both sides,
  // and publications and the closing rise. Items arriving together are staggered.
  const fades = [
    ["#about .prose p", "up"],
    ["#expertise .areas-title, #expertise dl > div", "right"],
    ["#ai .pilot-stage .intro", "up"],
    ["#ai .figures > div", "zoom"],
    ["#journey > li", "left"],
    ["#credentials .two-col > div:first-child > *", "left"],
    ["#credentials .two-col > div:last-child > *", "right"],
    ["#pubList, #research .pubs-actions", "up"],
    ["#contact .intro, #contact .actions, #contact .location", "up"],
  ];
  const fadeIn = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty("--fd", `${Math.min(i, 6) * 90}ms`);
      e.target.classList.add("fx-in");
      fadeIn.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -10% 0px" });
  fades.forEach(([sel, dir]) => document.querySelectorAll(sel).forEach((el) => {
    el.classList.add("fx", `fx-${dir}`);
    fadeIn.observe(el);
  }));
} else {
  chapters.forEach((c) => c.classList.add("in"));
}
// The hero scroll position hides the tracker again.
window.addEventListener("scroll", () => {
  if (window.scrollY < window.innerHeight * 0.55) chapterNow.classList.remove("on");
}, { passive: true });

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
  // The still image behind the video shows the same first frame. The video stays hidden
  // until it is actually playing, so a phone that blocks autoplay never shows its play icon.
  const still = document.getElementById("heroStill");
  // The headline and intro slide in from the left as the animation starts. If the video
  // can't start (battery saver) or is slow to load, the text comes in anyway after 1.2 s.
  const hero = video.closest(".hero");
  const textIn = () => { if (hero) hero.classList.add("text-in"); };
  const textTimer = setTimeout(textIn, 1200);
  video.classList.add("is-waiting");
  video.addEventListener("playing", () => { video.classList.remove("is-waiting"); clearTimeout(textTimer); textIn(); });
  if (reduceMotion) {
    video.removeAttribute("autoplay");
    video.pause();
    video.poster = video.dataset.final;
    if (still) still.src = video.dataset.final;
  } else {
    // The animation runs 8 seconds, so offer a way to stop it (WCAG 2.2.2).
    const pause = document.getElementById("heroPause");
    const showPause = () => { if (pause && !video.ended) pause.hidden = false; };
    // Phones in battery-saver mode (iPhone Low Power Mode, Android Data Saver) refuse
    // autoplay. The first tap or key press counts as permission, so start it then.
    const gestures = ["touchend", "pointerup", "click", "keydown"];
    const startOnGesture = () => {
      gestures.forEach((g) => document.removeEventListener(g, startOnGesture, true));
      const retry = video.play();
      if (retry && retry.then) retry.then(showPause).catch(() => { if (still) still.src = video.dataset.final; });
    };
    const p = video.play();
    if (p && p.then) p.then(showPause).catch(() => {
      gestures.forEach((g) => document.addEventListener(g, startOnGesture, { capture: true, passive: true }));
    });
    if (pause) {
      pause.addEventListener("click", () => {
        if (video.paused) { video.play(); pause.textContent = "Pause animation"; }
        else { video.pause(); pause.textContent = "Play animation"; }
      });
      video.addEventListener("ended", () => { pause.hidden = true; });
    }
  }
}
