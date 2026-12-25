
// ============ STATE ============
let players = [];
let deck = [];
let round = 0;
let gameStarted = false;
let alertActive = false;
let matchPlayer = null;
let reactionTimes = {};
let deadline = 0;
let finishTimer = null;

let myPlayerId = null;
let hostMode = false;
let hostIP = "";
let roomCode = "";

// client side
let myHand = [];
let neighborInfo = { id: null, name: "", count: 0 };
let alertStart = 0;
let alertCountdown = null;
let reacted = false;

// ============ HELPERS ============
function generateRoomCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

function setEdge(color) {
  document.getElementById("edgeGlow").className = color || "";
}

function setMessage(text) {
  document.getElementById("gameMessage").textContent = text || "";
}

// ============ HOST START ============
async function hostGame() {
  try {
    hostMode = true;
    roomCode = generateRoomCode();

    const result = await startLocalServer();
    hostIP = result.ip;

    players = [{ id: "host", name: "Host", hand: [], connected: true }];
    myPlayerId = "host";

    document.getElementById("roomCode").textContent = roomCode;
    document.getElementById("hostAddress").textContent = hostIP;

    updateLobby();
  } catch (error) {
    alert("Server could not start: " + error.message);
  }
}

function updateLobby() {
  const list = document.getElementById("playerList");
  list.innerHTML = "";

  players.forEach(player => {
    const item = document.createElement("div");
    item.className = "player-item";
    item.textContent = player.name;
    list.appendChild(item);
  });

  document.getElementById("startBtn").classList.toggle("hidden", !hostMode);
}

// ============ MESSAGE ROUTER ============
async function handleNetworkMessage(message) {
  // ---------- messages the HOST receives ----------
  if (hostMode) {
    switch (message.type) {
      case "CONNECTED":
        return;

      case "JOIN":
        await onJoin(message);
        return;

      case "PICK_CARD":
        await handlePick(message);
        return;

      case "MATCH":
        await acceptMatch(message.clientId);
        return;

      case "REACTION":
        acceptReaction({
          playerId: message.clientId,
          milliseconds: message.milliseconds
        });
        return;

      case "DISCONNECTED":
        await removePlayer(message.clientId);
        return;
    }
    return;
  }

  // ---------- messages a CLIENT receives ----------
  switch (message.type) {
    case "WELCOME":
      myPlayerId = message.id;
      roomCode = message.roomCode;
      document.getElementById("roomCode").textContent = roomCode;
      document.getElementById("hostAddress").textContent =
        document.getElementById("hostIP").value.trim();
      break;

    case "LOBBY_UPDATE":
      players = message.players;
      updateLobby();
      showScreen("lobbyScreen");
      break;

    case "START_GAME":
      round = message.round;
      document.getElementById("roundTitle").textContent = "ROUND " + round;
      setEdge("");
      setMessage("");
      showScreen("gameScreen");
      break;

    case "DEAL":
    case "CARD_UPDATE":
      updateMyHand(message.cards);
      updateNeighbor(message.neighbor);
      showScreen("gameScreen");
      break;

    case "ALERT":
      showAlert(message);
      break;

    case "RESULT":
      showResult(message);
      break;

    case "GAME_OVER":
      showWinner(message);
      break;
  }
}

async function onJoin(message) {
  if (players.length >= 12 || gameStarted) return;

  const player = {
    id: message.clientId,
    name: String(message.name || "Player").slice(0, 16),
    hand: [],
    connected: true
  };

  if (!players.some(p => p.id === player.id)) {
    players.push(player);
  }

  await sendToPlayer(player.id, {
    type: "WELCOME",
    id: player.id,
    roomCode
  });

  await broadcastLobby();
  updateLobby();
}

async function broadcastLobby() {
  await broadcast({
    type: "LOBBY_UPDATE",
    players: players.map(p => ({ id: p.id, name: p.name }))
  });
}

