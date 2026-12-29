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

  // Web Audio synthesizer
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playCannonBlast() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playSpringBoing() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.18);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playBumperChime() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    [660, 990].forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);

      gain.gain.setValueAtTime(0.18, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + idx * 0.03);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.24 + idx * 0.03);
    });
  }

  function playVictoryFanfare() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const start = now + idx * 0.09;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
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
  let currentStage = 1;
  const TOTAL_STAGES = 5;
  let shotsLeft = MAX_SHOTS;
  let score = 0;
  let stageTimeLeft = STAGE_DURATION;
  let stageClock = 0;
  let windX = 0;
  let lastCombo = 1;

  let width = 0;
  let height = 0;
  let skyGrad = null;
  let lastTime = performance.now();

  const cannon = {
    x: 80,
    y: 0,
    angle: -Math.PI / 4,
    power: 670,
    recoil: 0,
    flash: 0,
  };

  const STAGE_THEMES = {
    1: { accent: "#38bdf8", barrel: "#475569", trim: "#7dd3fc" },
    2: { accent: "#34d399", barrel: "#334155", trim: "#6ee7b7" },
    3: { accent: "#2dd4bf", barrel: "#1e293b", trim: "#5eead4" },
    4: { accent: "#fbbf24", barrel: "#3f3f46", trim: "#fde047" },
    5: { accent: "#a855f7", barrel: "#312e81", trim: "#d8b4fe" },
  };

  const STAGE_GIFTS = {
    1: "🎁 Gift Unlocked: Golden Mascot Helmet",
    2: "🎁 Gift Unlocked: Turbo Spring Boots",
    3: "🎁 Gift Unlocked: Windbreaker Cape",
    4: "🎁 Gift Unlocked: Sky Elevator Badge",
    5: "🏆 Grand Gift: Master Cannonier Crown!",
  };

  const unlockedGifts = new Set();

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

  function restartStage(stageNum = currentStage) {
    currentStage = Math.max(1, Math.min(TOTAL_STAGES, stageNum));
    projectiles.length = 0;
    shotsLeft = MAX_SHOTS;
    score = 0;
    stageTimeLeft = STAGE_DURATION;
    stageClock = 0;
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
    springPads.length = 0;
    bumperOrbs.length = 0;
    stoneWalls.length = 0;
    windX = 0;

    if (currentStage === 1) {
      // Stage 1: Static platforms & spring pads
      targets.push(
        { x: width * 0.45, y: height - 250, radius: 24, hit: false },
        { x: width * 0.72, y: height - 180, radius: 24, hit: false },
        { x: Math.max(width - 100, width * 0.86), y: height - 100, radius: 22, hit: false }
      );
      springPads.push(
        { x: width * 0.34, y: height - 48, w: 96, h: 12 },
        { x: width * 0.62, y: height - 48, w: 96, h: 12 }
      );
      bumperOrbs.push({ x: width * 0.56, y: height - 250, radius: 26 });
      stoneWalls.push(
        { x: width * 0.66, y: height - 135, w: 120, h: 20 },
        { x: width * 0.48, y: height - 140, w: 24, h: 104 }
      );
    } else if (currentStage === 2) {
      // Stage 2: Moving platforms
      targets.push(
        { x: width * 0.42, y: height - 270, radius: 24, hit: false },
        { x: width * 0.68, y: height - 230, radius: 24, hit: false },
        { x: width * 0.84, y: height - 150, radius: 22, hit: false }
      );
      springPads.push({ x: width * 0.32, y: height - 48, w: 96, h: 12 });
      stoneWalls.push(
        { x: width * 0.42, baseX: width * 0.42, y: height - 170, w: 110, h: 18, moveX: 70, speed: 2.0 },
        { x: width * 0.68, baseX: width * 0.68, y: height - 130, w: 110, h: 18, moveX: -65, speed: 2.4 }
      );
    } else if (currentStage === 3) {
      // Stage 3: Wind
      windX = -160;
      targets.push(
        { x: width * 0.48, y: height - 240, radius: 24, hit: false },
        { x: width * 0.72, y: height - 260, radius: 24, hit: false },
        { x: width * 0.85, y: height - 130, radius: 22, hit: false }
      );
      springPads.push({ x: width * 0.4, y: height - 48, w: 100, h: 12 });
      stoneWalls.push({ x: width * 0.6, y: height - 145, w: 24, h: 109 });
    } else if (currentStage === 4) {
      // Stage 4: Elevators (vertical moving platforms)
      targets.push(
        { x: width * 0.46, y: height - 280, radius: 24, hit: false },
        { x: width * 0.7, y: height - 210, radius: 24, hit: false },
        { x: width * 0.86, y: height - 260, radius: 22, hit: false }
      );
      springPads.push({ x: width * 0.3, y: height - 48, w: 90, h: 12 });
      stoneWalls.push(
        { x: width * 0.44, y: height - 160, baseY: height - 160, w: 96, h: 18, moveY: 65, speed: 2.2 },
        { x: width * 0.68, y: height - 140, baseY: height - 140, w: 96, h: 18, moveY: -65, speed: 2.5 }
      );
    } else if (currentStage === 5) {
      // Stage 5: Dual bumpers
      targets.push(
        { x: width * 0.48, y: height - 290, radius: 23, hit: false },
        { x: width * 0.72, y: height - 270, radius: 23, hit: false },
        { x: width * 0.87, y: height - 160, radius: 22, hit: false }
      );
      springPads.push({ x: width * 0.35, y: height - 48, w: 96, h: 12 });
      bumperOrbs.push(
        { x: width * 0.48, y: height - 185, radius: 26 },
        { x: width * 0.7, y: height - 175, radius: 26 }
      );
      stoneWalls.push({ x: width * 0.58, y: height - 130, w: 24, h: 94 });
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextWidth = window.innerWidth;
    const nextHeight = window.innerHeight;
    if (nextWidth === width && nextHeight === height) {
      return;
    }

    width = nextWidth;
    height = nextHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#0284c7");
    skyGrad.addColorStop(0.65, "#38bdf8");
    skyGrad.addColorStop(1, "#bae6fd");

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
    cannon.recoil = 1;
    cannon.flash = 1;
    playCannonBlast();
    const muzzleX = cannon.x + Math.cos(cannon.angle) * CANNON_LENGTH;
    const muzzleY = cannon.y + Math.sin(cannon.angle) * CANNON_LENGTH;
    projectiles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(cannon.angle) * cannon.power,
      vy: Math.sin(cannon.angle) * cannon.power,
      radius: 8,
      hits: 0,
      idleTime: 0,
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
      restartStage(currentStage);
      return;
    }
    if (key >= "1" && key <= "5" && !e.repeat) {
      restartStage(Number(key));
      return;
    }
    if (key === "n" && !e.repeat && state === STATES.WIN) {
      const next = currentStage < TOTAL_STAGES ? currentStage + 1 : 1;
      restartStage(next);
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

    stageClock += dt;
    cannon.recoil = Math.max(0, cannon.recoil - dt * 6);
    cannon.flash = Math.max(0, cannon.flash - dt * 8);
    stageTimeLeft = Math.max(0, stageTimeLeft - dt);
    if (stageTimeLeft === 0) {
      setState(STATES.LOSE);
      return;
    }

    for (const wall of stoneWalls) {
      if (wall.moveX) {
        wall.x = wall.baseX + Math.sin(stageClock * wall.speed) * wall.moveX;
      }
      if (wall.moveY) {
        wall.y = wall.baseY + Math.sin(stageClock * wall.speed) * wall.moveY;
      }
    }

    if (keys.up) {
      cannon.power = clampPower(cannon.power + POWER_STEP_PER_SEC * dt);
    }
    if (keys.down) {
      cannon.power = clampPower(cannon.power - POWER_STEP_PER_SEC * dt);
    }

    const groundY = height - 36;
    const SUBSTEPS = 2;
    const subDt = dt / SUBSTEPS;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      let removed = false;

      for (let s = 0; s < SUBSTEPS && !removed; s++) {
        p.vx += windX * subDt;
        p.vy += GRAVITY * subDt;
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;

        // Ground bounce
        if (p.y + p.radius >= groundY) {
          p.y = groundY - p.radius;
          p.vy = Math.abs(p.vy) < 45 ? 0 : -p.vy * 0.65;
          p.vx *= 0.88;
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
            p.idleTime = 0;
            playSpringBoing();
          }
        }

        // Bumper orbs
        for (const orb of bumperOrbs) {
          const dx = p.x - orb.x;
          const dy = p.y - orb.y;
          const dist = Math.hypot(dx, dy);
          const minDist = p.radius + orb.radius;
          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const ny = dist > 0.001 ? dy / dist : -1;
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
              p.idleTime = 0;
              playBumperChime();
            }
          }
        }

        // Stone walls (circle vs AABB, including inside-box fallback)
        for (const wall of stoneWalls) {
          const closestX = Math.max(wall.x, Math.min(p.x, wall.x + wall.w));
          const closestY = Math.max(wall.y, Math.min(p.y, wall.y + wall.h));
          const dx = p.x - closestX;
          const dy = p.y - closestY;
          const distSq = dx * dx + dy * dy;

          if (distSq < p.radius * p.radius) {
            let nx = 0;
            let ny = 0;
            if (distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              nx = dx / dist;
              ny = dy / dist;
              p.x = closestX + nx * p.radius;
              p.y = closestY + ny * p.radius;
            } else {
              // Center is inside AABB: push out along nearest edge
              const leftPen = p.x - wall.x;
              const rightPen = wall.x + wall.w - p.x;
              const topPen = p.y - wall.y;
              const bottomPen = wall.y + wall.h - p.y;
              const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
              if (minPen === topPen) {
                ny = -1;
                p.y = wall.y - p.radius;
              } else if (minPen === bottomPen) {
                ny = 1;
                p.y = wall.y + wall.h + p.radius;
              } else if (minPen === leftPen) {
                nx = -1;
                p.x = wall.x - p.radius;
              } else {
                nx = 1;
                p.x = wall.x + wall.w + p.radius;
              }
            }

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
              removed = true;
              unlockedGifts.add(currentStage);
              playVictoryFanfare();
              setState(STATES.WIN);
            }
            break;
          }
        }
      }

      if (removed) continue;

      // Prevent stuck mascot: despawn if settled at low speed or out of bounds
      if (Math.hypot(p.vx, p.vy) < 35) {
        p.idleTime += dt;
      } else {
        p.idleTime = 0;
      }

      if (p.idleTime > 0.35 || p.x < -50 || p.x > width + 50 || p.y > height + 50) {
        projectiles.splice(i, 1);
      }
    }

    if (shotsLeft === 0 && projectiles.length === 0) {
      setState(STATES.LOSE);
    }
  }

  function drawSky() {
    if (currentStage === 4) {
      // Sunset Peaks
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#7c2d12");
      grad.addColorStop(0.55, "#ea580c");
      grad.addColorStop(1, "#fde047");
      ctx.fillStyle = grad;
    } else if (currentStage === 5) {
      // Starry Night
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#090d16");
      grad.addColorStop(0.65, "#1e1b4b");
      grad.addColorStop(1, "#312e81");
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = skyGrad || "#38bdf8";
    }
    ctx.fillRect(0, 0, width, height);

    const groundY = height - 36;

    if (currentStage === 1) {
      // Sunny Meadow: rolling hills & clouds
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(width * 0.22, height * 0.2, 26, 0, Math.PI * 2);
      ctx.arc(width * 0.26, height * 0.19, 32, 0, Math.PI * 2);
      ctx.arc(width * 0.3, height * 0.21, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(34, 197, 94, 0.35)";
      ctx.beginPath();
      ctx.arc(width * 0.25, groundY + 40, 180, Math.PI, 0);
      ctx.arc(width * 0.75, groundY + 50, 220, Math.PI, 0);
      ctx.fill();
    } else if (currentStage === 2) {
      // Emerald Valley: mountain silhouettes
      ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(width * 0.2, groundY - 140);
      ctx.lineTo(width * 0.42, groundY);
      ctx.lineTo(width * 0.65, groundY - 170);
      ctx.lineTo(width, groundY);
      ctx.closePath();
      ctx.fill();
    } else if (currentStage === 3) {
      // Windy Canyon: mesas & wind streaks
      ctx.fillStyle = "rgba(20, 184, 166, 0.25)";
      ctx.fillRect(width * 0.15, groundY - 110, 110, 110);
      ctx.fillRect(width * 0.65, groundY - 140, 130, 140);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const wy = height * (0.2 + i * 0.14);
        const wx = ((width - ((stageClock * 180 + i * 210) % (width + 120))) + width) % width;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 55, wy);
        ctx.stroke();
      }
    } else if (currentStage === 4) {
      // Sunset Peaks: glowing sun & silhouettes
      ctx.fillStyle = "rgba(254, 240, 138, 0.55)";
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.32, 48, 0, Math.PI * 2);
      ctx.fill();
    } else if (currentStage === 5) {
      // Starry Night: twinkling stars & moon
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 137) % 100) * (width / 100);
        const sy = ((i * 73) % 55) * (height / 100);
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.18, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, groundY, width, 36);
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
      vx += windX * stepDt;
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

    const theme = STAGE_THEMES[currentStage] || STAGE_THEMES[1];
    const recoilOffset = cannon.recoil * 10;

    ctx.save();
    ctx.translate(cannon.x, cannon.y);
    ctx.rotate(cannon.angle);

    // Muzzle flash on fire
    if (cannon.flash > 0) {
      ctx.save();
      ctx.globalAlpha = cannon.flash;
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(CANNON_LENGTH - recoilOffset + 10, 0, 14 * cannon.flash + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(CANNON_LENGTH - recoilOffset + 14, 0, 8 * cannon.flash + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tapered barrel with recoil
    ctx.fillStyle = theme.barrel;
    ctx.beginPath();
    ctx.moveTo(-recoilOffset, -12);
    ctx.lineTo(CANNON_LENGTH - recoilOffset, -8);
    ctx.lineTo(CANNON_LENGTH - recoilOffset, 8);
    ctx.lineTo(-recoilOffset, 12);
    ctx.closePath();
    ctx.fill();

    // Barrel trim & muzzle ring
    ctx.fillStyle = theme.trim;
    ctx.fillRect(CANNON_LENGTH - recoilOffset - 6, -10, 6, 20);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(10 - recoilOffset, -3, CANNON_LENGTH - 22, 6);
    ctx.restore();

    // Carriage / wheel base
    ctx.beginPath();
    ctx.arc(cannon.x, cannon.y, CANNON_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();

    // Inner hub
    ctx.beginPath();
    ctx.arc(cannon.x, cannon.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = theme.trim;
    ctx.fill();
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
    const windLabel = windX !== 0 ? `  |  Wind: ${windX} px/s²` : "";
    ctx.fillText(`Stage: ${currentStage}/${TOTAL_STAGES}  |  Targets: ${remainingTargets}${windLabel}`, 22, 20);
    ctx.fillText(`Score: ${score}  |  Time: ${Math.ceil(stageTimeLeft)}s  |  Combo: ${lastCombo}x`, 22, 44);
    ctx.fillText(`Angle: ${angleDeg}°  |  Power: ${Math.round(cannon.power)} px/s`, 22, 68);
    ctx.fillText(`Shots Left: ${shotsLeft}`, 22, 92);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText("Aim: Mouse/Touch | Power: W/S or Arrows", 22, 118);
    ctx.fillText("Launch: Space | Restart: R | Stages: 1-5", 22, 136);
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
            : stageTimeLeft === 0
              ? "TIME'S UP!"
              : "OUT OF SHOTS!";
      ctx.fillText(title, width / 2, height / 2 - 20);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 18px system-ui, sans-serif";
      const subtitle =
        state === STATES.BOOT
          ? "Press Space to Start"
          : state === STATES.WIN
            ? "Press N for Next Stage | R to Restart"
            : "Press R to Restart Stage";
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

        const giftText = STAGE_GIFTS[currentStage];
        if (giftText) {
          ctx.fillStyle = "#4ade80";
          ctx.font = "600 16px system-ui, sans-serif";
          ctx.fillText(giftText, width / 2, height / 2 + 128);
        }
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
