/* ==========================================================================
   1. HELPERS & SHARED STATE
   ========================================================================== */
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

const header = $("#header-nav");
const views = {
    portfolio: $("#portfolio-view"),
    uitocode: $("#uitocode-page-view"),
    playground: $("#playground-view"),
};

const isCompact = () => window.matchMedia("(hover: none), (max-width: 900px)").matches;
const isDarkMode = () => document.body.classList.contains("dark-mode");

let scroller = null;
let currentView = "portfolio";

/* ==========================================================================
   2. THEME (LAMP TOGGLE)
   ========================================================================== */
function initTheme() {
    const lamp = $("#lamp-theme-toggle");
    if (!lamp) return;

    const THEME_KEY = "theme";

    const applyTheme = (dark, save = true) => {
        document.body.classList.toggle("dark-mode", dark);
        lamp.dataset.tip = dark ? "Click to Light" : "Click to Dark";
        lamp.setAttribute("aria-pressed", String(dark));
        if (!save) return;
        try {
            localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
        } catch (err) {}
    };

    let saved = null;
    try {
        saved = localStorage.getItem(THEME_KEY);
    } catch (err) {}
    applyTheme(saved === "dark", false);

    const toggle = () => applyTheme(!isDarkMode());

    lamp.addEventListener("click", toggle);
    lamp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
        }
    });
}

/* ==========================================================================
   3. SMOOTH SCROLL (LOCOMOTIVE SCROLL)
   ========================================================================== */
const isSmoothScroll = () => document.documentElement.classList.contains("has-scroll-smooth");

function initScroll() {
    const container = $("#scroll-container");
    if (typeof LocomotiveScroll === "undefined" || !container) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const progressBar = $("#scroll-progress");

    scroller = new LocomotiveScroll({
        el: container,
        smooth: !reduceMotion,
        lerp: 0.085,
        multiplier: 1,
        class: "is-inview",
        repeat: false,
        tablet: { smooth: false, breakpoint: 1024 },
        smartphone: { smooth: false },
    });

    document.documentElement.classList.add("reveal-ready");
    scroller.stop?.();

    scroller.on("scroll", (args) => {
        if (progressBar && args?.limit?.y) {
            progressBar.style.transform = `scaleX(${Math.min(args.scroll.y / args.limit.y, 1)})`;
        }
        cursor.refresh();
    });

    let resizeTimer;
    new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => scroller.update(), 150);
    }).observe(container);

    window.addEventListener("load", () => scroller.update());
}

function scrollToTarget(target, { instant = false } = {}) {
    const isNumber = typeof target === "number";
    const stickyHeader = window.innerWidth <= 768;
    const offset = isNumber ? 0 : -(stickyHeader ? header.offsetHeight + 8 : 24);

    if (scroller && isSmoothScroll()) {
        scroller.scrollTo(target, {
            offset,
            duration: instant ? 0 : 1100,
            disableLerp: instant,
            easing: [0.25, 0, 0.35, 1],
        });
        return;
    }

    const top = isNumber ? target : target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: Math.max(0, top), behavior: instant ? "auto" : "smooth" });
}

/* ==========================================================================
   4. CUSTOM CURSOR
   ========================================================================== */
const POINTER_SELECTOR = ".main-header, button, .Btn, .read-btn, .social-img, .nav-btn, .talk-btn, .resume-card, .back-link-btn";
const CURSOR_LABELS = { open: "Click to Open", soon: "Coming Soon" };

function initCursor() {
    const arrow = $("#cursor-arrow");
    const circle = $("#cursor-circle");
    const label = $("#cursor-label");
    const noop = { refresh() {}, reset() {} };

    if (!arrow || !circle || !label) return noop;
    if (window.matchMedia("(max-width: 768px), (hover: none), (pointer: coarse)").matches) return noop;

    let mouseX = 0, mouseY = 0;
    let arrowX = 0, arrowY = 0, angle = 0;
    let circleX = 0, circleY = 0;
    let trigger = null;
    let refreshQueued = false;

    const updateState = (el) => {
        if (!el) return;
        const circleTrigger = el.closest("[data-cursor]");
        const pointerTrigger = !circleTrigger && el.closest(POINTER_SELECTOR);

        if (circleTrigger) {
            const mode = circleTrigger.dataset.cursor;
            if (!circle.classList.contains("is-active")) {
                circleX = mouseX;
                circleY = mouseY;
            }
            trigger = mode === "open" ? circleTrigger : null;
            label.textContent = CURSOR_LABELS[mode] || "";
            circle.classList.toggle("is-soon", mode === "soon");
            circle.classList.add("is-active");
            arrow.classList.add("is-hidden");
            return;
        }

        trigger = null;
        circle.classList.remove("is-active");
        if (pointerTrigger) {
            pointerTrigger.classList.add("force-pointer");
            arrow.classList.add("is-hidden");
        } else {
            arrow.classList.remove("is-hidden");
        }
    };

    window.addEventListener("mousemove", (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        updateState(e.target);
    }, { passive: true });

    const animate = () => {
        const dx = mouseX - arrowX;
        const dy = mouseY - arrowY;
        arrowX += dx * 0.32;
        arrowY += dy * 0.32;

        if (Math.hypot(dx, dy) > 2) {
            const targetAngle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
            let diff = targetAngle - (angle % 360);
            if (diff > 180) diff -= 360;
            else if (diff < -180) diff += 360;
            angle += diff * 0.25;
        }
        arrow.style.transform = `translate3d(${arrowX}px, ${arrowY}px, 0) translate(-50%, -50%) rotate(${angle}deg)`;

        let targetX = mouseX;
        let targetY = mouseY;
        if (trigger) {
            const rect = trigger.getBoundingClientRect();
            const radius = circle.offsetWidth / 2 || 50;
            targetX = Math.max(rect.left + radius, Math.min(mouseX, rect.right - radius));
            targetY = Math.max(rect.top + radius, Math.min(mouseY, rect.bottom - radius));
        }
        circleX += (targetX - circleX) * 0.22;
        circleY += (targetY - circleY) * 0.22;
        circle.style.left = `${circleX}px`;
        circle.style.top = `${circleY}px`;

        requestAnimationFrame(animate);
    };
    animate();

    return {
        refresh() {
            if (refreshQueued) return;
            refreshQueued = true;
            requestAnimationFrame(() => {
                refreshQueued = false;
                updateState(document.elementFromPoint(mouseX, mouseY));
            });
        },
        reset() {
            trigger = null;
            circle.classList.remove("is-active");
            arrow.classList.remove("is-hidden");
        },
    };
}

