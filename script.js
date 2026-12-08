document.addEventListener("DOMContentLoaded", () => {
  setupButtons();
  setupNavToggle();
  setupRouter();
  setupFanButton();
  updateTelemetry();
});

// ==================== BUTTONS ====================

function setupButtons() {
  // Acknowledge alerts
  const ackButton = document.getElementById("btnAckAll");

  ackButton?.addEventListener("click", () => {
    const banner = document.getElementById("emergencyBanner");
    const status = document.getElementById("topStatus");

    if (banner) banner.style.opacity = "0.45";

    setButtonLabel(ackButton, "Acknowledged");

    if (status) {
      status.innerText = "WARNING ACKNOWLEDGED";
      status.style.color = "#f59e0b";
    }
  });

  // Siren toggle
  const sirenButton = document.getElementById("btnSirenToggle");
  let sirenActive = false;

  sirenButton?.addEventListener("click", () => {
    sirenActive = !sirenActive;
    sirenButton.classList.toggle("is-active", sirenActive);
    setButtonLabel(sirenButton, sirenActive ? "Siren Muted" : "Siren Toggle");
  });

  // Flame sensor self-test
  document.getElementById("btnTestFlame")
    ?.addEventListener("click", testFlame);

}

// ==================== FLAME SENSOR TEST ====================

let flameTimer = null;

function testFlame() {
  const status = document.getElementById("flameStatus");
  const adc = document.getElementById("flameAdc");
  const digital = document.getElementById("flameDigital");

  if (!status || !adc || !digital) return;

  status.innerText = "TRIPPED";
  status.className = "status-chip danger";

  adc.innerText = "184";
  setTileFlame(true);

  digital.innerText = "LOW (Fire!)";
  digital.className = "badge danger-solid mono";

  clearTimeout(flameTimer);
  flameTimer = setTimeout(() => {
    status.innerText = "NORMAL";
    status.className = "status-chip ok";

    adc.innerText = "912";
    setTileFlame(false);

    digital.innerText = "HIGH (Safe)";
    digital.className = "badge ok mono";
  }, 4000);
}

// ==================== DEMO TELEMETRY ====================

function updateTelemetry() {
  setInterval(() => {
    const co = random(380, 391);
    const h2 = random(40, 44);
    const nh3 = random(17, 19);
    const h2s = (4 + Math.random() * 0.4).toFixed(1);

    setText("coVal", co);
    setText("coAdc", `${random(408, 415)} / 1023`);
    setText("h2Val", h2);
    setText("nh3Val", nh3);
    setText("h2sVal", h2s);

    // Dashboard summary tiles mirror the sensor cards
    setText("tileCoVal", co);
    setText("tileH2Val", h2);
    setText("tileNh3Val", nh3);
    setText("tileH2sVal", h2s);

    setText("hwHeap", `${(28.2 + Math.random() * 0.4).toFixed(1)} KB`);
  }, 3500);
}

function setTileFlame(tripped) {
  const chip = document.getElementById("tileFlameStatus");
  setText("tileFlameVal", tripped ? "184" : "912");
  if (!chip) return;
  chip.innerText = tripped ? "TRIPPED" : "NORMAL";
  chip.className = tripped ? "status-chip danger" : "status-chip ok";
}

function setButtonLabel(button, text) {
  const label = button.querySelector(".btn-label");
  if (label) label.innerText = text;
  else button.innerText = text;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.innerText = value;
}

function random(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1));
}
    

// ==================== COLLAPSIBLE NAV ====================

