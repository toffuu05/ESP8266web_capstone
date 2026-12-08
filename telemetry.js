document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("telemetryCanvas");
  const wrapper = canvas?.closest(".canvas-wrapper");
  const filterButtons = document.querySelectorAll(".filter-btn");
  if (!canvas || !wrapper) return;

  const ctx = canvas.getContext("2d");
  const ranges = { "15m": 32, "1h": 48, "6h": 64, "24h": 80, "7d": 96 };
  let activeRange = "1h";
  let animationFrame = null;
  const cache = {}; // data is generated once per range, so resizing does not reshuffle it

  const series = [
    { name: "CO", color: "#f59e0b", value: 362, variance: 28 },
    { name: "H2", color: "#38bdf8", value: 54, variance: 10 },
    { name: "NH3", color: "#818cf8", value: 18, variance: 4 },
    { name: "H2S", color: "#10b981", value: 4.1, variance: 0.8 }
  ];

  function makeData(count, sensor) {
    const values = [];
    let value = sensor.value;

    for (let i = 0; i < count; i++) {
      value += (Math.random() - 0.48) * sensor.variance;
      value = Math.max(0, value);
      values.push(value);
    }

    values[count - 1] = sensor.value;
    return values;
  }

  function drawChart() {
    const rect = wrapper.getBoundingClientRect();
    if (!rect.width || !rect.height) return; // tab is hidden, drawn again when shown
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(160, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const padding = { left: 38, right: 12, top: 16, bottom: 28 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    ctx.font = "10px ui-monospace, monospace";
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "right";

    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;
      ctx.strokeStyle = "#171b26";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillText(`${100 - i * 25}%`, padding.left - 8, y + 3);
    }

    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top + chartHeight * 0.45);
    ctx.lineTo(width - padding.right, padding.top + chartHeight * 0.45);
    ctx.stroke();
    ctx.setLineDash([]);

    const count = ranges[activeRange] || 48;

    series.forEach((sensor, index) => {
      const key = `${activeRange}:${sensor.name}`;
      if (!cache[key]) cache[key] = makeData(count, sensor);
      const values = cache[key];
      const max = Math.max(sensor.value * 1.35, ...values);

      ctx.beginPath();
      ctx.strokeStyle = sensor.color;
      ctx.lineWidth = index === 0 ? 2.2 : 1.8;

      values.forEach((value, i) => {
        const x = padding.left + (i / (values.length - 1)) * chartWidth;
        const normalized = value / max;
        const y = padding.top + chartHeight - normalized * chartHeight;

        if (i === 0) ctx.moveTo(x, y);
        else {
          const previousIndex = i - 1;
          const previousValue = values[previousIndex];
          const previousX = padding.left + (previousIndex / (values.length - 1)) * chartWidth;
          const previousY = padding.top + chartHeight - (previousValue / max) * chartHeight;
          ctx.quadraticCurveTo(previousX, previousY, (previousX + x) / 2, (previousY + y) / 2);
        }
      });

      ctx.stroke();
    });

    ctx.fillStyle = "#64748b";
    ctx.textAlign = "left";
    ctx.fillText(`−${activeRange}`, padding.left, height - 8);
    ctx.textAlign = "right";
    ctx.fillText("NOW", width - padding.right, height - 8);
  }

  function scheduleDraw() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(drawChart);
  }

  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      filterButtons.forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      activeRange = button.textContent.trim();
      scheduleDraw();
    });
  });

  if (window.ResizeObserver) {
    new ResizeObserver(scheduleDraw).observe(wrapper);
  } else {
    window.addEventListener("resize", scheduleDraw);
  }

  scheduleDraw();
});
