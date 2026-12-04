import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

/**
 * Pílula de seleção que desliza: mede o botão escolhido dentro de `container` (achado por `seletor`) e devolve a
 * posição e o tamanho para um elemento só, atrás dos botões. Usada no menu do topo e no Geral / Por jogo do Ranking,
 * para os dois andarem igual (a transição fica no CSS, na classe `pronto`). Na primeira medida não anima: a pílula
 * nasce no lugar certo. Mede de novo ao redimensionar a janela e quando a fonte termina de carregar (muda a largura).
 */
export function useIndicador(container: RefObject<HTMLElement | null>, seletor: string): { pronto: boolean; style: CSSProperties } {
  const [m, setM] = useState({ x: 0, y: 0, w: 0, h: 0, pronto: false });
  useLayoutEffect(() => {
    const medir = () => {
      const el = container.current?.querySelector<HTMLElement>(seletor);
      setM((atual) => ({ x: el?.offsetLeft ?? 0, y: el?.offsetTop ?? 0, w: el?.offsetWidth ?? 0, h: el?.offsetHeight ?? 0, pronto: atual.w > 0 }));
    };
    medir();
    window.addEventListener('resize', medir);
    void document.fonts?.ready.then(medir);
    return () => window.removeEventListener('resize', medir);
  }, [container, seletor]);
  return {
    pronto: m.pronto,
    style: { transform: `translate(${m.x}px, ${m.y}px)`, width: m.w, height: m.h, opacity: m.w ? 1 : 0 },
  };
}
