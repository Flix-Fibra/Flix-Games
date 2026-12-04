import { ROSTER, type Character } from './combat';

const fighters = ['nilo', 'brasa'] as const;
const art = import.meta.env.BASE_URL + 'art/';

function portraitTile(char: Character) {
  return `<button type="button" class="choice" data-character="${char}" aria-pressed="${char === 'nilo'}">
    <img class="portrait" src="${art}${char}/portrait.webp" alt="" />
    <strong>${ROSTER[char].name}</strong><span class="selected-icon" aria-hidden="true">✓</span>
  </button>`;
}

function poster(char: Character) {
  return `<figure class="fighter-poster" data-poster="${char}" ${char === 'nilo' ? '' : 'hidden'}>
    <img class="poster-art" src="${art}${char}/mural.webp" alt="" width="896" height="1120" />
    <figcaption><strong>${ROSTER[char].name}</strong><span>${ROSTER[char].element}</span></figcaption>
  </figure>`;
}

export const selectionMarkup = `
<div class="selection-wall">
  <div class="selection-panel">
    <h1 id="select-title">Escolha seu<br><em>lutador</em></h1>
    <div class="roster-grid" role="group" aria-labelledby="select-title">${fighters.map(portraitTile).join('')}</div>
    <label class="settings">Dificuldade da CPU <select id="difficulty"><option value="normal">Normal</option><option value="easy">Fácil</option></select></label>
    <button type="button" class="primary" id="start">Entrar na arena <span aria-hidden="true">↗</span></button>
  </div>
  <div class="selection-gallery" aria-live="polite" aria-atomic="true">${fighters.map(poster).join('')}</div>
</div>`;

export function updateSelection(char: Character): void {
  const wall = document.querySelector<HTMLElement>('.selection-wall');
  if (!wall) return;
  wall.dataset.selected = char;
  for (const tile of wall.querySelectorAll<HTMLButtonElement>('.choice')) {
    tile.setAttribute('aria-pressed', String(tile.dataset.character === char));
  }
  for (const image of wall.querySelectorAll<HTMLElement>('[data-poster]')) {
    image.hidden = image.dataset.poster !== char;
  }
}
