
// Four card shapes
const SHAPES = {
  HEXAGON: "\u2B21",
  PENTAGON: "\u2B20",
  SQUARE: "\u25A0",
  CIRCLE: "\u25CF"
};

let cardCounter = 0;

// 12 players x 4 cards = 48 cards, 12 of each shape
function createDeck() {
  const deck = [];
  Object.values(SHAPES).forEach(shape => {
    for (let i = 0; i < 12; i++) {
      deck.push({ id: "c" + (cardCounter++), shape: shape });
    }
  });
  return deck;
}

function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
