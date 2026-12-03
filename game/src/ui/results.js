// SHIBUYA DRIFT — the results screen: the big placing, the total time and
// the table of the whole field, shown after the confetti settles.
import { formatTime } from '../track/checkpoints.js';

const PLACE_WORDS = { 1: '1ST', 2: '2ND', 3: '3RD', 4: '4TH' };

/** Render the results table into #results and show it.
 *  `cup` (optional) is the Night Cup standings after this round:
 *  { rows: [{name, spec, points}], round, total } — shown under the table. */
export function renderResults(results, playerName, cup = null) {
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
  const cupHtml = cup
    ? `
      <div class="results-sub">SHIBUYA NIGHT CUP &middot; ROUND ${cup.round}/${cup.total}</div>
      ${cup.round >= cup.total && cup.rows.length ? `<div class="results-sub">CUP CHAMPION — ${cup.rows[0].name}</div>` : ''}
      <table class="results-table cup-table">
        <thead><tr><th>CUP</th><th>CAR</th><th>POINTS</th></tr></thead>
        <tbody>${cup.rows
          .map(
            (r, i) => `
          <tr class="${r.name === playerName ? 'me' : ''}">
            <td>${i + 1}</td>
            <td><span class="dot" style="background:#${r.spec.trail.toString(16).padStart(6, '0')}"></span>${r.name}</td>
            <td>${r.points}</td>
          </tr>`,
          )
          .join('')}</tbody>
      </table>`
    : '';
  root.innerHTML = `
    <div class="results-inner">
      <div class="results-place">${PLACE_WORDS[player.pos] || player.pos}</div>
      <div class="results-time">${player.total !== null ? formatTime(player.total) : 'FINISHED'}</div>
      <div class="results-sub">${results.trackName || 'Shibuya'} &middot; 3 laps</div>
      <table class="results-table">
        <thead><tr><th>POS</th><th>CAR</th><th>TIME</th><th>BEST LAP</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${cupHtml}
      <button id="again-btn">${cup && cup.round < cup.total ? 'NEXT ROUND' : 'RACE AGAIN'}</button>
    </div>`;
  root.classList.add('show');
  return document.getElementById('again-btn');
}

/** Hide the results screen. */
export function hideResults() {
  document.getElementById('results').classList.remove('show');
}