// ============ START ROUND ============
async function startGame() {
  if (!hostMode || players.length < 2) {
    alert("At least 2 players are needed.");
    return;
  }

  gameStarted = true;
  alertActive = false;
  matchPlayer = null;
  round++;

  deck = shuffleDeck(createDeck());
  players.forEach(player => {
    player.hand = deck.splice(0, 4);
  });

  document.getElementById("roundTitle").textContent = "ROUND " + round;
  setEdge("");
  setMessage("");

  await broadcast({ type: "START_GAME", round });
  await sendHands();

  // Host is out: keep running the server, but show no cards.
  if (!players.some(p => p.id === "host")) {
    updateMyHand([]);
    updateNeighbor(null);
    setMessage("You are out. Watching...");
  }
  showScreen("gameScreen");
}

// Each player takes cards from the NEXT player in the circle.
function neighborOf(player) {
  const i = players.findIndex(p => p.id === player.id);
  return players[(i + 1) % players.length];
}

async function sendHands() {
  for (const player of players) {
    const neighbor = neighborOf(player);

    const message = {
      type: "DEAL",
      cards: player.hand,
      neighbor: {
        id: neighbor.id,
        name: neighbor.name,
        count: neighbor.hand.length
      }
    };

    if (player.id === "host") {
      updateMyHand(message.cards);
      updateNeighbor(message.neighbor);
    } else {
      await sendToPlayer(player.id, message);
    }
  }
}

// ============ DRAW HAND ============
function updateMyHand(cards) {
  myHand = cards;

  const area = document.getElementById("myCards");
  area.innerHTML = "";

  cards.forEach(card => {
    const element = document.createElement("div");
    element.className = "card";
    element.textContent = card.shape;
    area.appendChild(element);
  });
}

// Neighbor's cards are shown face-down. Tap one to take it.
function updateNeighbor(neighbor) {
  neighborInfo = neighbor || { id: null, name: "", count: 0 };

  const area = document.getElementById("neighborCards");
  area.innerHTML = "";

  for (let i = 0; i < neighborInfo.count; i++) {
    const back = document.createElement("div");
    back.className = "card back";
    back.textContent = "?";
    back.onclick = () => pickNeighborCard(i);
    area.appendChild(back);
  }
}

function pickNeighborCard(index) {
  if (alertActive || !neighborInfo.id) return;

  const message = {
    type: "PICK_CARD",
    ownerId: neighborInfo.id,
    index
  };

  if (hostMode) {
    handlePick({
      type: message.type,
      ownerId: message.ownerId,
      index: message.index,
      clientId: "host"
    });
  } else {
    sendToHost(message);
  }
}

// ============ PICK CARD (host) ============
// Picker taps a face-down card of the neighbor. That card comes to the
// picker, and one random card of the picker goes to the neighbor.
// Everyone always keeps exactly 4 cards, and the chain keeps going.
async function handlePick(message) {
  if (!gameStarted || alertActive) return;

  const picker = players.find(p => p.id === message.clientId);
  const owner = players.find(p => p.id === message.ownerId);

  if (!picker || !owner) return;
  if (picker.id === owner.id) return;
  if (neighborOf(picker).id !== owner.id) return;
  if (!Number.isInteger(message.index)) return;
  if (message.index < 0 || message.index >= owner.hand.length) return;

  const taken = owner.hand[message.index];
  const giveIndex = Math.floor(Math.random() * picker.hand.length);
  const given = picker.hand[giveIndex];

  owner.hand[message.index] = given;
  picker.hand[giveIndex] = taken;

  await sendHands();
}

// ============ MATCH ============
async function claimMatch() {
  if (hostMode) {
    await acceptMatch("host");
  } else {
    sendToHost({ type: "MATCH" });
  }
}

async function acceptMatch(playerId) {
  if (!gameStarted || alertActive) return;

  const player = players.find(p => p.id === playerId);
  if (!player || player.hand.length !== 4) return;

  const shape = player.hand[0].shape;
  if (!player.hand.every(card => card.shape === shape)) return;

  alertActive = true;
  gameStarted = false;
  matchPlayer = playerId;
  reactionTimes = {};
  deadline = Date.now() + 10000;

  await broadcast({ type: "ALERT", playerId, deadline });
  showAlert({ playerId, deadline });

  clearTimeout(finishTimer);
  finishTimer = setTimeout(finishReaction, 10500);
}

