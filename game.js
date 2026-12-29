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
  const GRAVITY = 900;
  const CANNON_LENGTH = 56;
  const CANNON_RADIUS = 20;
  const MAX_SHOTS = 5;
  const PAR_SHOTS = 3;
  const STAGE_DURATION = 60;

  const STATES = {
    BOOT: "boot",
    PLAY: "play",
    WIN: "win",
    LOSE: "lose",
  };

  let state = STATES.BOOT;
  let shotsLeft = MAX_SHOTS;
  let score = 0;
  let stageTimeLeft = STAGE_DURATION;
  let lastCombo = 1;

  let width = 0;
  let height = 0;
  let lastTime = performance.now();

  const cannon = {
    x: 80,
    y: 0,
    angle: -Math.PI / 4,
    power: 670,
  };

  const targets = [];
  const springPads = [];
  const bumperOrbs = [];
  const stoneWalls = [];

  const keys = {
    up: false,
    down: false,
  };

  const projectiles = [];

  function setState(nextState) {
    state = nextState;
  }

  function getStarRating() {
    const shotsUsed = MAX_SHOTS - shotsLeft;
    if (shotsUsed <= PAR_SHOTS) return 3;
    if (shotsUsed === PAR_SHOTS + 1) return 2;
    return 1;
  }

  function restartStage() {
    projectiles.length = 0;
    shotsLeft = MAX_SHOTS;
    score = 0;
    stageTimeLeft = STAGE_DURATION;
    lastCombo = 1;
    cannon.angle = -Math.PI / 4;
    cannon.power = 670;
    positionEntities();
    setState(STATES.PLAY);
  }

  function positionEntities() {
    cannon.x = Math.min(110, width * 0.14);
    cannon.y = height - 60;

    targets.length = 0;
    targets.push(
      { x: width * 0.45, y: height - 250, radius: 24, hit: false },
      { x: width * 0.72, y: height - 180, radius: 24, hit: false },
      { x: Math.max(width - 100, width * 0.86), y: height - 100, radius: 22, hit: false }
    );

    springPads.length = 0;
    springPads.push(
      { x: width * 0.34, y: height - 48, w: 96, h: 12 },
      { x: width * 0.62, y: height - 48, w: 96, h: 12 }
    );

    bumperOrbs.length = 0;
    bumperOrbs.push({
      x: width * 0.56,
      y: height - 250,
      radius: 26,
    });

    stoneWalls.length = 0;
    // Static platforms
    stoneWalls.push(
      { x: width * 0.66, y: height - 135, w: 120, h: 20 },
      { x: width * 0.48, y: height - 140, w: 24, h: 104 }
    );
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    positionEntities();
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
    if (state !== STATES.PLAY || shotsLeft <= 0) {
      return;
    }
    shotsLeft -= 1;
    const muzzleX = cannon.x + Math.cos(cannon.angle) * CANNON_LENGTH;
    const muzzleY = cannon.y + Math.sin(cannon.angle) * CANNON_LENGTH;
    projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(cannon.angle) * cannon.power,
      vy: Math.sin(cannon.angle) * cannon.power,
      radius: 8,
      hits: 0,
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
    if (key === "r" && !e.repeat) {
      restartStage();
      return;
    }
    if (key === "w" || e.key === "ArrowUp") {
      keys.up = true;
    } else if (key === "s" || e.key === "ArrowDown") {
      keys.down = true;
    } else if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) {
        if (state === STATES.BOOT) {
          setState(STATES.PLAY);
        } else {
          launchProjectile();
        }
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
    if (state !== STATES.PLAY) {
      return;
    }

    stageTimeLeft = Math.max(0, stageTimeLeft - dt);
    if (stageTimeLeft === 0) {
      setState(STATES.LOSE);
      return;
    }

    if (keys.up) {
      cannon.power = clampPower(cannon.power + POWER_STEP_PER_SEC * dt);
    }
    if (keys.down) {
      cannon.power = clampPower(cannon.power - POWER_STEP_PER_SEC * dt);
    }

    const groundY = height - 36;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Ground bounce
      if (p.y + p.radius >= groundY) {
        p.y = groundY - p.radius;
        p.vy = -p.vy * 0.65;
        p.vx *= 0.88;
        if (Math.abs(p.vy) < 40 && Math.abs(p.vx) < 30) {
          projectiles.splice(i, 1);
          continue;
        }
      }

      // Spring pads
      for (const pad of springPads) {
        if (
          p.x + p.radius > pad.x &&
          p.x - p.radius < pad.x + pad.w &&
          p.y + p.radius >= pad.y &&
          p.y - p.radius <= pad.y + pad.h &&
          p.vy > 0
        ) {
          p.y = pad.y - p.radius;
          p.vy = -Math.max(Math.abs(p.vy) * 1.15, 620);
        }
      }

      // Bumper orbs
      for (const orb of bumperOrbs) {
        const dx = p.x - orb.x;
        const dy = p.y - orb.y;
        const dist = Math.hypot(dx, dy);
        const minDist = p.radius + orb.radius;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          p.x = orb.x + nx * minDist;
          p.y = orb.y + ny * minDist;

          const dot = p.vx * nx + p.vy * ny;
          if (dot < 0) {
            p.vx -= 2 * dot * nx;
            p.vy -= 2 * dot * ny;
            const speed = Math.hypot(p.vx, p.vy);
            const boost = Math.max(speed * 1.08, 480) / (speed || 1);
            p.vx *= boost;
            p.vy *= boost;
          }
        }
      }

      // Stone walls (circle vs AABB)
      for (const wall of stoneWalls) {
        const closestX = Math.max(wall.x, Math.min(p.x, wall.x + wall.w));
        const closestY = Math.max(wall.y, Math.min(p.y, wall.y + wall.h));
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < p.radius * p.radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          p.x = closestX + nx * p.radius;
          p.y = closestY + ny * p.radius;

          const dot = p.vx * nx + p.vy * ny;
          if (dot < 0) {
            p.vx = (p.vx - 2 * dot * nx) * 0.65;
            p.vy = (p.vy - 2 * dot * ny) * 0.65;
          }
        }
      }

      // Targets
      for (const t of targets) {
        if (!t.hit && Math.hypot(p.x - t.x, p.y - t.y) <= p.radius + t.radius) {
          t.hit = true;
          p.hits += 1;
          lastCombo = p.hits;
          const timeBonus = Math.floor(stageTimeLeft);
          score += (100 + timeBonus) * p.hits;

          if (targets.every((item) => item.hit)) {
            projectiles.splice(i, 1);
            setState(STATES.WIN);
          }
          break;
        }
      }

      if (i < projectiles.length && (p.x < -50 || p.x > width + 50)) {
        projectiles.splice(i, 1);
      }
    }

    if (shotsLeft === 0 && projectiles.length === 0) {
      setState(STATES.LOSE);
    }
  }

  function drawSky() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#0284c7");
    skyGrad.addColorStop(0.65, "#38bdf8");
    skyGrad.addColorStop(1, "#bae6fd");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Ground
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, height - 36, width, 36);
  }

  function drawTrajectoryPreview() {
    if (state !== STATES.PLAY) return;

    let px = cannon.x + Math.cos(cannon.angle) * CANNON_LENGTH;
    let py = cannon.y + Math.sin(cannon.angle) * CANNON_LENGTH;
    let vx = Math.cos(cannon.angle) * cannon.power;
    let vy = Math.sin(cannon.angle) * cannon.power;

    const stepDt = 0.04;
    const maxSteps = 28;

    for (let i = 0; i < maxSteps; i++) {
      vy += GRAVITY * stepDt;
      px += vx * stepDt;
      py += vy * stepDt;

      if (px < 0 || px > width || py > height - 36) {
        break;
      }

      const alpha = 0.85 * (1 - i / maxSteps);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.fill();
    }
  }

  function drawCannon() {
    drawTrajectoryPreview();

    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);

    // Barrel
    ctx.fillStyle = "#475569";
    ctx.fillRect(0, -10, CANNON_LENGTH, 20);
    ctx.restore();

    // Base
    ctx.beginPath();
    ctx.arc(cannon.x, cannon.y, CANNON_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#38bdf8";
    ctx.stroke();
  }

  function drawMascot() {
    const mx = cannon.x - 46;
    const my = cannon.y + 4;

    // Body
    ctx.beginPath();
    ctx.arc(mx, my, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#854d0e";
    ctx.stroke();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(mx - 5, my - 3, 2.5, 0, Math.PI * 2);
    ctx.arc(mx + 5, my - 3, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Mouth expression based on state
    ctx.beginPath();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    if (state === STATES.WIN) {
      ctx.arc(mx, my + 2, 6, 0, Math.PI);
    } else if (state === STATES.LOSE) {
      ctx.arc(mx, my + 8, 5, Math.PI, 0);
    } else {
      ctx.moveTo(mx - 4, my + 5);
      ctx.lineTo(mx + 4, my + 5);
    }
    ctx.stroke();
  }

  function drawStar(cx, cy, spikes, outerRadius, innerRadius) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.closePath();
  }

  function drawTargets() {
    for (const t of targets) {
      if (t.hit) continue;

      ctx.save();
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 18;
      drawStar(t.x, t.y, 5, t.radius, t.radius * 0.48);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fef08a";
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHUD() {
    const angleDeg = Math.round((cannon.angle * 180) / Math.PI);
    const remainingTargets = targets.filter((t) => !t.hit).length;

    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(12, 12, 380, 146);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`State: ${state.toUpperCase()}  |  Targets: ${remainingTargets}`, 22, 20);
    ctx.fillText(`Score: ${score}  |  Time: ${Math.ceil(stageTimeLeft)}s  |  Combo: ${lastCombo}x`, 22, 44);
    ctx.fillText(`Angle: ${angleDeg}°  |  Power: ${Math.round(cannon.power)} px/s`, 22, 68);
    ctx.fillText(`Shots Left: ${shotsLeft}`, 22, 92);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("Aim: Mouse/Touch | Power: W/S or Arrows", 22, 118);
    ctx.fillText("Launch: Space | Restart: R", 22, 136);
  }

  function drawObstacles() {
    // Spring pads
    for (const pad of springPads) {
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2;
      ctx.strokeRect(pad.x, pad.y, pad.w, pad.h);
    }

    // Bumper orbs
    for (const orb of bumperOrbs) {
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#a855f7";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#e9d5ff";
      ctx.stroke();
    }

    // Stone walls
    for (const wall of stoneWalls) {
      ctx.fillStyle = "#64748b";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }
  }

  function render() {
    drawSky();
    drawObstacles();
    drawTargets();
    drawMascot();
    drawCannon();

    // Flying mascot projectiles
    for (const p of projectiles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#854d0e";
      ctx.stroke();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(p.x - 2.5, p.y - 2, 1.5, 0, Math.PI * 2);
      ctx.arc(p.x + 2.5, p.y - 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawHUD();

    if (state !== STATES.PLAY) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(0, 0, width, height);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = state === STATES.WIN ? "#4ade80" : state === STATES.LOSE ? "#f87171" : "#38bdf8";
      ctx.font = "700 36px system-ui, sans-serif";
      const title =
        state === STATES.BOOT
          ? "CANNON BOUNCE"
          : state === STATES.WIN
            ? "STAGE CLEARED!"
            : "OUT OF SHOTS!";
      ctx.fillText(title, width / 2, height / 2 - 20);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 18px system-ui, sans-serif";
      const subtitle =
        state === STATES.BOOT ? "Press Space to Start" : "Press R to Restart Stage";
      ctx.fillText(subtitle, width / 2, height / 2 + 24);

      if (state === STATES.WIN) {
        const stars = getStarRating();
        const starText = "★".repeat(stars) + "☆".repeat(3 - stars);
        ctx.fillStyle = "#facc15";
        ctx.font = "700 30px system-ui, sans-serif";
        ctx.fillText(starText, width / 2, height / 2 + 64);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "500 15px system-ui, sans-serif";
        ctx.fillText(
          `Score: ${score}  |  Shots: ${MAX_SHOTS - shotsLeft} (Par: ${PAR_SHOTS})`,
          width / 2,
          height / 2 + 98
        );
      }
    }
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
