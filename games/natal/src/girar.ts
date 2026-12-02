/**
 * Celular em pé: o Sleigh Stack é jogado deitado. Mostra "Gire o celular" até a pessoa deitar o aparelho.
 * O navegador do iPhone não deixa a página girar a tela sozinha, então o aviso é o caminho.
 */
const emPe = () => window.innerHeight > window.innerWidth;
let aviso: HTMLDivElement | null = null;

function mostrarAviso(mostrar: boolean): void {
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.className = 'girar';
    aviso.setAttribute('role', 'alert');
    aviso.innerHTML = '<div class="girar-cel"></div><b>Gire o celular</b><span>O jogo é jogado deitado.</span>';
    document.body.appendChild(aviso);
  }
  aviso.classList.toggle('on', mostrar);
}

/** Resolve quando a tela estiver deitada (na hora, se não for celular ou se já estiver deitada). */
export function esperarPaisagem(toque: boolean): Promise<void> {
  if (!toque || !emPe()) return Promise.resolve();
  mostrarAviso(true);
  return new Promise((ok) => {
    const ver = () => {
      if (emPe()) return;
      window.removeEventListener('resize', ver);
      mostrarAviso(false);
      // espera a barra do navegador assentar depois do giro, para medir a tela certa
      window.setTimeout(ok, 250);
    };
    window.addEventListener('resize', ver);
  });
}

/** Avisa quando a pessoa gira o celular durante o jogo (true = ficou em pé) e mostra/esconde o aviso. */
export function aoGirar(cb: (emPe: boolean) => void): void {
  let antes = emPe();
  window.addEventListener('resize', () => {
    const agora = emPe();
    if (agora === antes) return;
    antes = agora;
    mostrarAviso(agora);
    cb(agora);
  });
}