function setupNavToggle() {
  const layout = document.querySelector(".app-layout");
  const toggle = document.getElementById("navToggle");
  if (!layout || !toggle) return;

  const mobileQuery = window.matchMedia("(max-width: 860px)");
  const STORAGE_KEY = "navCollapsed"; // remembered on desktop only

  const closeButton = document.getElementById("navClose");
  const backdrop = document.getElementById("navBackdrop");

  function setCollapsed(collapsed) {
    layout.classList.toggle("collapsed", collapsed);
    toggle.setAttribute("aria-expanded", String(!collapsed));
    // Lock page scroll while the mobile drawer is open
    document.body.classList.toggle("nav-open", mobileQuery.matches && !collapsed);
  }

  function closeDrawer() {
    setCollapsed(true);
    toggle.focus();
  }

  function applyDefault() {
    if (mobileQuery.matches) {
      setCollapsed(true); // menu closed by default on phones
      return;
    }
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    setCollapsed(saved === "1");
  }

  toggle.addEventListener("click", () => {
    const collapsed = !layout.classList.contains("collapsed");
    setCollapsed(collapsed);
    if (!mobileQuery.matches) {
      try { localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0"); } catch (e) {}
    }
  });

  // Mobile drawer: close button, backdrop tap and Escape key
  closeButton?.addEventListener("click", closeDrawer);
  backdrop?.addEventListener("click", () => setCollapsed(true));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && mobileQuery.matches &&
        !layout.classList.contains("collapsed")) {
      closeDrawer();
    }
  });

  // Close the menu after choosing a link on mobile
  document.querySelectorAll(".sidebar-nav .nav-item").forEach(link => {
    link.addEventListener("click", () => {
      if (mobileQuery.matches) setCollapsed(true);
    });
  });

  // Re-apply defaults when crossing the mobile/desktop breakpoint
  mobileQuery.addEventListener("change", applyDefault);

  applyDefault();
}


// ==================== EXHAUST FAN CONTROL ====================
// Modes cycle: AUTO (interlock decides) -> ON (forced) -> OFF (forced) -> AUTO

function setupFanButton() {
  const button = document.getElementById("btnFanToggle");
  if (!button) return;

  const order = ["auto", "on", "off"];

  button.addEventListener("click", () => {
    const current = button.dataset.mode || "auto";
    const next = order[(order.indexOf(current) + 1) % order.length];

    // Safety: confirm before forcing the fan off while gas is elevated
    if (next === "off" && isGasElevated()) {
      const ok = window.confirm(
        "Gas level is elevated. Turn the exhaust fan OFF anyway?"
      );
      if (!ok) return;
    }

    applyFanMode(next);
    sendFanCommand(next);
  });

  applyFanMode("auto");
}

function applyFanMode(mode) {
  const button = document.getElementById("btnFanToggle");
  const label = document.getElementById("fanLabel");
  const pill = document.getElementById("fanPill");
  if (!button) return;

  button.dataset.mode = mode;
  button.classList.remove("is-auto", "is-on", "is-off");
  button.classList.add(`is-${mode}`);
  button.setAttribute("aria-label", `Exhaust fan mode: ${mode.toUpperCase()}`);

  const text = { auto: "Auto", on: "On", off: "Off" }[mode];
  if (label) label.innerText = `Exhaust: ${text}`;

  if (pill) {
    const texts = {
      auto: "EXHAUST FAN: ACTIVE (AUTO)",
      on: "EXHAUST FAN: ACTIVE (MANUAL)",
      off: "EXHAUST FAN: OFF (MANUAL)"
    };
    pill.innerText = texts[mode];
    pill.classList.remove("ok", "off");
    pill.classList.add(mode === "off" ? "off" : "ok");
  }
}

function isGasElevated() {
  const ids = ["coStatus", "h2Status", "nh3Status", "h2sStatus"];
  return ids.some(id => {
    const el = document.getElementById(id);
    return el && /WARNING|DANGER/i.test(el.innerText);
  });
}

function sendFanCommand(mode) {
  // Hook for the ESP8266. Add a matching route on the device, for example
  // server.on("/api/fan", ...) reading ?mode=auto|on|off, then enable:
  //
  // fetch(`/api/fan?mode=${mode}`, { method: "POST" })
  //   .then(r => { if (!r.ok) throw new Error(r.status); })
  //   .catch(err => console.warn("Fan command failed:", err));
  console.log("Fan mode:", mode);
}


// ==================== TABBED VIEWS (hash router) ====================
// #dashboard, #sensors, #live-monitoring, #alert-history

function setupRouter() {
  const routes = {
    "dashboard": "view-dashboard",
    "sensors": "view-sensors",
    "live-monitoring": "view-live",
    "alert-history": "view-alerts"
  };

  const views = document.querySelectorAll(".view");
  const links = document.querySelectorAll('.sidebar-nav .nav-item[href^="#"]');

  function show() {
    const key = location.hash.replace("#", "") || "dashboard";
    if (!routes[key]) return; // links without a page yet (e.g. Alert History)

    views.forEach(view => view.classList.toggle("active", view.id === routes[key]));

    links.forEach(link => {
      const on = link.getAttribute("href") === `#${key}`;
      link.classList.toggle("active", on);
      if (on) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    window.scrollTo(0, 0);

  }

  window.addEventListener("hashchange", show);
  show();
}