/* ==========================================================================
   5. LOADER
   ========================================================================== */
function initLoader() {
    const fill = $("#progress-fill");
    const screen = $("#loader-screen");
    if (!fill || !screen) return;

    const finish = () => {
        scrollToTarget(0, { instant: true });
        screen.classList.add("slide-up");
        header.classList.add("active");
        views.portfolio.classList.add("active");
        scroller?.start?.();

        setTimeout(() => {
            $$("[data-hero]").forEach((el) => el.classList.add("is-inview"));
            scroller?.update();
        }, 450);
    };

    let progress = 0;
    const timer = setInterval(() => {
        if (progress >= 100) {
            clearInterval(timer);
            setTimeout(finish, 300);
            return;
        }
        progress = Math.min(100, progress + Math.floor(Math.random() * 15) + 5);
        fill.style.width = `${progress}%`;
    }, 120);
}

/* ==========================================================================
   6. NAVIGATION & VIEW ROUTING
   ========================================================================== */
const ROUTES = {
    home: { view: "portfolio", target: 0 },
    casestudies: { view: "portfolio", target: "#case-studies .section-heading" },
    works: { view: "portfolio", target: "#works-section .section-heading" },
    contact: { view: "portfolio", target: "#contact-section" },
    playground: { view: "playground" },
    uitocode: { view: "uitocode", nav: "works" },
};

function setActiveNav(key) {
    $$(".nav-link, .mobile-nav-link").forEach((link) => {
        link.classList.toggle("active", link.dataset.route === key);
    });
}

function closeMenu() {
    const toggle = $("#menu-toggle");
    toggle?.classList.remove("open");
    toggle?.setAttribute("aria-expanded", "false");
    $("#mobile-menu")?.classList.remove("open");
}

function showView(name) {
    Object.entries(views).forEach(([key, el]) => {
        if (el) el.classList.toggle("view-hidden", key !== name);
    });

    currentView = name;
    document.body.classList.toggle("in-playground", name === "playground");
    cursor.reset();
    closeMenu();

    if (name === "playground") {
        scrollToTarget(0, { instant: true });
        scroller?.stop?.();
        playground.resize();
        return;
    }
    scroller?.start?.();
    scroller?.update();
}

function navigate(key) {
    const route = ROUTES[key];
    if (!route) return;

    const switching = currentView !== route.view;
    if (route.view !== "portfolio" || route.target !== undefined) {
        const navKey = route.nav || key;
        if (key !== "contact") setActiveNav(navKey);
    }

    showView(route.view);
    if (route.view === "playground") return;

    const resolve = (t) => (typeof t === "string" ? $(t) : t);

    if (switching) {
        scrollToTarget(0, { instant: true });
        if (route.target) setTimeout(() => scrollToTarget(resolve(route.target)), 150);
        return;
    }
    scrollToTarget(resolve(route.target ?? 0));
}

function initMenu() {
    const toggle = $("#menu-toggle");
    const menu = $("#mobile-menu");
    if (!toggle || !menu) return;

    toggle.addEventListener("click", () => {
        const open = toggle.classList.toggle("open");
        menu.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", (e) => {
        if (!header.contains(e.target)) closeMenu();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeMenu();
    });
}

function initRouter() {
    document.addEventListener("click", (e) => {
        const trigger = e.target.closest("[data-route]");
        if (!trigger) return;
        e.preventDefault();
        navigate(trigger.dataset.route);
    });
}

/* ==========================================================================
   7. CAROUSEL (OFF THE GRID)
   ========================================================================== */
