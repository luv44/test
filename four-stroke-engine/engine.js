// Browser behaviour for the four-stroke figure. CFG and the Anatomy kit globals (iso, translateAlong, pathOf) come from the build.
(() => {
  const { P, R, L, TDC, CYCLE_SECONDS } = CFG;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const zp = (deg) => {
    const t = (deg * Math.PI) / 180;
    return R * Math.cos(t) + Math.sqrt(L * L - R * R * Math.sin(t) * Math.sin(t));
  };
  const pinAt = (deg) => {
    const t = (deg * Math.PI) / 180;
    return [R * Math.sin(t), 0, R * Math.cos(t)];
  };
  const liftIntake = (f) => (f < 200 ? 2.4 * Math.sin((Math.PI * f) / 200) : 0);
  const liftExhaust = (f) => (f >= 500 ? 2.4 * Math.sin((Math.PI * (f - 500)) / 220) : 0);
  const burnAt = (f) => {
    if (f < 344 || f > 520) return 0;
    const rise = Math.min(1, (f - 344) / 14);
    const fall = 1 - Math.min(1, Math.max(0, (f - 420) / 100));
    return rise * fall;
  };
  const lerp = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);

  const STROKES = [
    { name: "Intake", text: "Piston moving down. The intake valve is open and the air-fuel mixture is drawn into the cylinder." },
    { name: "Compression", text: "Both valves are shut. The piston moves up and squeezes the mixture into the top of the cylinder." },
    { name: "Power", text: "The spark plug ignites the compressed mixture. The burning gas pushes the piston down and turns the crankshaft." },
    { name: "Exhaust", text: "The exhaust valve is open. The piston moves up and pushes the burnt gas out through the exhaust port." },
  ];

  const el = {
    play: $("#play"),
    speed: $("#speed"),
    speedOut: $("#speed-out"),
    status: $("#status"),
    readout: $("[data-readout]"),
    piston: $("#piston"),
    valveI: $("#valveI"),
    valveE: $("#valveE"),
    rod: $("#rod"),
    crank: $("#crank"),
    crankPin: $("#crankpin"),
    glow: $("#glow"),
    spark: $("#spark"),
    strokeButtons: $$("[data-stroke]"),
    flowI: [0, 1, 2].map((i) => $("#dotI" + i)),
    flowE: [0, 1, 2].map((i) => $("#dotE" + i)),
  };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let phi = 0; // crank angle over one full cycle, 0 to 720 degrees
  let playing = !reduced.matches;
  let speed = 1;
  let last = 0;

  function render() {
    const f = phi;
    const deg = f % 360;
    const wristZ = zp(deg);
    const pin = pinAt(deg);

    // Moving parts: piston and valves translate; rod and crank are redrawn between their real ends.
    el.piston.setAttribute("transform", translateAlong(P, [0, 0, wristZ - TDC]));
    el.valveI.setAttribute("transform", translateAlong(P, [0, 0, -liftIntake(f)]));
    el.valveE.setAttribute("transform", translateAlong(P, [0, 0, -liftExhaust(f)]));

    const wrist = iso([0, 0, wristZ], P);
    const pinPt = iso(pin, P);
    const hub = iso([0, 0, 0], P);
    el.rod.setAttribute("d", pathOf([wrist, pinPt]));
    el.crank.setAttribute("d", pathOf([hub, pinPt]));
    el.crankPin.setAttribute("cx", pinPt[0].toFixed(2));
    el.crankPin.setAttribute("cy", pinPt[1].toFixed(2));

    // Combustion glow in the chamber between piston crown and head.
    const burn = burnAt(f);
    const chamber = iso([0, 0, (wristZ + 7 + 54) / 2], P);
    el.glow.setAttribute("cx", chamber[0].toFixed(2));
    el.glow.setAttribute("cy", chamber[1].toFixed(2));
    el.glow.setAttribute("rx", (7 + 12 * burn).toFixed(2));
    el.glow.setAttribute("ry", (7 + 12 * burn).toFixed(2));
    el.glow.setAttribute("opacity", burn.toFixed(3));

    // Spark: a short flash at the plug tip just before top dead centre.
    const sparkOn = f >= 340 && f <= 358 ? Math.min((f - 340) / 12, (358 - f) / 6, 1) : 0;
    const tip = iso([0, 0, 48], P);
    el.spark.setAttribute("cx", tip[0].toFixed(2));
    el.spark.setAttribute("cy", tip[1].toFixed(2));
    el.spark.setAttribute("r", (2 + 3 * sparkOn).toFixed(2));
    el.spark.setAttribute("opacity", Math.max(0, sparkOn).toFixed(3));

    // Gas flow: dots travel through the intake port while it is open, and out through the exhaust port.
    const intakeA = [-30, 0, 56], intakeB = [-5, 0, 50];
    const exhaustA = [5, 0, 50], exhaustB = [30, 0, 56];
    el.flowI.forEach((dot, i) => {
      const s = f < 200 ? (f / 200 + i / 3) % 1 : -1;
      const p = iso(lerp(intakeA, intakeB, Math.max(0, s)), P);
      dot.setAttribute("cx", p[0].toFixed(2));
      dot.setAttribute("cy", p[1].toFixed(2));
      dot.setAttribute("opacity", s < 0 ? "0" : (0.9 * Math.sin(Math.PI * s)).toFixed(3));
    });
    el.flowE.forEach((dot, i) => {
      const s = f >= 500 ? ((f - 500) / 220 + i / 3) % 1 : -1;
      const p = iso(lerp(exhaustA, exhaustB, Math.max(0, s)), P);
      dot.setAttribute("cx", p[0].toFixed(2));
      dot.setAttribute("cy", p[1].toFixed(2));
      dot.setAttribute("opacity", s < 0 ? "0" : (0.9 * Math.sin(Math.PI * s)).toFixed(3));
    });

    // Text, stroke cards and buttons follow the same angle.
    const stroke = Math.min(3, Math.floor(f / 180));
    const label = `${STROKES[stroke].name} · crank ${Math.round(f)}° of 720°`;
    if (el.readout && el.readout.textContent !== label) el.readout.textContent = label;
    if (el.status.textContent !== STROKES[stroke].text) el.status.textContent = STROKES[stroke].text;
    el.strokeButtons.forEach((button) => {
      const on = Number(button.dataset.stroke) === stroke;
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const stage = document.querySelector(".iso-stage");
    if (stage) stage.setAttribute("aria-valuetext", label);
  }

  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (playing) phi = (phi + (dt * speed * 720) / CYCLE_SECONDS) % 720;
    render();
    requestAnimationFrame(frame);
  }

  function setPlaying(next) {
    playing = next;
    el.play.textContent = playing ? "Pause" : "Play";
    el.play.setAttribute("aria-pressed", playing ? "true" : "false");
  }

  el.play.addEventListener("click", () => setPlaying(!playing));
  el.speed.addEventListener("input", () => {
    speed = Number(el.speed.value);
    el.speedOut.textContent = speed + "×";
  });
  el.strokeButtons.forEach((button) =>
    button.addEventListener("click", () => {
      phi = Number(button.dataset.stroke) * 180;
      render();
    }),
  );
  document.addEventListener("keydown", (event) => {
    if (event.target && /INPUT|BUTTON|TEXTAREA/.test(event.target.tagName) && event.key !== " ") return;
    if (event.key === " ") {
      event.preventDefault();
      setPlaying(!playing);
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const current = Math.min(3, Math.floor(phi / 180));
      const next = (current + (event.key === "ArrowRight" ? 1 : 3)) % 4;
      phi = next * 180;
      render();
    }
  });

  setPlaying(playing);
  render();
  requestAnimationFrame(frame);
})();
