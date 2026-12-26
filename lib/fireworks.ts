type Rocket = { x: number; y: number; vy: number; top: number; colour: string };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; fade: number; colour: string };

const COLOURS = ['#f5c451', '#ffe49a', '#ffffff', '#7db4ff', '#ff7d92', '#7bf1a8', '#c79bff'];

/** Fireworks over the whole screen for some seconds. Never takes clicks. Returns a function that stops them. */
export function startFireworks(seconds: number, zIndex: number): () => void {
  const canvas = document.createElement('canvas');
  canvas.id = 'new-year-fireworks';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${zIndex}`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  document.body.appendChild(canvas);

  let width = 0;
  let height = 0;
  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
  };
  resize();
  window.addEventListener('resize', resize);

  const perBurst = width < 640 ? 44 : 70;
  let rockets: Rocket[] = [];
  let sparks: Spark[] = [];

  const launch = () => {
    const top = height * (0.12 + Math.random() * 0.33);
    rockets.push({
      x: width * (0.1 + Math.random() * 0.8),
      y: height,
      vy: -(height - top) / 0.75,
      top,
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    });
  };

  const burst = (rocket: Rocket) => {
    const power = 130 + Math.random() * 130;
    const second = COLOURS[Math.floor(Math.random() * COLOURS.length)];
    for (let i = 0; i < perBurst; i++) {
      const angle = (i / perBurst) * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.65);
      sparks.push({
        x: rocket.x,
        y: rocket.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        fade: 0.55 + Math.random() * 0.35,
        colour: i % 3 ? rocket.colour : second,
      });
    }
  };

  let raf = 0;
  let elapsed = 0;
  let nextLaunch = 0;
  let last = performance.now();
  const stop = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    canvas.remove();
  };
  const loop = (time: number) => {
    const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;
    elapsed += dt;
    if (elapsed < seconds && elapsed >= nextLaunch) {
      launch();
      nextLaunch = elapsed + 0.2 + Math.random() * 0.35;
    }
    if (elapsed >= seconds && !rockets.length && !sparks.length) return stop();

    ctx.clearRect(0, 0, width, height);
    const line = (x: number, y: number, vx: number, vy: number, colour: string, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * 0.05, y - vy * 0.05);
      ctx.stroke();
    };
    rockets = rockets.filter((rocket) => {
      rocket.y += rocket.vy * dt;
      line(rocket.x, rocket.y, 0, rocket.vy, rocket.colour, 0.9);
      if (rocket.y > rocket.top) return true;
      burst(rocket);
      return false;
    });
    const drag = Math.exp(-dt * 1.1);
    sparks = sparks.filter((spark) => {
      spark.vx *= drag;
      spark.vy = spark.vy * drag + 95 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= spark.fade * dt;
      if (spark.life <= 0) return false;
      line(spark.x, spark.y, spark.vx, spark.vy, spark.colour, spark.life);
      return true;
    });
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return stop;
}
