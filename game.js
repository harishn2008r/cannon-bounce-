(() => {
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Canvas element #gameCanvas not found.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("2D rendering context unavailable.");
    return;
  }

  const MIN_POWER = 420;
  const MAX_POWER = 920;
  const POWER_STEP_PER_SEC = 360;
  const GRAVITY = 680;
  const CANNON_LENGTH = 56;
  const CANNON_RADIUS = 20;

  let width = 0;
  let height = 0;
  let lastTime = performance.now();

  const cannon = {
    x: 80,
    y: 0,
    angle: -Math.PI / 4,
    power: 670,
  };

  const keys = {
    up: false,
    down: false,
  };

  const projectiles = [];

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cannon.x = Math.min(100, width * 0.12);
    cannon.y = height - 60;
  }

  function aimAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - cannon.x;
    const dy = py - cannon.y;
    cannon.angle = Math.atan2(dy, dx);
  }

  function clampPower(value) {
    return Math.max(MIN_POWER, Math.min(MAX_POWER, value));
  }

  function launchProjectile() {
    const muzzleX = cannon.x + Math.cos(cannon.angle) * CANNON_LENGTH;
    const muzzleY = cannon.y + Math.sin(cannon.angle) * CANNON_LENGTH;
    projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(cannon.angle) * cannon.power,
      vy: Math.sin(cannon.angle) * cannon.power,
      radius: 8,
    });
  }

  canvas.addEventListener("mousemove", (e) => {
    aimAt(e.clientX, e.clientY);
  });

  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0) {
      aimAt(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length > 0) {
        aimAt(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        e.preventDefault();
        aimAt(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === "w" || e.key === "ArrowUp") {
      keys.up = true;
    } else if (key === "s" || e.key === "ArrowDown") {
      keys.down = true;
    } else if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) {
        launchProjectile();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    if (key === "w" || e.key === "ArrowUp") {
      keys.up = false;
    } else if (key === "s" || e.key === "ArrowDown") {
      keys.down = false;
    }
  });

  function update(dt) {
    if (keys.up) {
      cannon.power = clampPower(cannon.power + POWER_STEP_PER_SEC * dt);
    }
    if (keys.down) {
      cannon.power = clampPower(cannon.power - POWER_STEP_PER_SEC * dt);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -50 || p.x > width + 50 || p.y > height + 50) {
        projectiles.splice(i, 1);
      }
    }
  }

  function render() {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, width, height);

    // Cannon barrel
    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(0, -10, CANNON_LENGTH, 20);
    ctx.restore();

    // Cannon base
    ctx.beginPath();
    ctx.arc(cannon.x, cannon.y, CANNON_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();

    // Projectiles
    ctx.fillStyle = "#fbbf24";
    for (const p of projectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // HUD
    const angleDeg = Math.round((cannon.angle * 180) / Math.PI);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`Angle: ${angleDeg}°`, 20, 20);
    ctx.fillText(`Power: ${Math.round(cannon.power)} px/s (${MIN_POWER}-${MAX_POWER})`, 20, 44);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText("Mouse/Touch: Aim | W/S or Up/Down: Power | Space: Launch", 20, 72);
  }

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  requestAnimationFrame(loop);
})();
