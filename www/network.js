
// Native server plugin (only exists on the host phone's Android app)
const LocalServer = Capacitor.Plugins.LocalServer;

let socket = null;
let isHost = false;

// Host: listen to messages from the native server
async function setupHostNetwork() {
  isHost = true;

  await LocalServer.addListener("clientMessage", event => {
    handleNetworkMessage(event);
  });

  await LocalServer.addListener("clientConnected", event => {
    handleNetworkMessage({ type: "CONNECTED", clientId: event.clientId });
  });

  await LocalServer.addListener("clientDisconnected", event => {
    handleNetworkMessage({ type: "DISCONNECTED", clientId: event.clientId });
  });
}

async function startLocalServer() {
  await setupHostNetwork();
  return await LocalServer.start({ port: 8765 });
}

// Client: connect to the host
function connectToHost(ip, name) {
  const btn = document.getElementById("connectBtn");
  btn.textContent = "CONNECTING...";

  try {
    socket = new WebSocket("ws://" + ip + ":8765");

    socket.onopen = () => {
      btn.textContent = "CONNECT";
      socket.send(JSON.stringify({ type: "JOIN", name: name }));
    };

    socket.onmessage = event => {
      handleNetworkMessage(JSON.parse(event.data));
    };

    socket.onerror = () => {
      btn.textContent = "CONNECT";
      alert("Connection failed. Check the host IP.");
    };

    socket.onclose = () => {
      btn.textContent = "CONNECT";
    };
  } catch (error) {
    btn.textContent = "CONNECT";
    alert("Unable to connect.");
  }
}

// Client -> host
function sendToHost(message) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

// Host -> everyone
async function broadcast(message) {
  if (!isHost) return;
  await LocalServer.broadcast({ message: JSON.stringify(message) });
}

// Host -> one player
async function sendToPlayer(clientId, message) {
  if (!isHost) return;
  await LocalServer.sendTo({ clientId, message: JSON.stringify(message) });
}
