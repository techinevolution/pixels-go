import './styles.css';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('Arrow Tiles root element was not found.');
}

app.innerHTML = `
  <section class="game-shell">
    <header class="hud" aria-label="Game status">
      <div class="hud__brand">ARROW TILES</div>
      <div class="hud__hearts" aria-label="Hearts">♥ ♥ ♥</div>
      <div class="hud__meter" aria-label="Streak meter"><span></span></div>
      <button class="hud__hint" type="button" aria-label="Use hint">!</button>
    </header>
    <section class="board-stage" aria-label="Puzzle board">
      <div class="board-ready">READY</div>
    </section>
  </section>
`;
