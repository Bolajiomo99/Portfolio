// Projects slideshow, stat counters and the cube pause.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isArabic = () => document.documentElement.lang === "ar";
  const isRtl = () => document.documentElement.dir === "rtl";

  document.addEventListener("DOMContentLoaded", () => {
    initSlider();
    initStats();
    initCube();
  });

  /* ---------- Projects slideshow ---------- */

  function initSlider() {
    const slider = document.getElementById("projectSlider");
    const track = document.getElementById("sliderTrack");
    if (!slider || !track) return;

    const slides = Array.from(track.querySelectorAll(".slide"));
    const dotsWrap = document.getElementById("sliderDots");
    const prev = document.getElementById("sliderPrev");
    const next = document.getElementById("sliderNext");
    const play = document.getElementById("sliderPlay");
    const status = document.getElementById("sliderStatus");
    const DELAY = 6000;
    const IDLE_AFTER_TOUCH = 10000;

    let active = -1;
    let userPaused = reduceMotion;
    let hovering = false;
    let focusInside = false;
    let inView = false;
    let lastTouch = 0;

    const titleOf = (slide) => slide.querySelector(".slide-title")?.textContent.trim() || "";

    const dots = slides.map((slide, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "slider-dot";
      dot.addEventListener("click", () => {
        announce();
        goTo(i);
      });
      dotsWrap.appendChild(dot);
      return dot;
    });

    function labelDots() {
      dots.forEach((dot, i) => {
        const title = titleOf(slides[i]);
        dot.setAttribute("aria-label", isArabic() ? `المشروع ${i + 1}: ${title}` : `Project ${i + 1}: ${title}`);
      });
    }

    function setActive(i) {
      if (i === active) return;
      active = i;
      slides.forEach((slide, n) => {
        const on = n === i;
        slide.classList.toggle("is-active", on);
        slide.setAttribute("aria-hidden", on ? "false" : "true");
        slide.querySelectorAll("a, button").forEach((el) => {
          if (on) el.removeAttribute("tabindex");
          else el.setAttribute("tabindex", "-1");
        });
      });
      dots.forEach((dot, n) => dot.setAttribute("aria-current", n === i ? "true" : "false"));
      updateStatus();
    }

    function goTo(i, smooth = true) {
      const n = (i + slides.length) % slides.length;
      const slideBox = slides[n].getBoundingClientRect();
      const trackBox = track.getBoundingClientRect();
      const delta = slideBox.left + slideBox.width / 2 - (trackBox.left + trackBox.width / 2);
      track.scrollBy({ left: delta, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
      setActive(n);
    }

    // The counter is always visible; screen readers only hear it after the visitor moves the slides.
    function updateStatus() {
      if (status) status.textContent = `${active + 1} / ${slides.length} · ${titleOf(slides[active])}`;
    }

    function announce() {
      if (status) status.setAttribute("aria-live", "polite");
    }

    // Whichever slide sits closest to the middle is the active one.
    let ticking = false;
    track.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          const mid = track.getBoundingClientRect();
          const centre = mid.left + mid.width / 2;
          let best = 0;
          let bestDist = Infinity;
          slides.forEach((slide, i) => {
            const box = slide.getBoundingClientRect();
            const dist = Math.abs(box.left + box.width / 2 - centre);
            if (dist < bestDist) {
              bestDist = dist;
              best = i;
            }
          });
          setActive(best);
        });
      },
      { passive: true }
    );

    // Clicking a side slide brings it to the middle instead of following its links.
    slides.forEach((slide, i) => {
      slide.addEventListener("click", (e) => {
        if (i === active) return;
        e.preventDefault();
        announce();
        goTo(i);
      });
    });

    prev.addEventListener("click", () => {
      announce();
      goTo(active - 1);
    });
    next.addEventListener("click", () => {
      announce();
      goTo(active + 1);
    });

    track.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const forward = (e.key === "ArrowRight") !== isRtl();
      announce();
      goTo(active + (forward ? 1 : -1));
    });

    // Autoplay, which steps aside whenever someone is reading or interacting.
    function updatePlayButton() {
      const icon = play.querySelector("i");
      icon.className = userPaused ? "fas fa-play" : "fas fa-pause";
      play.setAttribute("aria-pressed", userPaused ? "true" : "false");
      const label = userPaused
        ? isArabic() ? "تشغيل العرض" : "Play slideshow"
        : isArabic() ? "إيقاف العرض مؤقتاً" : "Pause slideshow";
      play.setAttribute("aria-label", label);
      play.title = label;
    }

    play.addEventListener("click", () => {
      userPaused = !userPaused;
      updatePlayButton();
    });

    slider.addEventListener("mouseenter", () => (hovering = true));
    slider.addEventListener("mouseleave", () => (hovering = false));
    slider.addEventListener("focusin", () => (focusInside = true));
    slider.addEventListener("focusout", (e) => {
      if (!slider.contains(e.relatedTarget)) focusInside = false;
    });
    track.addEventListener("pointerdown", () => (lastTouch = Date.now()), { passive: true });
    track.addEventListener("wheel", () => (lastTouch = Date.now()), { passive: true });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => entries.forEach((entry) => (inView = entry.isIntersecting)),
        { threshold: 0.5 }
      ).observe(track);
    }

    setInterval(() => {
      if (userPaused || hovering || focusInside || !inView || document.hidden) return;
      if (Date.now() - lastTouch < IDLE_AFTER_TOUCH) return;
      status.setAttribute("aria-live", "off");
      goTo(active + 1);
    }, DELAY);

    // The language toggle rewrites text; keep the generated labels in step.
    new MutationObserver(() => {
      labelDots();
      updatePlayButton();
      updateStatus();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

    labelDots();
    updatePlayButton();
    setActive(0);
    requestAnimationFrame(() => goTo(0, false));
  }

  /* ---------- About counters ---------- */

  function initStats() {
    const numbers = document.querySelectorAll(".stat-number[data-count]");
    if (!numbers.length || reduceMotion || !("IntersectionObserver" in window)) return;

    const count = (el) => {
      const target = Number(el.dataset.count) || 0;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min((now - start) / 900, 1);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3)))) + (el.dataset.suffix || "");
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          count(entry.target);
          io.unobserve(entry.target);
        }),
      { threshold: 0.6 }
    );
    numbers.forEach((el) => io.observe(el));
  }

  /* ---------- 3D cube ---------- */

  function initCube() {
    const scene = document.getElementById("cubeScene");
    if (!scene) return;
    if (reduceMotion) {
      scene.classList.add("is-paused");
      return;
    }
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver((entries) =>
      entries.forEach((entry) => scene.classList.toggle("is-paused", !entry.isIntersecting))
    ).observe(scene);
  }
})();
