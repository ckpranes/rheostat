const CHECKPOINT_IDS = ["belt", "rheostat", "ledge"];

function getElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing HUD element: ${id}`);
  }
  return element;
}

export function updateHud(state) {
  getElement("hud-elapsed").textContent = `${state.elapsed.toFixed(1)} s`;
  getElement("hud-ink").textContent = `${state.inkRemaining.toFixed(1)} s`;
  const inkMeter = getElement("hud-ink-meter");
  inkMeter.style.width = `${(state.inkRemaining / state.inkDuration) * 100}%`;
  inkMeter.setAttribute("aria-valuenow", state.inkRemaining.toFixed(1));

  getElement("hud-resistance").textContent = `${state.rheostat.resistance} Ω`;
  const resistanceMeter = getElement("hud-resistance-meter");
  resistanceMeter.style.width = `${state.rheostat.resistance}%`;
  resistanceMeter.setAttribute("aria-valuenow", String(state.rheostat.resistance));

  const speed = state.machineSpeedScale;
  getElement("hud-speed").textContent = `${speed > 0 ? "+" : ""}${speed.toFixed(2)}×`;
  const speedMeter = getElement("hud-speed-meter");
  const speedWidth = `${(Math.abs(speed) / 4) * 100}%`;
  speedMeter.style.width = speedWidth;
  speedMeter.style.left = speed < 0 ? `calc(50% - ${speedWidth})` : "50%";
  speedMeter.classList.toggle("reverse", speed < 0);
  getElement("hud-safety").textContent = state.safetyActive
    ? "Safety interlock active — stopped"
    : "Safety interlock clear";

  const completed = state.puzzleProgress.filter(Boolean).length;
  getElement("hud-progress-count").textContent = `${completed}/${CHECKPOINT_IDS.length}`;
  CHECKPOINT_IDS.forEach((checkpoint, index) => {
    getElement(`hud-checkpoint-${checkpoint}`).classList.toggle(
      "complete",
      state.puzzleProgress[index]
    );
  });
  const nextStep = state.puzzleProgress.indexOf(false);
  const tip = nextStep === -1
    ? "Tutorial complete! Try reversing or stopping the belt."
    : [
        "Move with A/D, then jump onto the conveyor.",
        "Drag the dial or press Q/E; watch the gears and belt respond.",
        "Jump from the conveyor onto the center brass ledge.",
      ][nextStep];
  getElement("tutorial-tip").textContent = tip;
}
