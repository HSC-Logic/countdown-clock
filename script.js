"use strict";

const clock = document.querySelector("#clock");
const clockText = document.querySelector("#clock-text");
const status = document.querySelector("#status");
const error = document.querySelector("#error");
const form = document.querySelector("#timer-form");
const duration = document.querySelector("#duration");
const fields = [...duration.querySelectorAll("input")];
const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");
const resetButton = document.querySelector("#reset");
const fullscreenButton = document.querySelector("#fullscreen");
const fullscreenRoot = document.documentElement;

let state = "idle";
let lastDuration = 5 * 60 * 1000;
let remaining = lastDuration;
let deadline = 0;
let tickId;

const pad = (value) => String(value).padStart(2, "0");

function renderTime() {
  clock.classList.toggle("final-minute", state !== "idle" && remaining <= 60 * 1000);
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts = [minutes, seconds].map(pad);
  const time = parts.join(":");
  if (clockText.textContent !== time) clockText.textContent = time;
  const turn = Math.min(1, remaining / lastDuration);
  clock.style.setProperty("--remaining-turn", turn + "turn");
  clock.classList.toggle("ring-empty", turn === 0);
  return parts;
}

function setState(nextState) {
  state = nextState;
  const active = state === "running" || state === "paused";
  duration.disabled = active;
  startButton.disabled = active;
  pauseButton.disabled = !active;
  pauseButton.textContent = state === "paused" ? "Resume" : "Pause";
}

function clearError() {
  error.textContent = "";
  fields.forEach((field) => field.removeAttribute("aria-invalid"));
}

function readDuration() {
  const limits = [99, 59];
  const names = ["Minutes", "Seconds"];
  const values = fields.map((field) => field.value.trim());
  const invalidIndex = values.findIndex((value, index) =>
    !/^[0-9]+$/.test(value) || Number(value) > limits[index]
  );

  if (invalidIndex !== -1) {
    fields[invalidIndex].setAttribute("aria-invalid", "true");
    error.textContent = names[invalidIndex] + " must be a whole number from 0 to " + limits[invalidIndex] + ".";
    fields[invalidIndex].focus();
    return null;
  }

  const [minutes, seconds] = values.map(Number);
  const milliseconds = (minutes * 60 + seconds) * 1000;
  if (milliseconds === 0) {
    fields[1].setAttribute("aria-invalid", "true");
    error.textContent = "Set a duration of at least one second.";
    fields[1].focus();
    return null;
  }
  return milliseconds;
}

function cancelTick() {
  window.clearTimeout(tickId);
}

function tick() {
  cancelTick();
  if (state !== "running") return;

  remaining = Math.max(0, deadline - Date.now());
  renderTime();
  if (remaining === 0) {
    setState("finished");
    status.textContent = "Time’s up!";
    return;
  }

  tickId = window.setTimeout(tick, remaining % 1000 || 1000);
}

function run() {
  deadline = Date.now() + remaining;
  setState("running");
  tick();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (state === "running" || state === "paused") return;

  clearError();
  const milliseconds = readDuration();
  if (milliseconds === null) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    return;
  }

  lastDuration = milliseconds;
  remaining = milliseconds;
  status.textContent = "";
  renderTime().forEach((part, index) => { fields[index].value = part; });
  run();
  pauseButton.focus();
});

pauseButton.addEventListener("click", () => {
  if (state === "paused") {
    run();
  } else if (state === "running") {
    tick();
    if (state !== "running") return;
    cancelTick();
    setState("paused");
  }
});

resetButton.addEventListener("click", () => {
  cancelTick();
  remaining = lastDuration;
  status.textContent = "";
  clearError();
  setState("idle");
  renderTime().forEach((part, index) => { fields[index].value = part; });
});

duration.addEventListener("input", clearError);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});

fullscreenButton.hidden = !document.fullscreenEnabled || !fullscreenRoot.requestFullscreen;
fullscreenButton.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await fullscreenRoot.requestFullscreen();
    }
  } catch {
    // The timer already fills the viewport when native fullscreen is denied.
  }
});

document.addEventListener("fullscreenchange", () => {
  fullscreenButton.textContent = document.fullscreenElement ? "Exit full screen" : "Full screen";
  if (!document.fullscreenElement) {
    duration.querySelector('[aria-invalid="true"]')?.focus();
  }
});

renderTime();