function initCarousel() {
    const carousel = $("#carousel");
    const wrapper = $("#wrapper");
    if (!carousel || !wrapper) return;

    const shuffle = (list) => {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    };

    const assets = shuffle([
        { src: "./assets/nun.avif", title: "1" },
        { src: "./assets/5.avif", title: "2" },
        { src: "./assets/6.avif", title: "3" },
        { src: "./assets/oreo.avif", title: "4" },
        { src: "./assets/final dest.avif", title: "5" },
        { src: "./assets/doritos.avif", title: "6" },
        { src: "./assets/7.avif", title: "7" },
        { src: "./assets/mrcdz.avif", title: "8" },
        { src: "./assets/porshe.avif", title: "9" },
        { src: "./assets/croissant.avif", title: "10" },
        { src: "./assets/it.avif", title: "11" },
        { src: "./assets/hawamahal.avif", title: "12" },
        { src: "./assets/apclpse.avif", title: "13" },
        { src: "./assets/parasite.avif", title: "14" },
        { src: "./assets/spidey.avif", title: "15" },
        { src: "./assets/vest.avif", title: "16" },
    ]);

    const SCROLL_INTERVAL = 3000;
    const total = assets.length;
    const cards = [];
    let currentIndex = 0;
    let autoScrollTimer = null;
    let carouselVisible = true;

    const wrapIndex = (i) => ((i % total) + total) % total;
    const isDesktop = () => window.innerWidth > 768;
    const getStepWidth = () => {
        const w = window.innerWidth;
        if (w <= 768) return 95;
        if (w <= 1024) return 140;
        return 190;
    };
    let stepWidth = getStepWidth();

    const startAutoScroll = () => {
        if (autoScrollTimer === null && carouselVisible && !document.hidden) {
            autoScrollTimer = setInterval(() => {
                currentIndex++;
                updateCarousel();
            }, SCROLL_INTERVAL);
        }
    };

    const stopAutoScroll = () => {
        clearInterval(autoScrollTimer);
        autoScrollTimer = null;
    };

    const resetAutoScroll = () => {
        stopAutoScroll();
        startAutoScroll();
    };

    let tiltTargetX = 0, tiltTargetY = 0, tiltX = 0, tiltY = 0, tiltRaf = null;

    const tiltLoop = () => {
        tiltX += (tiltTargetX - tiltX) * 0.12;
        tiltY += (tiltTargetY - tiltY) * 0.12;
        carousel.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;

        const settled = Math.abs(tiltTargetX - tiltX) < 0.01 && Math.abs(tiltTargetY - tiltY) < 0.01;
        tiltRaf = settled ? null : requestAnimationFrame(tiltLoop);
    };

    const setTilt = (x, y) => {
        tiltTargetX = x;
        tiltTargetY = y;
        if (tiltRaf === null) tiltRaf = requestAnimationFrame(tiltLoop);
    };

    function updateCarousel() {
        setTilt(0, 0);
        const activeIdx = wrapIndex(currentIndex);

        cards.forEach((card, idx) => {
            let offset = idx - activeIdx;
            if (offset < -total / 2) offset += total;
            if (offset > total / 2) offset -= total;
            const absOffset = Math.abs(offset);

            const prevOffset = parseFloat(card.dataset.prevOffset);
            if (!isNaN(prevOffset) && Math.abs(offset - prevOffset) > 2) {
                card.style.transition = "none";
                card.offsetHeight;
            } else {
                card.style.transition = "";
            }
            card.dataset.prevOffset = offset;

            card.classList.toggle("active", offset === 0);

            const rotateY = offset < 0 ? 45 : offset > 0 ? -45 : 0;
            const scale = offset === 0 ? 1.1 : absOffset === 1 ? 0.85 : 0.7;
            const opacity = absOffset > 3 ? 0 : 1 - absOffset * 0.25;

            card.style.transform = `translate3d(${offset * stepWidth}px, 0, 0) rotateY(${rotateY}deg) scale(${scale})`;
            card.style.opacity = opacity;
            card.style.zIndex = 100 - absOffset;
            card.style.pointerEvents = opacity === 0 ? "none" : "";
        });
    }

    assets.forEach((asset, idx) => {
        const card = document.createElement("div");
        card.className = `carousel-card${idx === 0 ? " active" : ""}`;

        const img = document.createElement("img");
        img.src = asset.src;
        img.alt = asset.title;
        img.decoding = "async";
        img.draggable = false;
        card.appendChild(img);

        card.addEventListener("click", () => {
            const activeIdx = wrapIndex(currentIndex);
            if (idx === activeIdx) return;

            let diff = idx - activeIdx;
            if (diff < -total / 2) diff += total;
            if (diff > total / 2) diff -= total;
            currentIndex += diff;
            updateCarousel();
            resetAutoScroll();
        });

        carousel.appendChild(card);
        cards.push(card);
    });

    [[".carousel-prev", -1], [".carousel-next", 1]].forEach(([selector, dir]) => {
        $$(selector).forEach((btn) => {
            btn.addEventListener("click", () => {
                currentIndex += dir;
                updateCarousel();
                resetAutoScroll();
                btn.blur();
            });
        });
    });

    wrapper.addEventListener("mouseenter", () => {
        if (isDesktop()) stopAutoScroll();
    });

    wrapper.addEventListener("mousemove", (e) => {
        if (!isDesktop()) return;
        const rect = wrapper.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        setTilt((y / rect.height - 0.5) * -45, (x / rect.width - 0.5) * 45);
    });

    wrapper.addEventListener("mouseleave", () => {
        if (!isDesktop()) return;
        setTilt(0, 0);
        startAutoScroll();
    });

    let dragging = false;
    let startX = 0, startY = 0, endX = 0, endY = 0;

    wrapper.addEventListener("touchstart", (e) => {
        if (isDesktop()) return;
        dragging = true;
        stopAutoScroll();
        startX = endX = e.touches[0].clientX;
        startY = endY = e.touches[0].clientY;
    }, { passive: true });

    wrapper.addEventListener("touchmove", (e) => {
        if (!dragging) return;
        endX = e.touches[0].clientX;
        endY = e.touches[0].clientY;
    }, { passive: true });

    const endSwipe = () => {
        if (!dragging) return;
        dragging = false;

        const diffX = endX - startX;
        const diffY = endY - startY;
        if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
            currentIndex += diffX > 0 ? -1 : 1;
            updateCarousel();
        }
        startAutoScroll();
    };

    wrapper.addEventListener("touchend", endSwipe);
    wrapper.addEventListener("touchcancel", endSwipe);

    if ("IntersectionObserver" in window) {
        new IntersectionObserver((entries) => {
            carouselVisible = entries[0].isIntersecting;
            if (carouselVisible) startAutoScroll();
            else stopAutoScroll();
        }, { threshold: 0.1 }).observe(wrapper);
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopAutoScroll();
        else startAutoScroll();
    });

    let resizeRaf = null;
    window.addEventListener("resize", () => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
            resizeRaf = null;
            stepWidth = getStepWidth();
            updateCarousel();
        });
    });

    updateCarousel();
    startAutoScroll();
}

