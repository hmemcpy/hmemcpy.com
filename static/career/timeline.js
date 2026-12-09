"use strict";
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
const $ = (selector) => document.querySelector(selector);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motion = gsap.matchMedia();

motion.add("(prefers-reduced-motion: no-preference)", () => {
  const lenis = new Lenis({ smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.from(".hero-content", { y: 12, duration: 0.65, ease: "power2.out" });

  // Multi-plane 2.5D parallax on the repeating concrete facade hero
  gsap.to(".facade-photo", {
    yPercent: 18,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });
  gsap.to(".facade-frame", {
    yPercent: -10,
    scale: 1.04,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });
  gsap.to(".hero-content", {
    yPercent: 5,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });

  // Subtle opposing pointer parallax inside the hero on fine-pointer desktops
  if (!matchMedia("(pointer: coarse)").matches) {
    const hero = $(".hero");
    const photo = $(".facade-photo");
    const frame = $(".facade-frame");
    if (hero && photo && frame) {
      const setPhotoX = gsap.quickTo(photo, "x", { duration: 0.6, ease: "power2.out" });
      const setPhotoY = gsap.quickTo(photo, "y", { duration: 0.6, ease: "power2.out" });
      const setFrameX = gsap.quickTo(frame, "x", { duration: 0.5, ease: "power2.out" });
      const setFrameY = gsap.quickTo(frame, "y", { duration: 0.5, ease: "power2.out" });
      hero.addEventListener("pointermove", (e) => {
        const rect = hero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setPhotoX(nx * -18);
        setPhotoY(ny * -10);
        setFrameX(nx * 22);
        setFrameY(ny * 12);
      });
      hero.addEventListener("pointerleave", () => {
        setPhotoX(0);
        setPhotoY(0);
        setFrameX(0);
        setFrameY(0);
      });
    }
  }

  for (const role of document.querySelectorAll(".role")) {
    gsap.from(role.querySelector(".schematic"), {
      y: 8,
      opacity: 0.5,
      duration: 0.55,
      scrollTrigger: { trigger: role, start: "top 88%", once: true },
    });
    gsap.from(role.querySelectorAll(".chips > *"), {
      y: 5,
      duration: 0.3,
      stagger: 0.045,
      scrollTrigger: { trigger: role, start: "top 85%", once: true },
    });
  }
  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
});

const nav = [...document.querySelectorAll(".spy a")];
const stops = nav.map((a) => document.querySelector(a.hash));
let offsets = [];
function measureStops() {
  offsets = stops.map((el, index) => ({ top: el.getBoundingClientRect().top + scrollY, index }))
    .sort((a, b) => a.top - b.top);
}
function markStop() {
  const readingLine = scrollY + innerHeight * 0.27;
  const focusedStop = stops.indexOf(document.activeElement);
  const index = focusedStop >= 0 && Math.abs(stops[focusedStop].getBoundingClientRect().top - 22) < 4
    ? focusedStop
    : offsets.findLast(stop => stop.top <= readingLine)?.index;
  nav.forEach((a, i) => {
    stops[i].classList.toggle("is-current", i === index);
    if (i === index) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
measureStops();
ScrollTrigger.create({
  start: 0,
  end: "max",
  onUpdate: markStop,
  onRefresh: () => {
    measureStops();
    markStop();
  },
});
gsap.to("#sidefill", {
  scaleX: 1,
  ease: "none",
  scrollTrigger: {
    trigger: ".journey",
    start: "top 27%",
    end: "bottom 75%",
    scrub: true,
  },
});
gsap.to("#spine", {
  clipPath: "inset(0% 0% 0% 0%)",
  ease: "none",
  scrollTrigger: {
    trigger: ".rail",
    start: "top 27%",
    end: "bottom 27%",
    scrub: true,
  },
});
document.fonts.ready.then(() => ScrollTrigger.refresh());
document.addEventListener("click", (event) => {
  const a = event.target.closest('a[href^="#"]');
  if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const target = document.querySelector(a.hash);
  if (!target) return;
  event.preventDefault();
  if (location.hash !== a.hash) history.pushState(null, "", a.hash);
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  gsap.to(window, {
    scrollTo: { y: target, offsetY: 22, autoKill: true },
    duration: reduced.matches ? 0 : 0.65,
    overwrite: "auto",
    ease: "power2.inOut",
  });
});
