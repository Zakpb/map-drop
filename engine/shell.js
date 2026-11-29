export const gameMarkup = `
<header class="masthead">
  <div class="brand"><span class="brand-icon" aria-hidden="true"></span> Map Drop</div>
  <div class="map-sources" id="map-sources"></div>
</header>
<section id="level-menu" aria-labelledby="menu-title">
  <h1 id="menu-title">Select a level</h1>
  <div id="level-list"></div>
  <div id="practice-levels" class="practice-levels" hidden></div>
</section>
<div class="layout" id="level" hidden>
  <section class="intro" aria-labelledby="round-title">
    <button id="back" type="button">← Levels</button>
    <h1 id="round-title"></h1>
    <p class="instructions"></p>
    <div class="progress">
      <div><span id="progress-label">Shapes matched</span><strong id="count"></strong></div>
      <div class="segments" aria-hidden="true"></div>
    </div>
    <div class="controls">
      <div><span><kbd>&larr;</kbd> <kbd>&rarr;</kbd></span> Steer</div>
      <div><kbd>&darr;</kbd> Fall faster</div>
      <div><kbd>Space</kbd> Place</div>
    </div>
    <button id="start" type="button">Start round</button>
  </section>
  <section class="game" aria-label="Map Drop game">
    <div class="game-header">
      <div id="round-score" class="round-score">
        <span class="round-clock">Score time <strong id="adjusted-time">0:00</strong></span>
        <span>Elapsed <strong id="elapsed-time">0:00</strong></span>
        <span>Misses <strong id="miss-count">0</strong></span>
      </div>
      <span id="activity">Ready</span>
    </div>
    <svg id="board" viewBox="0 0 920 720" role="img" aria-label="Map with circled stars marking capitals and falling game pieces">
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="var(--grid-line)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect id="board-grid" width="920" height="720" fill="url(#grid)"/>
      <path class="launch-line" d="M0 110H920"/>
      <g id="inset"></g>
      <g id="map"></g>
      <g id="landmarks"></g>
      <g id="capitals"></g>
      <g id="label-leaders" aria-hidden="true"></g>
      <g id="labels"></g>
      <path id="piece" fill-rule="evenodd"/>
      <g id="name-piece" style="display: none">
        <path/>
        <text y="-28"></text>
      </g>
      <text id="miss-popup" aria-hidden="true"></text>
    </svg>
    <div id="feedback" role="status">Press Start round or Space to begin.</div>
    <div class="touch" aria-label="On-screen controls">
      <button type="button" data-steer="ArrowLeft" aria-label="Steer left">&larr;</button>
      <button type="button" id="place">Place</button>
      <button type="button" data-steer="ArrowRight" aria-label="Steer right">&rarr;</button>
      <button type="button" data-steer="ArrowDown" aria-label="Fall faster">&darr;</button>
    </div>
  </section>
</div>
`