/* ==========================================================================
   8. WORD REVEAL, CONTACT & RESUME
   ========================================================================== */
function initWordReveal() {
    const rows = $$(".word-reveal-row");

    rows.forEach((row) => {
        let wasActive = false;

        row.addEventListener("mouseenter", () => {
            rows.forEach((r) => r.classList.remove("active"));
            row.classList.add("active");
        });

        row.addEventListener("mouseleave", () => row.classList.remove("active"));

        row.addEventListener("pointerdown", () => {
            wasActive = row.classList.contains("active");
        });

        row.addEventListener("click", () => {
            if (!isCompact()) return;
            row.classList.toggle("active", !wasActive);
        });
    });
}

function initContact() {
    const EMAIL = "priyanshupatel877@gmail.com";
    const talkBtn = $(".talk-btn");

    talkBtn?.addEventListener("click", () => {
        const mobile = window.matchMedia("(hover: none), (max-width: 768px)").matches;
        if (mobile) {
            window.location.href = `mailto:${EMAIL}`;
            return;
        }
        window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}`, "_blank", "noopener");
    });

    const resumeCard = $(".resume-card");
if (!resumeCard) return;

let closeTimer;

resumeCard.addEventListener("click", () => {
    if (!isCompact()) return;
    resumeCard.classList.add("is-open");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => resumeCard.classList.remove("is-open"), 3000);
});

document.addEventListener("click", (e) => {
    if (resumeCard.contains(e.target)) return;
    clearTimeout(closeTimer);
    resumeCard.classList.remove("is-open");
});
}

/* ==========================================================================
   9. SKILLS PHYSICS
   ========================================================================== */
function initSkillsPhysics() {
    const container = $(".tags-container");
    const tagElements = $$(".tag");
    if (!container || tagElements.length === 0) return;

    const DESKTOP_MIN = 901;
    const CONFIG = {
        hoverRadius: 120,
        hoverStrength: 0.9,
        spring: 0.012,
        friction: 0.86,
        maxSpeed: 5,
        wallBounce: 0.35,
        gap: 8,
        padding: 6,
        iterations: 6,
    };

    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
    let bodies = [];
    let rafId = null;
    let running = false;
    let lastTime = 0;

    const onMouseMove = (e) => {
        const rect = container.getBoundingClientRect();
        mouse.tx = e.clientX - rect.left;
        mouse.ty = e.clientY - rect.top;
        if (!mouse.active) {
            mouse.x = mouse.tx;
            mouse.y = mouse.ty;
            mouse.active = true;
        }
    };

    const onMouseLeave = () => {
        mouse.active = false;
    };

    const teardown = () => {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;

        container.removeEventListener("mousemove", onMouseMove);
        container.removeEventListener("mouseleave", onMouseLeave);

        tagElements.forEach((el) => {
            ["position", "margin", "left", "top", "width", "height", "transform", "zIndex", "transition", "willChange"].forEach((prop) => {
                el.style[prop] = "";
            });
        });
        container.style.height = "";
        bodies = [];
        mouse.active = false;
    };

    const separate = (a, b) => {
        const dx = a.x + a.w / 2 - (b.x + b.w / 2);
        const dy = a.y + a.h / 2 - (b.y + b.h / 2);
        const overlapX = (a.w + b.w) / 2 + CONFIG.gap - Math.abs(dx);
        const overlapY = (a.h + b.h) / 2 + CONFIG.gap - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) return;

        if (overlapX < overlapY) {
            const s = dx < 0 ? -1 : 1;
            a.x += (s * overlapX) / 2;
            b.x -= (s * overlapX) / 2;
            const t = a.vx;
            a.vx = b.vx * 0.6;
            b.vx = t * 0.6;
        } else {
            const s = dy < 0 ? -1 : 1;
            a.y += (s * overlapY) / 2;
            b.y -= (s * overlapY) / 2;
            const t = a.vy;
            a.vy = b.vy * 0.6;
            b.vy = t * 0.6;
        }
    };

    const clampToWalls = (b, cw, ch) => {
        const p = CONFIG.padding;
        if (b.x < p) {
            b.x = p;
            if (b.vx < 0) b.vx *= -CONFIG.wallBounce;
        }
        if (b.x + b.w > cw - p) {
            b.x = cw - p - b.w;
            if (b.vx > 0) b.vx *= -CONFIG.wallBounce;
        }
        if (b.y < p) {
            b.y = p;
            if (b.vy < 0) b.vy *= -CONFIG.wallBounce;
        }
        if (b.y + b.h > ch - p) {
            b.y = ch - p - b.h;
            if (b.vy > 0) b.vy *= -CONFIG.wallBounce;
        }
    };

    const tick = (now) => {
        if (!running) return;

        const dt = Math.min((now - lastTime) / 16.667, 2);
        lastTime = now;

        const cw = container.clientWidth;
        const ch = container.clientHeight;

        if (mouse.active) {
            mouse.x += (mouse.tx - mouse.x) * Math.min(0.25 * dt, 1);
            mouse.y += (mouse.ty - mouse.y) * Math.min(0.25 * dt, 1);
        }

        const friction = Math.pow(CONFIG.friction, dt);

        for (const b of bodies) {
            if (mouse.active) {
                const nearestX = Math.max(b.x, Math.min(mouse.x, b.x + b.w));
                const nearestY = Math.max(b.y, Math.min(mouse.y, b.y + b.h));
                const dist = Math.hypot(mouse.x - nearestX, mouse.y - nearestY);

                if (dist < CONFIG.hoverRadius) {
                    let dx = b.x + b.w / 2 - mouse.x;
                    let dy = b.y + b.h / 2 - mouse.y;
                    let len = Math.hypot(dx, dy);
                    if (len < 0.001) {
                        dx = Math.random() - 0.5;
                        dy = Math.random() - 0.5;
                        len = Math.hypot(dx, dy);
                    }
                    const t = 1 - dist / CONFIG.hoverRadius;
                    const force = t * t * CONFIG.hoverStrength * dt;
                    b.vx += (dx / len) * force;
                    b.vy += (dy / len) * force;
                }
            }

            b.vx += (b.homeX - b.x) * CONFIG.spring * dt;
            b.vy += (b.homeY - b.y) * CONFIG.spring * dt;

            b.vx = Math.max(-CONFIG.maxSpeed, Math.min(CONFIG.maxSpeed, b.vx * friction));
            b.vy = Math.max(-CONFIG.maxSpeed, Math.min(CONFIG.maxSpeed, b.vy * friction));

            b.x += b.vx * dt;
            b.y += b.vy * dt;
        }

        for (let iter = 0; iter < CONFIG.iterations; iter++) {
            for (let i = 0; i < bodies.length; i++) {
                for (let j = i + 1; j < bodies.length; j++) separate(bodies[i], bodies[j]);
            }
            for (const b of bodies) clampToWalls(b, cw, ch);
        }

        for (const b of bodies) {
            b.el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0)`;
        }

        rafId = requestAnimationFrame(tick);
    };

    const setup = () => {
        container.style.height = `${container.offsetHeight}px`;
        const containerRect = container.getBoundingClientRect();

        bodies = tagElements.map((el) => {
            const rect = el.getBoundingClientRect();
            const x = rect.left - containerRect.left;
            const y = rect.top - containerRect.top;
            return { el, x, y, homeX: x, homeY: y, vx: 0, vy: 0, w: el.offsetWidth, h: el.offsetHeight };
        });

        bodies.forEach((b) => {
            Object.assign(b.el.style, {
                transition: "none",
                position: "absolute",
                margin: "0",
                left: "0",
                top: "0",
                width: `${b.w}px`,
                height: `${b.h}px`,
                willChange: "transform",
                transform: `translate3d(${b.x}px, ${b.y}px, 0)`,
            });
        });

        container.addEventListener("mousemove", onMouseMove);
        container.addEventListener("mouseleave", onMouseLeave);

        running = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
    };

    const init = () => {
        teardown();
        if (window.innerWidth >= DESKTOP_MIN) setup();
    };

    init();

    let resizeTimer;
    window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(init, 150);
    });
}