// ============ ALERT / REACTION ============
function showAlert(message) {
  showScreen("alertScreen");
  setEdge("red");

  alertStart = Date.now();
  reacted = false;

  const ball = document.getElementById("redBall");
  const isMatcher = message.playerId === myPlayerId;
  ball.classList.toggle("hidden", isMatcher);

  const timer = document.getElementById("alertTimer");
  clearInterval(alertCountdown);

  const tick = () => {
    const left = Math.max(0, Math.ceil((alertStart + 10000 - Date.now()) / 1000));
    timer.textContent = isMatcher ? "You matched! Wait... " + left : left;
    if (left <= 0) clearInterval(alertCountdown);
  };
  tick();
  alertCountdown = setInterval(tick, 200);
}

function sendReaction() {
  if (reacted) return;
  reacted = true;

  const elapsed = Math.max(0, Date.now() - alertStart);

  if (hostMode) {
    acceptReaction({ playerId: myPlayerId, milliseconds: elapsed });
  } else {
    sendToHost({ type: "REACTION", milliseconds: elapsed });
  }

  document.getElementById("redBall").classList.add("hidden");
  setEdge("green");
}

function acceptReaction(message) {
  if (!alertActive || !deadline) return;
  if (message.playerId === matchPlayer) return;
  if (!Number.isFinite(message.milliseconds)) return;
  if (message.milliseconds < 0 || message.milliseconds > 10000) return;
  if (reactionTimes[message.playerId] !== undefined) return;

  reactionTimes[message.playerId] = message.milliseconds;
}

async function finishReaction() {
  if (!alertActive) return;
  alertActive = false;
  clearInterval(alertCountdown);

  const candidates = players.filter(p => p.id !== matchPlayer && p.connected);

  // Slowest loses. A missing reaction counts as 10 seconds.
  let slowest = null;
  let slowestTime = -1;

  candidates.forEach(player => {
    const time = reactionTimes[player.id] !== undefined
      ? reactionTimes[player.id] : 10000;
    if (time > slowestTime) {
      slowestTime = time;
      slowest = player;
    }
  });

  const outName = slowest ? slowest.name : "Nobody";

  if (slowest) {
    players = players.filter(p => p.id !== slowest.id);
    if (slowest.id !== "host") {
      await sendToPlayer(slowest.id, { type: "RESULT", out: outName, youAreOut: true });
    }
  }

  if (players.length <= 1) {
    const winner = players[0] ? players[0].name : "No winner";
    await broadcast({ type: "GAME_OVER", winner });
    showWinner({ winner });
    return;
  }

  await broadcast({ type: "RESULT", out: outName, outId: slowest && slowest.id });
  showResult({ out: outName, youAreOut: !!slowest && slowest.id === "host" });
}

async function removePlayer(id) {
  const wasMatcher = id === matchPlayer;
  players = players.filter(p => p.id !== id);
  updateLobby();

  if (!gameStarted && !alertActive) {
    await broadcastLobby();
  }
  if (wasMatcher && alertActive) {
    await finishReaction();
  }
}

// ============ RESULT SCREENS ============
function showResult(message) {
  clearInterval(alertCountdown);
  showScreen("resultScreen");

  document.getElementById("outPlayer").textContent = message.out + " is OUT!";

  const imOut = message.youAreOut || (!!message.outId && message.outId === myPlayerId);
  document.getElementById("resultMessage").textContent =
    imOut ? "You were the slowest. Better luck next time!" : "";

  setEdge(imOut ? "red" : "green");

  document.getElementById("continueBtn")
    .classList.toggle("hidden", !hostMode);
}

function showWinner(message) {
  clearInterval(alertCountdown);
  showScreen("resultScreen");
  setEdge("green");

  document.getElementById("outPlayer").textContent = "WINNER: " + message.winner;
  document.getElementById("resultMessage").textContent = "";
  document.getElementById("continueBtn").classList.add("hidden");
}

function requestNextRound() {
  if (!hostMode) return;
  startGame();
}
