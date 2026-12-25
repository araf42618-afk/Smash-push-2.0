
// Show one screen, hide the others
function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });
  document.getElementById(screenId).classList.remove("hidden");
}

document.getElementById("hostBtn").onclick = () => {
  showScreen("lobbyScreen");
  hostGame();
};

document.getElementById("joinBtn").onclick = () => {
  showScreen("joinScreen");
};

// Back buttons
document.querySelectorAll("[data-screen]").forEach(button => {
  button.onclick = () => showScreen(button.dataset.screen);
});

// Join button
document.getElementById("connectBtn").onclick = () => {
  const ip = document.getElementById("hostIP").value.trim();
  const name = document.getElementById("playerName").value.trim();

  if (!ip || !name) {
    alert("Enter host IP and your name");
    return;
  }
  connectToHost(ip, name);
};

document.getElementById("startBtn").onclick = () => startGame();
document.getElementById("matchBtn").onclick = () => claimMatch();
document.getElementById("redBall").onclick = () => sendReaction();
document.getElementById("continueBtn").onclick = () => requestNextRound();
