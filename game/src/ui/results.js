// SHIBUYA DRIFT — the results screen: the big placing, the total time and
// the table of the whole field, shown after the confetti settles.
import { formatTime } from '../track/checkpoints.js';

const PLACE_WORDS = { 1: '1ST', 2: '2ND', 3: '3RD', 4: '4TH' };

/** Render the results table into #results and show it. */
export function renderResults(results, playerName) {
  const root = document.getElementById('results');
  const player = results.find((r) => r.name === playerName) || results[0];
  const rows = results
    .map(
      (r) => `
      <tr class="${r.name === playerName ? 'me' : ''}">
        <td>${PLACE_WORDS[r.pos] || r.pos}</td>
        <td><span class="dot" style="background:#${r.spec.trail.toString(16).padStart(6, '0')}"></span>${r.name}</td>
        <td>${r.total !== null ? formatTime(r.total) : `+${r.gap ? r.gap.toFixed(1) : '0.0'}s`}</td>
        <td>${formatTime(r.bestLap)}</td>
      </tr>`,
    )
    .join('');
  root.innerHTML = `
    <div class="results-inner">
      <div class="results-place">${PLACE_WORDS[player.pos] || player.pos}</div>
      <div class="results-time">${player.total !== null ? formatTime(player.total) : 'FINISHED'}</div>
      <div class="results-sub">Hikari-chō Loop &middot; 3 laps</div>
      <table class="results-table">
        <thead><tr><th>POS</th><th>CAR</th><th>TIME</th><th>BEST LAP</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <button id="again-btn">RACE AGAIN</button>
    </div>`;
  root.classList.add('show');
  return document.getElementById('again-btn');
}

/** Hide the results screen. */
export function hideResults() {
  document.getElementById('results').classList.remove('show');
}
