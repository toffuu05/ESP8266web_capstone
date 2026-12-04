
document.addEventListener("DOMContentLoaded", () => {
  drawWaveform();
  setupButtons();
  updateTelemetry();
});

// ==================== WAVEFORM ====================

function drawWaveform() {
  const canvas = document.getElementById("telemetryCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 960;
  const height = rect.height || 240;
  const scale = window.devicePixelRatio || 1;

  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);

  // Background grid
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#171b26";
  ctx.lineWidth = 1;

  for (let x = 0; x < width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y < height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Safety threshold
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(244, 63, 94, 0.45)";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.45);
  ctx.lineTo(width, height * 0.45);
  ctx.stroke();
  ctx.setLineDash([]);

  // Gas sensor waveforms
  const sensors = [
    { color: "#f59e0b", base: 0.65, variance: 45, spike: 0.75, amount: -65 },
    { color: "#38bdf8", base: 0.80, variance: 20, spike: 0.40, amount: -25 },
    { color: "#818cf8", base: 0.88, variance: 12, spike: 0.20, amount: -15 },
    { color: "#10b981", base: 0.93, variance: 8, spike: 0.60, amount: -10 }
  ];

  sensors.forEach(sensor => {
    drawLine(ctx, width, height, sensor);
  });
}

function drawLine(ctx, width, height, sensor) {
  const points = 32;
  const data = [];

  for (let i = 0; i < points; i++) {
    const progress = i / points;

    let y =
      height * sensor.base +
      Math.sin(i * 0.6) * sensor.variance * 0.4 +
      (Math.random() - 0.5) * 8;

    const distance = Math.abs(progress - sensor.spike);

    if (distance < 0.15) {
      y += sensor.amount * (1 - distance / 0.15);
    }

    data.push({
      x: (i / (points - 1)) * width,
      y
    });
  }

  ctx.beginPath();
  ctx.strokeStyle = sensor.color;
  ctx.lineWidth = 2;
  ctx.moveTo(data[0].x, data[0].y);

  for (let i = 1; i < points; i++) {
    const previous = data[i - 1];
    const current = data[i];

    ctx.quadraticCurveTo(
      previous.x,
      previous.y,
      (previous.x + current.x) / 2,
      (previous.y + current.y) / 2
    );
  }

  ctx.lineTo(data[points - 1].x, data[points - 1].y);
  ctx.stroke();
}

// ==================== BUTTONS ====================

function setupButtons() {
  // Acknowledge alerts
  const ackButton = document.getElementById("btnAckAll");

  ackButton?.addEventListener("click", () => {
    const banner = document.getElementById("emergencyBanner");
    const status = document.getElementById("topStatus");

    if (banner) banner.style.opacity = "0.45";

    ackButton.innerText = "Acknowledged";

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

    sirenButton.style.backgroundColor =
      sirenActive ? "#f43f5e" : "";

    sirenButton.style.color =
      sirenActive ? "#ffffff" : "";

    sirenButton.innerText =
      sirenActive ? "Siren Muted" : "Siren Toggle";
  });

  // Flame sensor self-test
  document.getElementById("btnTestFlame")
    ?.addEventListener("click", testFlame);

  // Chart time filters
  const filters = document.querySelectorAll(".filter-btn");

  filters.forEach(button => {
    button.addEventListener("click", () => {
      filters.forEach(filter => filter.classList.remove("active"));
      button.classList.add("active");
      drawWaveform();
    });
  });
}

// ==================== FLAME SENSOR TEST ====================

function testFlame() {
  const status = document.getElementById("flameStatus");
  const adc = document.getElementById("flameAdc");
  const digital = document.getElementById("flameDigital");

  if (!status || !adc || !digital) return;

  status.innerText = "TRIPPED";
  status.className = "status-chip danger";

  adc.innerText = "184";

  digital.innerText = "LOW (Fire!)";
  digital.className = "badge danger-solid mono";

  setTimeout(() => {
    status.innerText = "NORMAL";
    status.className = "status-chip ok";

    adc.innerText = "912";

    digital.innerText = "HIGH (Safe)";
    digital.className = "badge ok mono";
  }, 4000);
}

// ==================== DEMO TELEMETRY ====================

function updateTelemetry() {
  setInterval(() => {
    setText("coVal", random(380, 391));
    setText("coAdc", `${random(408, 415)} / 1023`);

    setText("h2Val", random(40, 44));
    setText("nh3Val", random(17, 19));

    setText("h2sVal", (4 + Math.random() * 0.4).toFixed(1));

    setText("hwHeap", `${(28.2 + Math.random() * 0.4).toFixed(1)} KB`);
  }, 3500);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.innerText = value;
}

function random(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1));
}
    