/**
 * ESP8266 Multi-Gas & Fire Detection Dashboard - script.js
 * Offline-ready client telemetry handler & interactive waveform engine
 */

document.addEventListener("DOMContentLoaded", () => {
  initWaveformCanvas();
  initInteractions();
  initMockTelemetryLoop();
});

// Canvas Waveform Generator
function initWaveformCanvas() {
  const canvas = document.getElementById("telemetryCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // Resize canvas to match display pixel ratio
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = (rect.width || 960) * dpr;
  canvas.height = (rect.height || 240) * dpr;
  ctx.scale(dpr, dpr);

  const w = rect.width || 960;
  const h = rect.height || 240;

  // Background Grid Lines
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#171b26";
  ctx.lineWidth = 1;

  for (let x = 0; x < w; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Safe Ceiling Reference Line (Threshold 250 PPM)
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
  ctx.beginPath();
  const safeCeilY = h * 0.45;
  ctx.moveTo(0, safeCeilY);
  ctx.lineTo(w, safeCeilY);
  ctx.stroke();
  ctx.setLineDash([]); // Reset line dash

  // Trace 1: CO Waveform (Amber)
  drawSeries(ctx, w, h, {
    color: "#f59e0b",
    fillColor: "rgba(245, 158, 11, 0.08)",
    baseY: 0.65,
    variance: 45,
    spikeAt: 0.75,
    spikeVal: -65
  });

  // Trace 2: H2 Waveform (Cyan)
  drawSeries(ctx, w, h, {
    color: "#38bdf8",
    fillColor: "rgba(56, 189, 248, 0.05)",
    baseY: 0.8,
    variance: 20,
    spikeAt: 0.4,
    spikeVal: -25
  });

  // Trace 3: NH3 Waveform (Purple-Blue)
  drawSeries(ctx, w, h, {
    color: "#818cf8",
    fillColor: "transparent",
    baseY: 0.88,
    variance: 12,
    spikeAt: 0.2,
    spikeVal: -15
  });

  // Trace 4: H2S Waveform (Emerald Green)
  drawSeries(ctx, w, h, {
    color: "#10b981",
    fillColor: "transparent",
    baseY: 0.93,
    variance: 8,
    spikeAt: 0.6,
    spikeVal: -10
  });
}

function drawSeries(ctx, w, h, opts) {
  const points = 32;
  const step = w / (points - 1);
  const data = [];

  for (let i = 0; i < points; i++) {
    const x = i * step;
    let y = h * opts.baseY + Math.sin(i * 0.6) * opts.variance * 0.4 + (Math.random() - 0.5) * 8;
    const progress = i / points;
    if (Math.abs(progress - opts.spikeAt) < 0.15) {
      const spikeFactor = 1 - Math.abs(progress - opts.spikeAt) / 0.15;
      y += opts.spikeVal * spikeFactor;
    }
    data.push({ x, y });
  }

  // Draw Line
  ctx.beginPath();
  ctx.strokeStyle = opts.color;
  ctx.lineWidth = 2;
  ctx.moveTo(data[0].x, data[0].y);

  for (let i = 1; i < data.length; i++) {
    const prev = data[i - 1];
    const curr = data[i];
    const mx = (prev.x + curr.x) / 2;
    const my = (prev.y + curr.y) / 2;
    ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
  }
  ctx.lineTo(data[data.length - 1].x, data[data.length - 1].y);
  ctx.stroke();

  // Draw Fill gradient if defined
  if (opts.fillColor && opts.fillColor !== "transparent") {
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = opts.fillColor;
    ctx.fill();
  }
}

// User Interactions & Trigger Handlers
function initInteractions() {
  const btnAckAll = document.getElementById("btnAckAll");
  const emergencyBanner = document.getElementById("emergencyBanner");
  const topStatus = document.getElementById("topStatus");
  const btnSiren = document.getElementById("btnSirenToggle");
  const btnTestFlame = document.getElementById("btnTestFlame");
  const flameStatus = document.getElementById("flameStatus");
  const flameAdc = document.getElementById("flameAdc");
  const flameDigital = document.getElementById("flameDigital");

  if (btnAckAll && emergencyBanner) {
    btnAckAll.addEventListener("click", () => {
      emergencyBanner.style.opacity = "0.45";
      btnAckAll.innerText = "Acknowledged";
      if (topStatus) {
        topStatus.innerText = "WARNING ACKNOWLEDGED";
        topStatus.style.color = "#f59e0b";
      }
    });
  }

  if (btnSiren) {
    let sirenActive = false;
    btnSiren.addEventListener("click", () => {
      sirenActive = !sirenActive;
      btnSiren.style.backgroundColor = sirenActive ? "#f43f5e" : "";
      btnSiren.style.color = sirenActive ? "#ffffff" : "";
      btnSiren.innerText = sirenActive ? "Siren Muted" : "Siren Toggle";
    });
  }

  if (btnTestFlame) {
    btnTestFlame.addEventListener("click", () => {
      if (!flameStatus || !flameAdc || !flameDigital) return;
      flameStatus.innerText = "TRIPPED";
      flameStatus.className = "status-chip danger";
      flameAdc.innerText = "184";
      flameDigital.innerText = "LOW (Fire!)";
      flameDigital.className = "badge danger-solid mono";

      setTimeout(() => {
        flameStatus.innerText = "NORMAL";
        flameStatus.className = "status-chip ok";
        flameAdc.innerText = "912";
        flameDigital.innerText = "HIGH (Safe)";
        flameDigital.className = "badge ok mono";
      }, 4000);
    });
  }

  // Filter Buttons
  const filterBtns = document.querySelectorAll(".filter-btn");
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      initWaveformCanvas(); // Redraw with simulated noise
    });
  });
}

// Live Mock Telemetry Update Loop (Simulating ESP8266 REST API GET /api/telemetry)
function initMockTelemetryLoop() {
  const coVal = document.getElementById("coVal");
  const coAdc = document.getElementById("coAdc");
  const h2Val = document.getElementById("h2Val");
  const nh3Val = document.getElementById("nh3Val");
  const h2sVal = document.getElementById("h2sVal");
  const hwHeap = document.getElementById("hwHeap");

  setInterval(() => {
    if (coVal && coAdc) {
      const coNew = Math.floor(380 + Math.random() * 12);
      coVal.innerText = coNew;
      coAdc.innerText = `${Math.floor(408 + Math.random() * 8)} / 1023`;
    }
    if (h2Val) {
      h2Val.innerText = Math.floor(40 + Math.random() * 5);
    }
    if (nh3Val) {
      nh3Val.innerText = Math.floor(17 + Math.random() * 3);
    }
    if (h2sVal) {
      h2sVal.innerText = (4.0 + Math.random() * 0.4).toFixed(1);
    }
    if (hwHeap) {
      hwHeap.innerText = `${(28.2 + Math.random() * 0.4).toFixed(1)} KB`;
    }
  }, 3500);
}
