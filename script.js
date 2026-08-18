/* ==========================================================================
   MindAI — Frontend logic
   Connects to the local FastAPI backend at http://127.0.0.1:8000/predict
   ========================================================================== */

const API_BASE_URL = "https://mental-health-score-lean.onrender.com";
const PREDICT_ENDPOINT = `${API_BASE_URL}/predict`;

/* ---------------------------------------------------------------------- */
/* Init                                                                    */
/* ---------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  if (window.lucide) lucide.createIcons();

  initRangeInputs();
  initParticles();
  checkBackendStatus();
  initForm();
});

/* ---------------------------------------------------------------------- */
/* Range inputs — live value display + fill track                         */
/* ---------------------------------------------------------------------- */
function initRangeInputs() {
  const ranges = [
    { id: "daily-usage", suffix: "hrs/day", decimals: 1 },
    { id: "study-hours", suffix: "hrs", decimals: 1 },
    { id: "activity-hours", suffix: "hrs", decimals: 1 },
    { id: "sleep-hours", suffix: "hrs", decimals: 1 },
  ];

  ranges.forEach(({ id, suffix, decimals }) => {
    const input = document.getElementById(id);
    const output = document.getElementById(`${id}-value`);
    if (!input || !output) return;

    const update = () => {
      const val = parseFloat(input.value);
      output.textContent = `${val.toFixed(decimals)} ${suffix}`;
      const pct = ((val - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty("--fill", `${pct}%`);
    };

    input.addEventListener("input", update);
    update();
  });
}

/* ---------------------------------------------------------------------- */
/* Ambient background particles (canvas)                                  */
/* ---------------------------------------------------------------------- */
function initParticles() {
  const canvas = document.getElementById("particle-canvas");
  if (!canvas) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  const ctx = canvas.getContext("2d");
  let width, height, particles;

  function resize() {
    width = canvas.width = canvas.offsetWidth;
    height = canvas.height = canvas.offsetHeight;
  }

  function createParticles() {
    const count = Math.min(60, Math.floor((width * height) / 22000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.6 + 0.4,
      vx: (Math.random() - 0.5) * 0.15,
      vy: (Math.random() - 0.5) * 0.15,
      alpha: Math.random() * 0.4 + 0.15,
    }));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(124, 108, 246, ${p.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(tick);
  }

  resize();
  createParticles();
  tick();

  window.addEventListener("resize", () => {
    resize();
    createParticles();
  });
}

/* ---------------------------------------------------------------------- */
/* Backend status check                                                   */
/* ---------------------------------------------------------------------- */
async function checkBackendStatus() {
  const dot = document.querySelector(".status-dot");
  const label = document.getElementById("status-text");

  try {
    const res = await fetch(`${API_BASE_URL}/`, { method: "GET" });
    if (res.ok) {
      dot.classList.add("online");
      label.textContent = "AI Model Online";
    } else {
      throw new Error("Non-200 response");
    }
  } catch (err) {
    dot.classList.add("offline");
    label.textContent = "Model Offline";
    console.warn("MindAI: backend health check failed.", err);
  }
}

/* ---------------------------------------------------------------------- */
/* Form handling                                                          */
/* ---------------------------------------------------------------------- */
function initForm() {
  const form = document.getElementById("predict-form");
  const resetBtn = document.getElementById("reset-btn");
  const errorRetryBtn = document.getElementById("error-retry-btn");

  form.addEventListener("submit", handleSubmit);
  resetBtn.addEventListener("click", resetToForm);
  errorRetryBtn.addEventListener("click", resetToForm);
}

function resetToForm() {
  document.getElementById("result-content").hidden = true;
  document.getElementById("result-error").hidden = true;
  document.getElementById("result-placeholder").hidden = false;
  document.getElementById("predict-form").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function handleSubmit(event) {
  event.preventDefault();
  clearFieldErrors();

  const payload = collectFormData();
  const validationErrors = validatePayload(payload);

  if (validationErrors.length > 0) {
    validationErrors.forEach(({ field, message }) => showFieldError(field, message));
    showToast("Please check your inputs. One or more values are invalid.", "warning");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(PREDICT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      await handleHttpError(response);
      return;
    }

    const data = await response.json();
    const score = data.Predicted_Mental_health_score;

    if (typeof score !== "number") {
      throw new Error("Unexpected response shape from /predict");
    }

    renderResult(score);
  } catch (err) {
    console.error("MindAI: prediction request failed.", err);
    showError("Unable to connect to the AI server. Please make sure FastAPI is running on port 8000.");
  } finally {
    setLoading(false);
  }
}

/* Collect + coerce form values to match the FastAPI Pydantic schema exactly */
function collectFormData() {
  const val = (id) => document.getElementById(id).value;

  return {
    age: parseInt(val("age"), 10),
    Gender: val("gender"),
    Country: val("country").trim(),
    Academic_Level: val("academic-level"),
    Most_Used_Platform: val("platform"),
    Purpose_Of_Use: val("purpose"),
    Avg_Daily_Usage_Hours: parseFloat(val("daily-usage")),
    Daily_Unlocks: parseInt(val("unlocks"), 10),
    Study_Hours: parseFloat(val("study-hours")),
    Physical_Activity_Hours: parseFloat(val("activity-hours")),
    Sleep_Hours_Per_Night: parseFloat(val("sleep-hours")),
    Stress_Level: val("stress"),
  };
}

/* Client-side validation mirroring the backend's Pydantic constraints */
function validatePayload(data) {
  const errors = [];

  if (!Number.isFinite(data.age) || data.age < 10 || data.age > 120) {
    errors.push({ field: "age", message: "Age must be between 10 and 120." });
  }
  if (!data.Gender) {
    errors.push({ field: "gender", message: "Please select a gender." });
  }
  if (!data.Country) {
    errors.push({ field: "country", message: "Please enter a country." });
  }
  if (!data.Academic_Level) {
    errors.push({ field: "academic-level", message: "Please select an academic level." });
  }
  if (!data.Most_Used_Platform) {
    errors.push({ field: "platform", message: "Please select a platform." });
  }
  if (!data.Purpose_Of_Use) {
    errors.push({ field: "purpose", message: "Please select a purpose." });
  }
  if (!Number.isFinite(data.Daily_Unlocks) || data.Daily_Unlocks < 0) {
    errors.push({ field: "unlocks", message: "Daily unlocks must be 0 or greater." });
  }
  if (!data.Stress_Level) {
    errors.push({ field: "stress", message: "Please select a stress level." });
  }

  return errors;
}

function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId)?.closest(".field");
  const errorEl = document.getElementById(`err-${fieldId}`);
  if (field) field.classList.add("has-error");
  if (errorEl) errorEl.textContent = message;
}

function clearFieldErrors() {
  document.querySelectorAll(".field.has-error").forEach((el) => el.classList.remove("has-error"));
  document.querySelectorAll(".field-error").forEach((el) => (el.textContent = ""));
}

/* ---------------------------------------------------------------------- */
/* Loading state                                                          */
/* ---------------------------------------------------------------------- */
function setLoading(isLoading) {
  const btn = document.getElementById("predict-btn");
  const label = btn.querySelector(".btn-predict-label");
  const loading = btn.querySelector(".btn-predict-loading");

  btn.disabled = isLoading;
  label.hidden = isLoading;
  loading.hidden = !isLoading;
}

/* ---------------------------------------------------------------------- */
/* HTTP error handling                                                    */
/* ---------------------------------------------------------------------- */
async function handleHttpError(response) {
  let technicalDetail = null;
  try {
    technicalDetail = await response.json();
  } catch (_) {
    /* response had no JSON body */
  }
  console.error(`MindAI: /predict returned HTTP ${response.status}`, technicalDetail);

  if (response.status === 422) {
    showError("Please check your inputs. One or more values are invalid.");
  } else if (response.status >= 500) {
    showError("The AI model ran into a problem processing your request. Please try again.");
  } else {
    showError(`Request failed (HTTP ${response.status}). Please try again.`);
  }
}

/* ---------------------------------------------------------------------- */
/* Result rendering                                                       */
/* ---------------------------------------------------------------------- */
const RING_CIRCUMFERENCE = 2 * Math.PI * 95; // matches r="95" in the SVG

function renderResult(score) {
  const clamped = Math.max(0, Math.min(10, score));

  document.getElementById("result-placeholder").hidden = true;
  document.getElementById("result-error").hidden = true;

  const content = document.getElementById("result-content");
  content.hidden = false;
  content.classList.remove("reveal");
  void content.offsetWidth; // restart animation
  content.classList.add("reveal");

  animateRing(clamped);
  animateCounter(clamped);
  applyTier(clamped);

  if (window.lucide) lucide.createIcons();
  content.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function animateRing(score) {
  const ring = document.getElementById("ring-progress");
  const offset = RING_CIRCUMFERENCE - (score / 10) * RING_CIRCUMFERENCE;
  ring.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  ring.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
  // Force reflow so the transition reliably triggers
  void ring.getBoundingClientRect();
  requestAnimationFrame(() => {
    ring.style.strokeDashoffset = `${offset}`;
  });
}

function animateCounter(score) {
  const el = document.getElementById("score-number");
  const duration = 1200;
  const start = performance.now();

  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = (eased * score).toFixed(2);
    el.textContent = current;
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = score.toFixed(2);
  }
  requestAnimationFrame(step);
}

function applyTier(score) {
  const badge = document.getElementById("tier-badge");
  const description = document.getElementById("tier-description");

  badge.className = "tier-badge";

  let tier;
  if (score >= 8) {
    tier = {
      cls: "tier-excellent",
      label: "Excellent",
      text: "Your predicted score indicates a generally positive mental health profile.",
    };
  } else if (score >= 6) {
    tier = {
      cls: "tier-good",
      label: "Good",
      text: "Your predicted score indicates a relatively positive profile with some areas worth maintaining.",
    };
  } else if (score >= 4) {
    tier = {
      cls: "tier-moderate",
      label: "Moderate",
      text: "Your predicted score suggests there may be some lifestyle factors worth paying attention to.",
    };
  } else {
    tier = {
      cls: "tier-attention",
      label: "Needs Attention",
      text: "Your predicted score suggests several lifestyle factors may deserve attention.",
    };
  }

  badge.classList.add(tier.cls);
  badge.textContent = tier.label;
  description.textContent = tier.text;
}

/* ---------------------------------------------------------------------- */
/* Error state                                                            */
/* ---------------------------------------------------------------------- */
function showError(message) {
  document.getElementById("result-placeholder").hidden = true;
  document.getElementById("result-content").hidden = true;

  const errorBox = document.getElementById("result-error");
  document.getElementById("result-error-message").textContent = message;
  errorBox.hidden = false;

  if (window.lucide) lucide.createIcons();
  showToast(message, "error");
}

/* ---------------------------------------------------------------------- */
/* Toasts                                                                 */
/* ---------------------------------------------------------------------- */
function showToast(message, type = "info") {
  const region = document.getElementById("toast-region");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<i data-lucide="${type === "error" ? "wifi-off" : "alert-triangle"}"></i><span>${escapeHtml(message)}</span>`;
  region.appendChild(toast);

  if (window.lucide) lucide.createIcons();

  setTimeout(() => {
    toast.classList.add("toast-out");
    setTimeout(() => toast.remove(), 300);
  }, 4500);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

