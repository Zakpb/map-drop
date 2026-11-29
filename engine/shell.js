export const gameMarkup = `
<section id="main-menu" class="main-menu" aria-labelledby="main-menu-title">
  <h1 id="main-menu-title"><span>Map</span> <em>Drop</em><span class="cover-pin" aria-hidden="true"></span></h1>
  <div class="main-menu-options">
    <button id="open-road-trip" class="main-menu-option" type="button">
      <span class="cover-action-copy">
        <strong id="road-trip-button-title">Road Trip</strong>
        <span>Play every region and color in the atlas.</span>
      </span>
    </button>
    <button id="open-level-select" class="main-menu-option" type="button">
      <span class="cover-action-copy">
        <strong>Free Play</strong>
        <span>Pick a region and beat your best time.</span>
      </span>
    </button>
    <button id="open-settings" class="main-menu-option" type="button">
      <span class="cover-action-copy">
        <strong>Settings</strong>
        <span>Adjust drop speed and mode preferences.</span>
      </span>
    </button>
  </div>
</section>
<section id="settings-menu" class="settings-menu" aria-labelledby="settings-title" hidden>
  <button id="settings-back" class="menu-back" type="button">&larr; Main menu</button>
  <h1 id="settings-title">Settings</h1>
  <div class="settings-panel">
    <div class="setting-row">
      <label for="drop-speed">Drop speed</label>
      <p id="drop-speed-help">Changes how fast pieces fall. Default is 3.</p>
      <div class="speed-control">
        <input id="drop-speed" type="range" min="1" max="5" step="1" value="3" aria-describedby="drop-speed-help">
        <output id="drop-speed-value" for="drop-speed">3</output>
      </div>
    </div>
    <label class="setting-row setting-toggle">
      <span><strong>Expert Mode</strong><small>Type each place name and capital after placing its shape.</small></span>
      <input id="expert-mode" type="checkbox">
    </label>
    <label class="setting-row setting-toggle">
      <span><strong>Retro Mode</strong><small>Switch to a 1994-style screen with pixel lettering.</small></span>
      <input id="retro-mode" type="checkbox">
    </label>
  </div>
</section>
<section id="level-menu" aria-labelledby="menu-title" hidden>
  <button id="back-to-main-menu" class="menu-back" type="button">&larr; Main menu</button>
  <h1 id="menu-title">Select a level</h1>
  <p id="road-trip-progress" class="road-trip-progress" hidden></p>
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
    <div class="map-sources" id="map-sources"></div>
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
    <div class="board-stage">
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
    <form id="expert-answer" class="expert-answer" hidden>
      <label id="expert-question" for="expert-response"></label>
      <div class="expert-answer-controls">
        <input id="expert-response" type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" required>
        <button type="submit">Check answer</button>
      </div>
      <p id="expert-answer-feedback" role="status"></p>
    </form>
    </div>
    <div id="feedback" role="status">Press Start round or Space to begin.</div>
    <div class="touch" aria-label="On-screen controls">
      <button type="button" data-steer="ArrowLeft" aria-label="Steer left">&larr;</button>
      <button type="button" id="place">Place</button>
      <button type="button" data-steer="ArrowRight" aria-label="Steer right">&rarr;</button>
      <button type="button" data-steer="ArrowDown" aria-label="Fall faster">&darr;</button>
    </div>
  </section>
</div>
<footer class="map-drop-footer">Developed by ZPB 2026</footer>
`
