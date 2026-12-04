import type { TrainingRules } from './combat';

export function isLocalPreview(host: string) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function defaultTraining(): TrainingRules {
  return {cpu:'normal', immortalPlayer:false, immortalCpu:false, fullSpecial:false, unlimitedTime:false};
}

const switches = [
  ['immortalPlayer', 'Jogador imortal'], ['immortalCpu', 'CPU imortal'],
  ['fullSpecial', 'Meu especial sempre cheio'], ['unlimitedTime', 'Tempo infinito'],
] as const;
const postures = [['normal','Lutar'], ['idle','Parada'], ['crouch','Agachada'], ['guard','Em guarda']] as const;

export function installTrainingPanel(host: HTMLElement, rules: TrainingRules | undefined, onChange: () => void) {
  const url = new URL(location.href);
  const link = document.createElement('a');
  link.className = 'training-link';
  if (!rules) {
    url.searchParams.set('debug', '1');
    link.href = url.href; link.textContent = 'Entrar no treino local';
    host.append(link);
    return;
  }
  url.searchParams.delete('debug');
  link.href = url.href; link.textContent = 'Sair do treino';
  const panel = document.createElement('details');
  panel.className = 'training-panel'; panel.open = true;
  panel.innerHTML = `<summary>Treino local</summary>
    <div class="training-options">
      <fieldset class="training-cpu"><legend>Comportamento da CPU</legend>
        ${postures.map(([id, label]) => `<button type="button" data-posture="${id}" aria-pressed="${id === rules.cpu}">${label}</button>`).join(' ')}
      </fieldset>
      <fieldset class="training-rules"><legend>Regras de treino</legend>
        ${switches.map(([id, label]) => `<label><input type="checkbox" name="${id}"> ${label}</label>`).join('')}
      </fieldset>
    </div>`;
  const buttons = panel.querySelectorAll<HTMLButtonElement>('[data-posture]');
  for (const button of buttons) {
    button.onclick = () => {
      rules.cpu = button.dataset.posture as TrainingRules['cpu'];
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    };
  }
  for (const [id] of switches) {
    const box = panel.querySelector<HTMLInputElement>(`[name="${id}"]`)!;
    box.checked = rules[id];
    box.onchange = () => { rules[id] = box.checked; onChange(); };
  }
  panel.append(link); host.append(panel);
}
