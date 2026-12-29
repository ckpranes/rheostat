function getElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing HUD element: ${id}`);
  }
  return element;
}

export function updateHud(state) {
  getElement("hud-score").textContent = String(state.score);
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
  getElement("hud-level-name").textContent = `Level ${state.levelId} progress`;
  getElement("hud-progress-count").textContent = `${completed}/${state.level.tasks.length}`;
  const checkpointList = getElement("hud-checkpoints");
  if (checkpointList.children.length !== state.level.tasks.length) {
    while (checkpointList.firstChild) {
      checkpointList.removeChild(checkpointList.firstChild);
    }
    for (const task of state.level.tasks) {
      const item = document.createElement("li");
      item.textContent = task.label;
      checkpointList.appendChild(item);
    }
  }
  Array.from(checkpointList.children).forEach((item, index) => {
    item.textContent = state.level.tasks[index].label;
    item.classList.toggle("complete", state.puzzleProgress[index]);
  });
  const nextStep = state.puzzleProgress.indexOf(false);
  const tip = nextStep === -1
    ? "Level complete! Select another level or replay this one."
    : state.levelId === 1
      ? [
          "Move with A/D, then jump onto the conveyor.",
          "Drag the dial or press Q/E; watch the gears and belt respond.",
          "Jump from the conveyor onto the center brass ledge.",
        ][nextStep]
      : state.levelId === 2
        ? [
            "Ride the lower lane, then jump the gap to the upper belt.",
            "The linked gears reverse the upper belt direction.",
            "Jump from the upper lane to the exit ledge.",
          ][nextStep]
        : [
            "Use the narrow ledge to transfer from the lower belt.",
            "The large flywheel holds momentum; use the rheostat to time the transfer.",
            "Carry the motion through the upper belt and gear train.",
            "Reverse the rheostat, then make the final transfer.",
            "Reach the elevated exit ledge.",
          ][nextStep];
  getElement("tutorial-tip").textContent = tip;

  document.querySelectorAll(".level-select button[data-level]").forEach((button) => {
    const levelId = Number(button.dataset.level);
    button.disabled = levelId > state.unlockedLevel;
  });
  document.querySelectorAll(".menu-levels button[data-menu-level]").forEach((button) => {
    const levelId = Number(button.dataset.menuLevel);
    button.disabled = levelId > state.unlockedLevel;
    button.setAttribute("aria-pressed", String(levelId === state.levelId));
  });
  getElement("start-game").textContent = `Start ${state.level.title.replace(/^Level [IVX]+ — /, "")}`;
  const nextLevelButton = getElement("level-next");
  nextLevelButton.hidden = !state.levelComplete || state.levelId >= state.maxLevel;
  if (!nextLevelButton.hidden) {
    nextLevelButton.textContent = `Continue to Level ${state.levelId + 1}`;
  }
  const restartButton = getElement("game-restart");
  restartButton.hidden = !state.gameOver && !state.levelComplete;
  restartButton.textContent = state.levelComplete ? "Replay level" : "Restart level";
  getElement("paused-level").textContent = String(state.levelId);
}
