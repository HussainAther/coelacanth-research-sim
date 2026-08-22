(() => {
  "use strict";

  const canvas = document.getElementById("simCanvas");
  const ctx = canvas.getContext("2d");

  const controls = {
    depth: document.getElementById("depth"),
    lipid: document.getElementById("lipid"),
    offsetX: document.getElementById("offsetX"),
    offsetY: document.getElementById("offsetY"),
    current: document.getElementById("current"),
    effort: document.getElementById("effort"),
    phase: document.getElementById("phase"),
    tail: document.getElementById("tail"),
  };

  const output = {
    depthValue: document.getElementById("depthValue"),
    lipidValue: document.getElementById("lipidValue"),
    offsetXValue: document.getElementById("offsetXValue"),
    offsetYValue: document.getElementById("offsetYValue"),
    currentValue: document.getElementById("currentValue"),
    effortValue: document.getElementById("effortValue"),
    phaseValue: document.getElementById("phaseValue"),
    tailValue: document.getElementById("tailValue"),
    buoyancyReadout: document.getElementById("buoyancyReadout"),
    torqueReadout: document.getElementById("torqueReadout"),
    energyReadout: document.getElementById("energyReadout"),
    gaitReadout: document.getElementById("gaitReadout"),
    modelState: document.getElementById("modelState"),
    resetButton: document.getElementById("resetButton"),
  };

  const body = {
    length: 1.5,
    height: 0.38,
    mass: 45,
    inertia: 6.4,
  };

  const sim = {
    t: 0,
    last: 0,
    x: 0,
    y: 0,
    vx: 0.032,
    vy: -0.012,
    pitch: -0.08,
    omega: 0,
    trail: [],
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;

  function readModel() {
    const depth = Number(controls.depth.value);
    const lipidBias = Number(controls.lipid.value);
    const current = Number(controls.current.value);
    const effort = Number(controls.effort.value);
    const phase = Number(controls.phase.value);
    const tail = Number(controls.tail.value);
    const offsetX = Number(controls.offsetX.value);
    const offsetY = Number(controls.offsetY.value);
    const buoyancy = buoyancyAtDepth(depth) + lipidBias;
    const gaitFidelity = Math.max(0, Math.cos(((phase - 180) * Math.PI) / 180));
    const phasePenalty = 1 - gaitFidelity;
    const energyProxy = effort * effort * (1 + phasePenalty * 1.7) + tail * tail * 5.2;

    return {
      depth,
      lipidBias,
      current,
      effort,
      phase,
      tail,
      offsetX,
      offsetY,
      buoyancy,
      gaitFidelity,
      energyProxy,
    };
  }

  function buoyancyAtDepth(depth) {
    // Anchored to Lauridsen et al. values: near-neutral from 190-400 m, positive near surface, negative deeper.
    if (depth <= 190) return lerp(3.83, 0.26, depth / 190);
    if (depth <= 400) return lerp(0.26, -0.49, (depth - 190) / 210);
    if (depth <= 700) return lerp(-0.49, -1.32, (depth - 400) / 300);
    return -1.32;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    sim.t = 0;
    sim.last = 0;
    sim.x = 0;
    sim.y = 0;
    sim.vx = 0.032;
    sim.vy = -0.012;
    sim.pitch = -0.08;
    sim.omega = 0;
    sim.trail = [];
    controls.tail.value = "0";
    updateLabels();
  }

  function update(dt) {
    const model = readModel();
    const phaseRad = (model.phase * Math.PI) / 180;
    const gait = model.gaitFidelity;
    const currentX = 0.018 + Math.sin(sim.t * 0.22) * 0.006;
    const currentY = -model.current;
    const buoyForce = model.buoyancy * 0.001 * body.mass * 9.81;
    const cobX = (model.offsetX / 1000) * body.length;
    const cobY = (model.offsetY / 1000) * body.height;
    const hydroTorque = body.mass * 9.81 * (cobX * Math.cos(sim.pitch) - cobY * Math.sin(sim.pitch));
    const finOsc = Math.sin(sim.t * 2.2) - Math.sin(sim.t * 2.2 + phaseRad);
    const finStability = -sim.pitch * model.effort * (0.35 + gait * 0.65);
    const finTorque = finStability + finOsc * model.effort * 0.035;
    const tailImpulse = model.tail * 0.12;
    const damping = -sim.omega * 1.85;
    const pitchAcceleration = (hydroTorque + finTorque + damping) / body.inertia;

    sim.omega += pitchAcceleration * dt;
    sim.pitch += sim.omega * dt;
    sim.pitch = clamp(sim.pitch, -Math.PI * 0.72, Math.PI * 0.72);
    sim.omega = clamp(sim.omega, -1.4, 1.4);

    const thrust = model.effort * (0.006 + gait * 0.014);
    sim.vx += (currentX - sim.vx) * dt * 0.9 + Math.cos(sim.pitch) * thrust * dt + Math.cos(sim.pitch) * tailImpulse * dt;
    sim.vy += (currentY - sim.vy) * dt * 0.9 + Math.sin(sim.pitch) * thrust * dt - buoyForce / body.mass * dt * 0.04 + Math.sin(sim.pitch) * tailImpulse * dt;
    sim.vx *= 1 - Math.min(0.8, dt * 0.12);
    sim.vy *= 1 - Math.min(0.8, dt * 0.12);
    sim.x += sim.vx * dt;
    sim.y += sim.vy * dt;

    if (model.tail > 0) {
      controls.tail.value = String(Math.max(0, model.tail - dt * 0.55));
    }

    sim.trail.push({ x: sim.x, y: sim.y });
    if (sim.trail.length > 220) sim.trail.shift();

    updateLabels(model, hydroTorque + finTorque);
  }

  function updateLabels(model = readModel(), torque = 0) {
    output.depthValue.textContent = `${Math.round(model.depth)} m`;
    output.lipidValue.textContent = `${model.lipidBias.toFixed(2)} per mille`;
    output.offsetXValue.textContent = `${model.offsetX.toFixed(1)} per mille TL`;
    output.offsetYValue.textContent = `${model.offsetY.toFixed(1)} per mille height`;
    output.currentValue.textContent = `${model.current.toFixed(3)} m/s`;
    output.effortValue.textContent = `${Math.round(model.effort * 100)}%`;
    output.phaseValue.textContent = `${Math.round(model.phase)} deg`;
    output.tailValue.textContent = `${Math.round(model.tail * 100)}%`;
    output.buoyancyReadout.textContent = `${model.buoyancy.toFixed(2)} per mille`;
    output.torqueReadout.textContent = `${(torque * 1000).toFixed(1)} kN mm`;
    output.energyReadout.textContent = model.energyProxy.toFixed(2);
    output.gaitReadout.textContent = `${Math.round(model.gaitFidelity * 100)}%`;

    const absBuoy = Math.abs(model.buoyancy);
    if (absBuoy < 0.6 && Math.abs(sim.pitch) < 0.35) output.modelState.textContent = "Neutral drift";
    else if (sim.pitch > 0.75) output.modelState.textContent = "Head-up torque";
    else if (sim.pitch < -0.75) output.modelState.textContent = "Headstand tendency";
    else if (model.buoyancy > 0.8) output.modelState.textContent = "Positive buoyancy";
    else if (model.buoyancy < -0.8) output.modelState.textContent = "Negative buoyancy";
    else output.modelState.textContent = "Corrected drift";
  }

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const model = readModel();
    ctx.clearRect(0, 0, w, h);
    drawBackground(w, h, model);
    drawTrail(w, h);
    drawCoelacanth(w, h, model);
    drawPhasePlot(w, h, model);
    drawDepthGauge(w, h, model);
  }

  function drawBackground(w, h, model) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#102933");
    gradient.addColorStop(1, "#02080b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#7de3ae";
    ctx.lineWidth = 1;
    for (let y = 70; y < h - 60; y += 54) {
      ctx.beginPath();
      for (let x = -20; x < w + 40; x += 28) {
        const yy = y + Math.sin(x * 0.012 + sim.t * 0.8) * 10 - model.current * 120;
        if (x === -20) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTrail(w, h) {
    const cx = w * 0.52;
    const cy = h * 0.52;
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    sim.trail.forEach((point, index) => {
      const x = cx + (point.x - sim.x) * 520;
      const y = cy + (point.y - sim.y) * 520;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawCoelacanth(w, h, model) {
    const cx = w * 0.52;
    const cy = h * 0.52;
    const scale = clamp(Math.min(w, h) / 560, 0.62, 1.15);
    const length = 250 * scale;
    const height = 68 * scale;
    const phaseRad = (model.phase * Math.PI) / 180;
    const leftPectoral = Math.sin(sim.t * 2.2);
    const rightPectoral = Math.sin(sim.t * 2.2 + phaseRad);
    const leftPelvic = Math.sin(sim.t * 2.2 + phaseRad);
    const rightPelvic = Math.sin(sim.t * 2.2);
    const cobX = (model.offsetX / 1000) * length;
    const cobY = -(model.offsetY / 1000) * height;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sim.pitch);

    drawTorqueVector(cobX, cobY, model);
    drawFin(-20 * scale, -height * 0.42, -1, leftPectoral, model.effort, scale);
    drawFin(16 * scale, height * 0.42, 1, rightPectoral, model.effort, scale);
    drawFin(-78 * scale, height * 0.36, 1, rightPelvic, model.effort * 0.62, scale);
    drawFin(-92 * scale, -height * 0.34, -1, leftPelvic, model.effort * 0.62, scale);

    const bodyGradient = ctx.createLinearGradient(-length * 0.5, 0, length * 0.5, 0);
    bodyGradient.addColorStop(0, "#183a43");
    bodyGradient.addColorStop(0.55, "#315b63");
    bodyGradient.addColorStop(1, "#88a8ad");
    ctx.fillStyle = bodyGradient;
    ctx.strokeStyle = "rgba(233, 251, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(length * 0.48, 0);
    ctx.bezierCurveTo(length * 0.32, -height * 0.56, -length * 0.22, -height * 0.62, -length * 0.5, -height * 0.22);
    ctx.bezierCurveTo(-length * 0.58, -height * 0.04, -length * 0.58, height * 0.04, -length * 0.5, height * 0.22);
    ctx.bezierCurveTo(-length * 0.22, height * 0.62, length * 0.32, height * 0.56, length * 0.48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#081114";
    ctx.beginPath();
    ctx.arc(length * 0.34, -height * 0.12, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9fbff";
    ctx.beginPath();
    ctx.arc(length * 0.35, -height * 0.13, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-length * 0.48, 0);
    ctx.rotate(Math.sin(sim.t * 3.1) * model.tail * 0.5);
    ctx.fillStyle = "#244c56";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-length * 0.26, -height * 0.7);
    ctx.quadraticCurveTo(-length * 0.17, 0, -length * 0.26, height * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#ff7474";
    ctx.beginPath();
    ctx.arc(0, 0, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.arc(cobX, cobY, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(94, 231, 255, 0.5)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cobX, cobY);
    ctx.stroke();

    ctx.restore();
  }

  function drawFin(x, y, side, phase, effort, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * (0.35 + phase * 0.6 * effort));
    ctx.fillStyle = effort > 0.4 ? "#407d83" : "#2a5961";
    ctx.strokeStyle = "rgba(233, 251, 255, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(28 * scale, side * 10 * scale, 34 * scale, side * 42 * scale, 4 * scale, side * 48 * scale);
    ctx.bezierCurveTo(-13 * scale, side * 28 * scale, -9 * scale, side * 8 * scale, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTorqueVector(x, y, model) {
    const torque = (model.offsetX * Math.cos(sim.pitch) - model.offsetY * Math.sin(sim.pitch)) * 12;
    ctx.save();
    ctx.strokeStyle = "#f4c66f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 38 + Math.abs(torque), torque > 0 ? 0.2 : -0.2, torque > 0 ? 1.45 : -1.45, torque < 0);
    ctx.stroke();
    ctx.fillStyle = "#f4c66f";
    ctx.beginPath();
    ctx.arc(x + Math.cos(torque > 0 ? 1.45 : -1.45) * (38 + Math.abs(torque)), y + Math.sin(torque > 0 ? 1.45 : -1.45) * (38 + Math.abs(torque)), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPhasePlot(w, h, model) {
    const boxW = Math.min(360, w - 36);
    const boxH = 116;
    const x0 = 18;
    const y0 = 18;
    const phase = (model.phase * Math.PI) / 180;
    const traces = [
      { color: "#5ee7ff", offset: 0, label: "LP + RPel" },
      { color: "#b5a7ff", offset: phase, label: "RP + LPel" },
    ];

    ctx.save();
    ctx.fillStyle = "rgba(6, 17, 20, 0.72)";
    ctx.strokeStyle = "rgba(154, 219, 229, 0.22)";
    roundedRect(x0, y0, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "#9ab9bf";
    ctx.fillText("Diagonal fin phase oscillator", x0 + 12, y0 + 20);

    for (const trace of traces) {
      ctx.strokeStyle = trace.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < boxW - 28; i += 1) {
        const t = sim.t * 1.4 + i / 28;
        const x = x0 + 14 + i;
        const y = y0 + 66 + Math.sin(t + trace.offset) * 26;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDepthGauge(w, h, model) {
    const x = w - 74;
    const y = 34;
    const gaugeH = Math.min(260, h - 120);
    const mark = y + (model.depth / 700) * gaugeH;
    ctx.save();
    ctx.strokeStyle = "rgba(154, 219, 229, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + gaugeH);
    ctx.stroke();
    ctx.fillStyle = "#5ee7ff";
    ctx.beginPath();
    ctx.arc(x, mark, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "#9ab9bf";
    ctx.textAlign = "right";
    ctx.fillText("0 m", x - 10, y + 4);
    ctx.fillText("700 m", x - 10, y + gaugeH + 4);
    ctx.fillStyle = "#e9fbff";
    ctx.fillText(`${Math.round(model.depth)} m`, x - 10, mark + 4);
    ctx.restore();
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function loop(now) {
    const t = now / 1000;
    const dt = clamp(t - (sim.last || t), 0, 0.033);
    sim.last = t;
    sim.t += dt;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  Object.values(controls).forEach((input) => input.addEventListener("input", () => updateLabels()));
  output.resetButton.addEventListener("click", reset);
  window.addEventListener("resize", resize);

  resize();
  reset();
  requestAnimationFrame(loop);
})();
