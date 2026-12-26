// Symbols drawn from Araf's sketch (first 4), extra ones for 5-12 players
const SYMBOLS = [
  '<path d="M85 5 L58 95 L48 55 L8 62 Z"/>',
  '<path d="M15 12 L32 24 L50 8 L68 24 L85 12 L82 58 L50 95 L18 58 Z"/>',
  '<path d="M72 4 C98 40 76 70 40 82 L22 97 L12 84 C45 68 70 45 62 16 Z"/>',
  '<path d="M20 22 L34 32 L66 32 L80 22 C98 50 92 92 50 92 C8 92 2 50 20 22 Z"/>',
  '<circle cx="50" cy="50" r="42"/>',
  '<path d="M50 4 L62 38 L98 38 L69 60 L80 95 L50 74 L20 95 L31 60 L2 38 L38 38 Z"/>',
  '<path d="M50 90 C-20 45 20 -5 50 28 C80 -5 120 45 50 90 Z"/>',
  '<path d="M60 4 L18 56 H45 L35 96 L82 40 H54 Z"/>',
  '<rect x="14" y="14" width="72" height="72"/>',
  '<path d="M50 4 L96 50 L50 96 L4 50 Z"/>',
  '<path d="M50 8 L96 90 H4 Z"/>',
  '<path d="M36 6 H64 V36 H94 V64 H64 V94 H36 V64 H6 V36 H36 Z"/>'
];

let cardCounter = 0;

function symbolSvg(n) {
  return '<svg viewBox="0 0 100 100">' + SYMBOLS[n] + '</svg>';
}

function cardFace(card) {
  const s = symbolSvg(card.shape);
  return '<span class="c1">' + s + '</span><span class="mid">' + s +
    '</span><span class="c2">' + s + '</span>';
}

// one symbol per player, 4 cards of each
function createDeck(playerCount) {
  const deck = [];
  for (let s = 0; s < playerCount; s++) {
    for (let i = 0; i < 4; i++) deck.push({ id: "c" + (cardCounter++), shape: s });
  }
  return deck;
}

function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
  }
  return deck;
}