/* ==========================================================================
   10. PLAYGROUND (SPRAY CANVAS)
   ========================================================================== */
function initPlayground() {
    const canvas = $("#c");
    if (!canvas) return { resize() {} };

    const ctx = canvas.getContext("2d");
    const view = views.playground;

    const LOGO_PATH = "M77.76 34.5601C77.76 40.2135 76.4267 45.5468 73.76 50.5601C71.0933 55.5735 66.8267 59.6801 60.96 62.8801C55.0933 65.9735 47.5733 67.5201 38.4 67.5201H18.24V112.64H4.76837e-07V1.44013H38.4C46.9333 1.44013 54.1333 2.93346 60 5.92013C65.9733 8.80013 70.4 12.7468 73.28 17.7601C76.2667 22.7735 77.76 28.3735 77.76 34.5601ZM38.4 52.6401C45.3333 52.6401 50.5067 51.0935 53.92 48.0001C57.3333 44.8001 59.04 40.3201 59.04 34.5601C59.04 22.4001 52.16 16.3201 38.4 16.3201H18.24V52.6401H38.4ZM113.396 97.9201H150.996V112.64H95.1563V1.44013H113.396V97.9201ZM233.29 89.9201H186.73L178.73 112.64H159.69L199.53 1.28013H220.65L260.49 112.64H241.29L233.29 89.9201ZM228.17 75.0401L210.09 23.3601L191.85 75.0401H228.17ZM360.213 1.44013L323.413 72.3201V112.64H305.173V72.3201L268.213 1.44013H288.533L314.293 56.0001L340.053 1.44013H360.213ZM455.168 33.4401C452.288 27.8935 448.288 23.7335 443.168 20.9601C438.048 18.0801 432.128 16.6401 425.408 16.6401C418.048 16.6401 411.488 18.2935 405.728 21.6001C399.968 24.9068 395.434 29.6001 392.128 35.6801C388.928 41.7601 387.328 48.8001 387.328 56.8001C387.328 64.8001 388.928 71.8935 392.128 78.0801C395.434 84.1601 399.968 88.8535 405.728 92.1601C411.488 95.4668 418.048 97.1201 425.408 97.1201C435.328 97.1201 443.381 94.3468 449.568 88.8001C455.754 83.2535 459.541 75.7335 460.928 66.2401H419.168V51.6801H480.448V65.9201C479.274 74.5601 476.181 82.5068 471.168 89.7601C466.261 97.0135 459.808 102.827 451.808 107.2C443.914 111.467 435.114 113.6 425.408 113.6C414.954 113.6 405.408 111.2 396.768 106.4C388.128 101.493 381.248 94.7201 376.128 86.0801C371.114 77.4401 368.608 67.6801 368.608 56.8001C368.608 45.9201 371.114 36.1601 376.128 27.5201C381.248 18.8801 388.128 12.1601 396.768 7.36013C405.514 2.45346 415.061 0.000127792 425.408 0.000127792C437.248 0.000127792 447.754 2.93346 456.928 8.80013C466.208 14.5601 472.928 22.7735 477.088 33.4401H455.168ZM556.198 112.64L530.598 68.1601H516.678V112.64H498.438V1.44013H536.838C545.371 1.44013 552.571 2.93346 558.438 5.92013C564.411 8.90679 568.838 12.9068 571.718 17.9201C574.704 22.9335 576.198 28.5335 576.198 34.7201C576.198 41.9735 574.064 48.5868 569.798 54.5601C565.638 60.4268 559.184 64.4268 550.438 66.5601L577.958 112.64H556.198ZM516.678 53.6001H536.838C543.664 53.6001 548.784 51.8935 552.198 48.4801C555.718 45.0668 557.478 40.4801 557.478 34.7201C557.478 28.9601 555.771 24.4801 552.358 21.2801C548.944 17.9735 543.771 16.3201 536.838 16.3201H516.678V53.6001ZM650.251 113.76C639.905 113.76 630.358 111.36 621.611 106.56C612.971 101.653 606.091 94.8801 600.971 86.2401C595.958 77.4935 593.451 67.6801 593.451 56.8001C593.451 45.9201 595.958 36.1601 600.971 27.5201C606.091 18.8801 612.971 12.1601 621.611 7.36013C630.358 2.45346 639.905 0.000127792 650.251 0.000127792C660.705 0.000127792 670.251 2.45346 678.891 7.36013C687.638 12.1601 694.518 18.8801 699.531 27.5201C704.545 36.1601 707.051 45.9201 707.051 56.8001C707.051 67.6801 704.545 77.4935 699.531 86.2401C694.518 94.8801 687.638 101.653 678.891 106.56C670.251 111.36 660.705 113.76 650.251 113.76ZM650.251 97.9201C657.611 97.9201 664.171 96.2668 669.931 92.9601C675.691 89.5468 680.171 84.7468 683.371 78.5601C686.678 72.2668 688.331 65.0135 688.331 56.8001C688.331 48.5868 686.678 41.3868 683.371 35.2001C680.171 29.0135 675.691 24.2668 669.931 20.9601C664.171 17.6535 657.611 16.0001 650.251 16.0001C642.891 16.0001 636.331 17.6535 630.571 20.9601C624.811 24.2668 620.278 29.0135 616.971 35.2001C613.771 41.3868 612.171 48.5868 612.171 56.8001C612.171 65.0135 613.771 72.2668 616.971 78.5601C620.278 84.7468 624.811 89.5468 630.571 92.9601C636.331 96.2668 642.891 97.9201 650.251 97.9201ZM743.08 1.44013V72.3201C743.08 80.7468 745.267 87.0935 749.64 91.3601C754.12 95.6268 760.307 97.7601 768.2 97.7601C776.2 97.7601 782.387 95.6268 786.76 91.3601C791.24 87.0935 793.48 80.7468 793.48 72.3201V1.44013H811.72V72.0001C811.72 81.0668 809.747 88.7468 805.8 95.0401C801.853 101.333 796.573 106.027 789.96 109.12C783.347 112.213 776.04 113.76 768.04 113.76C760.04 113.76 752.733 112.213 746.12 109.12C739.613 106.027 734.44 101.333 730.6 95.0401C726.76 88.7468 724.84 81.0668 724.84 72.0001V1.44013H743.08ZM926.829 112.64H908.589L853.709 29.6001V112.64H835.469V1.28013H853.709L908.589 84.1601V1.28013H926.829V112.64ZM987.101 1.44013C998.941 1.44013 1009.29 3.73346 1018.14 8.32014C1027.1 12.8001 1033.98 19.3068 1038.78 27.8401C1043.69 36.2668 1046.14 46.1335 1046.14 57.4401C1046.14 68.7468 1043.69 78.5601 1038.78 86.8801C1033.98 95.2001 1027.1 101.6 1018.14 106.08C1009.29 110.453 998.941 112.64 987.101 112.64H950.781V1.44013H987.101ZM987.101 97.7601C1000.11 97.7601 1010.09 94.2401 1017.02 87.2001C1023.95 80.1601 1027.42 70.2401 1027.42 57.4401C1027.42 44.5335 1023.95 34.4535 1017.02 27.2001C1010.09 19.9468 1000.11 16.3201 987.101 16.3201H969.021V97.7601H987.101Z";

    const COLORS = ["#ff1493", "#00d9a0", "#ffc400", "#00b8ff", "#ff5533", "#b84dff"];
    const BG_LIGHT = "#fefefe";
    const BG_DARK = "#111113";
    const CAN_W = 18, CAN_H = 46, NOZZLE_X = 10, NOZZLE_Y = -CAN_H / 2 - 3;

    let W = 0, H = 0;
    let logoLight, logoDark, collision;
    let logoScale, logoX = 0, logoY = 0, logoW = 0, logoH = 0;
    let ready = false;

    let strands = [];
    let colorIndex = 0;
    let mx = window.innerWidth / 2;
    let my = window.innerHeight * 0.2;
    let spraying = false;
    let current = null;
    let sprayTime = 0;

    const rv = (id) => {
        const el = document.getElementById(id);
        return el ? +el.value : 50;
    };

    const isVisible = () => !view.classList.contains("view-hidden");
    const isUiTarget = (e) => e.target.closest("#panel, #reset, .main-header");

    const makeSVG = (fill) =>
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1047 114" fill="${fill}"><path d="${LOGO_PATH}"/></svg>`;

    const loadImage = (svg) =>
        new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = "data:image/svg+xml;base64," + btoa(svg);
        });

    async function buildLogo() {
        ready = false;
        logoLight = await loadImage(makeSVG("#070707"));
        logoDark = await loadImage(makeSVG("#F4F4F5"));

        logoScale = (W * 0.75) / 1047;
        logoW = 1047 * logoScale;
        logoH = 114 * logoScale;
        logoX = (W - logoW) / 2;
        logoY = (H - logoH) / 2;

        const offscreen = document.createElement("canvas");
        offscreen.width = W;
        offscreen.height = H;
        const offCtx = offscreen.getContext("2d");
        offCtx.drawImage(logoLight, logoX, logoY, logoW, logoH);
        collision = offCtx.getImageData(0, 0, W, H).data;
        ready = true;
    }

    function hit(x, y) {
        if (!ready) return false;
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix < 0 || iy < 0 || ix >= W || iy >= H) return false;
        return collision[(iy * W + ix) * 4 + 3] > 30;
    }

    function resize() {
        if (canvas.clientWidth === 0) return;
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
        buildLogo();
    }

    class Point {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.ox = x;
            this.oy = y;
            this.done = false;
            this.stuck = 0;
        }

        update() {
            if (this.done) return;
            const gravity = (rv("r-gravity") / 100) * 0.4;
            const vx = (this.x - this.ox) * 0.97;
            const vy = (this.y - this.oy) * 0.97;
            this.ox = this.x;
            this.oy = this.y;
            this.x += vx;
            this.y += vy + gravity;

            if (hit(this.x, this.y)) {
                if (!hit(this.x, this.oy)) {
                    this.y = this.oy;
                } else if (!hit(this.ox, this.y)) {
                    this.x = this.ox;
                } else {
                    this.x = this.ox;
                    this.y = this.oy;
                }
                this.ox = this.x;
                this.oy = this.y;
                this.stuck += 4;
            }
            if (this.y > H - 1) {
                this.y = H - 1;
                this.oy = this.y;
                this.stuck += 4;
            }
            if (this.y < 0) {
                this.y = 0;
                this.oy = 0;
                this.stuck += 4;
            }
            if (this.stuck > 14) this.done = true;
        }
    }

    class Link {
        constructor(a, b) {
            this.a = a;
            this.b = b;
            this.length = 2.5;
            this.broken = false;
        }

        solve() {
            if (this.broken) return;
            const dx = this.b.x - this.a.x;
            const dy = this.b.y - this.a.y;
            const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
            if (d > 25) {
                this.broken = true;
                return;
            }
            const f = ((this.length - d) / d) * 0.25;
            if (!this.a.done) {
                this.a.x -= dx * f;
                this.a.y -= dy * f;
            }
            if (!this.b.done) {
                this.b.x += dx * f;
                this.b.y += dy * f;
            }
        }
    }

    class Strand {
        constructor(colorIdx) {
            this.pts = [];
            this.lks = [];
            this.ci = colorIdx;
        }

        add(x, y, vx, vy) {
            const p = new Point(x, y);
            p.ox = x - vx;
            p.oy = y - vy;
            if (this.pts.length) this.lks.push(new Link(this.pts[this.pts.length - 1], p));
            this.pts.push(p);
        }
    }

    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.lineTo(x + w - r, y);
        c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - r);
        c.lineTo(x, y + r);
        c.quadraticCurveTo(x, y, x + r, y);
        c.closePath();
    }

    function aimAngle(cx, cy) {
        const raw = Math.atan2(logoY + logoH / 2 - cy, logoX + logoW / 2 - cx);
        return Math.atan2(Math.sin(raw) * 0.15, Math.cos(raw));
    }

    function tipWorld(cx, cy, rot) {
        return {
            x: cx + NOZZLE_X * Math.cos(rot) - NOZZLE_Y * Math.sin(rot),
            y: cy + NOZZLE_X * Math.sin(rot) + NOZZLE_Y * Math.cos(rot),
        };
    }

    function drawCan(c, cx, cy) {
        const angle = aimAngle(cx, cy);
        c.save();
        c.translate(cx, cy);
        c.rotate(angle);

        c.save();
        c.shadowColor = "rgba(0,0,0,0.08)";
        c.shadowBlur = 8;
        c.shadowOffsetY = 3;
        const body = c.createLinearGradient(-CAN_W / 2, 0, CAN_W / 2, 0);
        body.addColorStop(0, "#9a2020");
        body.addColorStop(0.13, "#d43530");
        body.addColorStop(0.4, "#ee4e48");
        body.addColorStop(0.6, "#e84040");
        body.addColorStop(0.85, "#d43530");
        body.addColorStop(1, "#8a1818");
        c.fillStyle = body;
        roundRect(c, -CAN_W / 2, -CAN_H / 2, CAN_W, CAN_H, 4);
        c.fill();
        c.restore();

        const metal = c.createLinearGradient(-CAN_W / 2, 0, CAN_W / 2, 0);
        metal.addColorStop(0, "#aaa");
        metal.addColorStop(0.4, "#ddd");
        metal.addColorStop(1, "#999");
        c.fillStyle = metal;
        roundRect(c, -CAN_W / 2 + 1, CAN_H / 2 - 3, CAN_W - 2, 3, 1);
        c.fill();
        roundRect(c, -CAN_W / 2 + 1, -CAN_H / 2, CAN_W - 2, 3, 1);
        c.fill();
        roundRect(c, -5, -CAN_H / 2 - 4, 10, 5, 2);
        c.fill();

        c.fillStyle = current ? COLORS[current.ci] : "#d44";
        c.beginPath();
        c.ellipse(0, -CAN_H / 2 - 5, 4, 2, 0, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = "#bbb";
        c.beginPath();
        c.moveTo(2, -CAN_H / 2 - 3);
        c.lineTo(NOZZLE_X - 1, NOZZLE_Y - 1);
        c.lineTo(NOZZLE_X - 1, NOZZLE_Y + 2);
        c.lineTo(2, -CAN_H / 2 + 1);
        c.closePath();
        c.fill();

        c.fillStyle = "#888";
        c.beginPath();
        c.arc(NOZZLE_X, NOZZLE_Y, 2, 0, Math.PI * 2);
        c.fill();

        if (spraying && current) {
            for (let i = 0; i < 3; i++) {
                const d = 1 + Math.random() * 5;
                c.fillStyle = COLORS[current.ci];
                c.globalAlpha = 0.08 + Math.random() * 0.1;
                c.beginPath();
                c.arc(NOZZLE_X + d, NOZZLE_Y + (Math.random() - 0.5) * 3, 0.3 + Math.random() * 0.4, 0, Math.PI * 2);
                c.fill();
            }
            c.globalAlpha = 1;
        }

        c.restore();
    }

    function emitFrom(cx, cy) {
        if (!current) return;
        sprayTime++;
        const angle = aimAngle(cx, cy);
        const tip = tipWorld(cx, cy, angle);
        const pressure = 3 + (rv("r-pressure") / 100) * 11;
        const curlAmount = (rv("r-curl") / 100) * 4;
        const chaos = (rv("r-chaos") / 100) * 1.2;

        for (let j = 0; j < 3; j++) {
            const speed = pressure + Math.random() * 2;
            const curl = Math.sin(sprayTime * 0.35 + j * 1.7) * curlAmount;
            const wobble = (Math.random() - 0.5) * (0.15 + chaos);
            const perpendicular = angle + Math.PI / 2;
            current.add(
                tip.x,
                tip.y,
                Math.cos(angle + wobble) * speed + Math.cos(perpendicular) * curl,
                Math.sin(angle + wobble) * speed + Math.sin(perpendicular) * curl
            );
        }
    }

    function drawStrands(c) {
        const thickness = 0.5 + (rv("r-thick") / 100) * 3.5;

        for (const s of strands) {
            if (s.pts.length < 2) continue;
            const { pts, lks } = s;

            c.beginPath();
            c.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
                if (i - 1 < lks.length && lks[i - 1].broken) {
                    c.moveTo(pts[i].x, pts[i].y);
                    continue;
                }
                c.quadraticCurveTo(
                    pts[i - 1].x,
                    pts[i - 1].y,
                    (pts[i - 1].x + pts[i].x) / 2,
                    (pts[i - 1].y + pts[i].y) / 2
                );
            }
            c.strokeStyle = COLORS[s.ci];
            c.lineWidth = thickness;
            c.stroke();
        }
    }

    function tick() {
        if (isVisible()) {
            const canX = mx;
            const canY = my;

            ctx.clearRect(0, 0, W, H);
            const dark = isDarkMode();
            ctx.fillStyle = dark ? BG_DARK : BG_LIGHT;
            ctx.fillRect(0, 0, W, H);

            const logo = dark ? logoDark : logoLight;
            if (logo) ctx.drawImage(logo, logoX, logoY, logoW, logoH);

            if (spraying) emitFrom(canX, canY);
            for (const s of strands) {
                for (const p of s.pts) p.update();
                for (let i = 0; i < 2; i++) for (const k of s.lks) k.solve();
            }
            drawStrands(ctx);
            drawCan(ctx, canX, canY);
        }
        requestAnimationFrame(tick);
    }

    const endSpray = () => {
        spraying = false;
        current = null;
    };

    window.addEventListener("pointerdown", (e) => {
        if (!isVisible()) return;
        if (isUiTarget(e)) {
            spraying = false;
            return;
        }
        mx = e.clientX;
        my = e.clientY;
        spraying = true;
        sprayTime = 0;
        current = new Strand(colorIndex++ % COLORS.length);
        strands.push(current);
    });

    window.addEventListener("pointerup", endSpray);
    window.addEventListener("pointercancel", endSpray);

    window.addEventListener("pointermove", (e) => {
        mx = e.clientX;
        my = e.clientY;
        if (isVisible() && isUiTarget(e)) spraying = false;
    });

    const toggleBtn = $("#toggle");
    toggleBtn?.addEventListener("click", () => {
        const open = toggleBtn.classList.toggle("active");
        $("#controls")?.classList.toggle("open", open);
        toggleBtn.setAttribute("aria-expanded", String(open));
    });

    $("#reset")?.addEventListener("click", () => {
        strands = [];
        current = null;
    });

    window.addEventListener("resize", resize);
    resize();
    requestAnimationFrame(tick);

    return { resize };
}

/* ==========================================================================
   11. INIT
   ========================================================================== */
const cursor = initCursor();
const playground = initPlayground();

initTheme();
initScroll();
initMenu();
initRouter();
initLoader();
initCarousel();
initWordReveal();
initContact();
window.addEventListener("load", initSkillsPhysics);