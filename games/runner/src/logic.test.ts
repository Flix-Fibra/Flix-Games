import { describe, expect, it } from 'vitest';
import {
  ENERGY_MS, GUN_SHOTS, useShot, addKill, distanceM, scoreOf, custoDeContinuar, SPEED_BASE, circlesOverlap, createRun, giveEnergy, giveGun, multiplier, pickPickupKind, tickRun,
  encontrosDaFase, integrantesDoGrupo, VIRUS_EXTRA_SPEED, VIRUS_HIT_R,
  criarMelhorias, melhorarItem, danoArma, danoSoco,
  VIRUS_GAP_MAX, VIRUS_GAP_MIN, VIRUS_ALTITUDE, VIRUS_HIGH, VIRUS_LOW, nextVirusGap, nextVirusHeight, virusDensityAt,
  JETPACK_CEILING, JETPACK_MS, PICKUP_GAP_MAX, PICKUP_GAP_MIN, SPEED_MAX, circleHitsBox, createPlayer, giveJetpack, hitbox,
  mulberry32, nextPickupGap, nextPickupHeight, onGround, speedAt, stepPlayer, type Controls,
} from './logic';

const none: Controls = { jumpHeld: false, jumpPressed: false, duckHeld: false };
const run = (p: ReturnType<typeof createPlayer>, c: Controls, secs: number, dt = 1 / 60) => {
  let maxY = 0;
  for (let t = 0; t < secs; t += dt) {
    stepPlayer(p, c, dt);
    maxY = Math.max(maxY, p.y);
  }
  return maxY;
};

describe('salto', () => {
  it('população de vírus: +10% a cada 10 s, até +40%', () => {
    expect(virusDensityAt(0)).toBe(1);
    expect(virusDensityAt(9.9)).toBe(1);
    expect(virusDensityAt(10)).toBeCloseTo(1.1, 5);
    expect(virusDensityAt(35)).toBeCloseTo(1.3, 5);
    expect(virusDensityAt(40)).toBeCloseTo(1.4, 5);
    expect(virusDensityAt(9999)).toBeCloseTo(1.4, 5);
    expect(nextVirusGap(() => 0, 1.4)).toBeCloseTo(VIRUS_GAP_MIN / 1.4, 5);
  });
  it('sobe cerca de 150 px e volta ao chão', () => {
    const p = createPlayer();
    stepPlayer(p, { jumpHeld: true, jumpPressed: true, duckHeld: false }, 1 / 60);
    const max = run(p, { ...none, jumpHeld: true }, 1.2);
    expect(max).toBeGreaterThan(130);
    expect(max).toBeLessThan(170);
    expect(onGround(p)).toBe(true);
  });
  it('soltar o botão cedo faz um salto mais baixo', () => {
    const p = createPlayer();
    stepPlayer(p, { jumpHeld: true, jumpPressed: true, duckHeld: false }, 1 / 60);
    const max = run(p, none, 1.2);
    expect(max).toBeLessThan(80);
  });
  it('não salta no ar', () => {
    const p = createPlayer();
    p.y = 100;
    p.vy = -50;
    stepPlayer(p, { jumpHeld: true, jumpPressed: true, duckHeld: false }, 1 / 60);
    expect(p.vy).toBeLessThan(0);
  });
});

describe('abaixar', () => {
  it('só no chão e solta ao soltar a tecla', () => {
    const p = createPlayer();
    stepPlayer(p, { ...none, duckHeld: true }, 1 / 60);
    expect(p.ducking).toBe(true);
    expect(hitbox(p, 0).y1).toBeLessThan(hitbox(createPlayer(), 0).y1);
    stepPlayer(p, none, 1 / 60);
    expect(p.ducking).toBe(false);
  });
});

describe('jetpack wifi', () => {
  it('segurando o botão sobe e para no teto', () => {
    const p = createPlayer();
    giveJetpack(p);
    const max = run(p, { ...none, jumpHeld: true }, 3);
    expect(max).toBeCloseTo(JETPACK_CEILING, 0);
    expect(p.thrusting).toBe(true);
  });
  it('no chão o jetpack não gasta; no ar gasta', () => {
    const p = createPlayer();
    giveJetpack(p);
    run(p, none, 2);
    expect(p.jetMs).toBe(JETPACK_MS);
    p.y = 300;
    run(p, none, 0.5);
    expect(p.jetMs).toBeLessThan(JETPACK_MS - 400);
  });
  it('abaixa também com o jetpack ligado', () => {
    const p = createPlayer();
    giveJetpack(p);
    p.y = 100;
    stepPlayer(p, { jumpHeld: false, jumpPressed: false, duckHeld: true }, 0.016);
    expect(p.ducking).toBe(true);
    stepPlayer(p, none, 0.016);
    expect(p.ducking).toBe(false);
  });
  it('sem segurar flutua para baixo devagar', () => {
    const p = createPlayer();
    giveJetpack(p);
    p.y = 200;
    run(p, none, 0.3);
    expect(p.y).toBeGreaterThan(100);
    expect(p.vy).toBeGreaterThanOrEqual(-380);
  });
  it('acaba depois de JETPACK_MS e o personagem cai', () => {
    const p = createPlayer();
    giveJetpack(p);
    run(p, { ...none, jumpHeld: true }, JETPACK_MS / 1000 + 0.05);
    expect(p.jetMs).toBe(0);
    run(p, none, 2);
    expect(onGround(p)).toBe(true);
  });
  it('pegar outro renova o tempo', () => {
    const p = createPlayer();
    giveJetpack(p);
    run(p, none, 3);
    giveJetpack(p);
    expect(p.jetMs).toBe(JETPACK_MS);
  });
});

describe('colisão e sorteio', () => {
  it('círculo toca a caixa do personagem', () => {
    const b = hitbox(createPlayer(), 250);
    expect(circleHitsBox(250, 50, 30, b)).toBe(true);
    expect(circleHitsBox(250, 220, 30, b)).toBe(false);
    expect(circleHitsBox(330, 50, 30, b)).toBe(false);
  });
  it('velocidade cresce e tem teto', () => {
    expect(speedAt(0)).toBe(235.872);
    expect(speedAt(45)).toBeCloseTo(235.872 * (1 + .36 * .4375), 5);
    expect(speedAt(90)).toBeCloseTo(235.872 * 1.27, 5);
    expect(speedAt(0)).toBeLessThan(speedAt(10));
    expect(speedAt(180)).toBe(SPEED_MAX);
    expect(speedAt(3600)).toBe(SPEED_MAX);
  });
  it('distância e altura do roteador ficam nas faixas', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const g = nextPickupGap(r);
      expect(g).toBeGreaterThanOrEqual(PICKUP_GAP_MIN);
      expect(g).toBeLessThanOrEqual(PICKUP_GAP_MAX);
      const h = nextPickupHeight(r);
      expect(h === 46 || (h >= 170 && h <= 230)).toBe(true);
    }
  });
});

describe('pontuação e bônus', () => {
  it('a distância soma a velocidade: 50 px = 1 m', () => {
    const r = createRun();
    for (let i = 0; i < 60; i++) tickRun(r, 1 / 60, 100); // 100 px/s por 1 s = 2 m
    expect(distanceM(r)).toBe(2);
  });
  it('pontuação = distância x vírus abatidos', () => {
    const r = createRun();
    tickRun(r, 10, 100); // 20 m
    expect(scoreOf(r)).toBe(0); // sem vírus abatido
    expect(addKill(r)).toBe(20);
    expect(addKill(r)).toBe(20);
    expect(scoreOf(r)).toBe(40);
    tickRun(r, 10, 100);
    expect(scoreOf(r)).toBe(80); // 40 m x 2
  });
  it('desconta metade do saldo ao continuar e preserva os ganhos seguintes', () => {
    const r = createRun();
    expect(custoDeContinuar(r)).toBe(0);
    r.distance = 101;
    addKill(r);
    r.descontoContinuacoes += custoDeContinuar(r);
    expect(scoreOf(r)).toBe(50);
    addKill(r);
    expect(scoreOf(r)).toBe(151);
    expect(distanceM(r)).toBe(101);
    expect(r.kills).toBe(2);
  });
  it('aplica o multiplicador apenas à fração do quadro em que a energia estava ativa', () => {
    const r = createRun();
    r.energyMs = 25;
    tickRun(r, .05, 100);
    expect(r.distance).toBeCloseTo(.2);
    expect(r.energyMs).toBe(0);
  });

  it('energia triplica a distância por 15 s e depois acaba', () => {
    const r = createRun();
    giveEnergy(r);
    expect(multiplier(r)).toBe(3);
    tickRun(r, 1, 100);
    expect(r.distance).toBeCloseTo(6, 5);
    for (let i = 0; i < 14; i++) tickRun(r, 1, 100);
    expect(r.energyMs).toBe(0);
    expect(multiplier(r)).toBe(1);
    const before = r.distance;
    tickRun(r, 1, 100);
    expect(r.distance - before).toBeCloseTo(2, 5);
    expect(ENERGY_MS).toBe(15000);
  });
  it('arma de wifi tem GUN_SHOTS disparos', () => {
    const r = createRun();
    giveGun(r);
    expect(r.gunAmmo).toBe(GUN_SHOTS);
    tickRun(r, 30, SPEED_BASE);
    expect(r.gunAmmo).toBe(GUN_SHOTS); // não gasta com o tempo
    for (let i = 0; i < GUN_SHOTS; i++) expect(useShot(r)).toBe(true);
    expect(useShot(r)).toBe(false);
    expect(r.gunAmmo).toBe(0);
  });
  it('círculos: tiro acerta o vírus', () => {
    expect(circlesOverlap(100, 50, 14, 130, 50, 30)).toBe(true);
    expect(circlesOverlap(100, 50, 14, 200, 50, 30)).toBe(false);
  });
  it('sorteios ficam nas faixas e todos os bônus saem', () => {
    const rng = mulberry32(3);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      seen.add(pickPickupKind(rng));
      const g = nextVirusGap(rng);
      expect(g).toBeGreaterThanOrEqual(VIRUS_GAP_MIN);
      expect(g).toBeLessThanOrEqual(VIRUS_GAP_MAX);
      expect([VIRUS_LOW, VIRUS_HIGH, VIRUS_ALTITUDE]).toContain(nextVirusHeight(rng));
    }
    expect(seen.size).toBe(3);
  });
});


describe('grupos de inimigos na corrida', () => {
  const padroes = new Map<string, readonly number[]>();
  const rng = mulberry32(170);
  for (let i = 0; i < 80; i++) {
    const encontros = encontrosDaFase(6000, 11000, rng);
    expect(encontros).toHaveLength(2);
    expect(encontros[0]!.inicio).toBeGreaterThan(7000);
    expect(encontros[1]!.inicio - encontros[0]!.inicio).toBeGreaterThan(1200);
    for (const e of encontros) padroes.set(e.alturas.join('-'), e.alturas);
  }

  it('aumenta a variedade dos comandos após os chefes sem aumentar o número de encontros', () => {
    for (const chefes of [1, 2, 6]) {
      for (let i = 0; i < 50; i++) {
        const grupos = encontrosDaFase(0, 5400, rng, chefes);
        expect(grupos).toHaveLength(2);
        expect(grupos.some(g => g.alturas.length === 3)).toBe(true);
        if (chefes >= 2) expect(grupos.every(g => new Set(g.alturas).size === 2)).toBe(true);
      }
    }
  });
  function atravessar(alturas: readonly number[], speed: number, dt: number, desviar: boolean, ajuste: number) {
    const jogador = createPlayer();
    const velocidade = speed + VIRUS_EXTRA_SPEED;
    const grupo = integrantesDoGrupo(alturas, speed).map(mob => ({
      ...mob, chegada: 1 + mob.deslocamento / velocidade,
    }));
    let segurouPulo = false;
    const fim = grupo[grupo.length - 1]!.chegada + .45;
    for (let t = dt; t < fim; t += dt) {
      // Um salto cobre a dupla terrestre; segurar abaixar cobre a dupla aérea.
      const pulo = desviar && grupo.some((m, i) => m.h === VIRUS_LOW && grupo[i - 1]?.h !== VIRUS_LOW
        && t >= m.chegada - .24 + ajuste && t < m.chegada + .30 + ajuste);
      const abaixar = desviar && grupo.some(m => m.h === VIRUS_HIGH
        && t >= m.chegada - .15 + ajuste && t < m.chegada + .15 + ajuste);
      stepPlayer(jogador, { jumpHeld: pulo, jumpPressed: pulo && !segurouPulo, duckHeld: abaixar }, dt);
      segurouPulo = pulo;
      if (grupo.some(m => circleHitsBox((m.chegada - t) * velocidade, m.h, VIRUS_HIT_R, hitbox(jogador, 0)))) return false;
    }
    return true;
  }

  it('permite os oito padrões sem itens, com margem de comando nas duas velocidades', () => {
    expect(padroes.size).toBe(8);
    for (const alturas of padroes.values()) {
      for (const speed of [SPEED_BASE, SPEED_MAX, SPEED_MAX * 1.5]) {
        for (const dt of [1 / 20, 1 / 30, 1 / 60, 1 / 120]) {
          for (const ajuste of [-.035, 0, .035]) {
            expect(atravessar(alturas, speed, dt, true, ajuste), alturas.join(',')).toBe(true);
          }
          expect(atravessar(alturas, speed, dt, false, 0)).toBe(false);
        }
      }
    }
  });
});

describe('melhoria escolhida depois de cada chefe', () => {
  it('acumula dano e munição apenas para a pistola escolhida', () => {
    const niveis = criarMelhorias();
    const p = createPlayer();
    const r = createRun();
    giveJetpack(p);
    giveEnergy(r);
    giveGun(r);
    expect(r.gunAmmo).toBe(8);
    expect(danoArma(niveis.gun)).toBe(1);
    useShot(r);
    melhorarItem(niveis, 'gun', p, r);
    melhorarItem(niveis, 'gun', p, r);
    expect(niveis).toEqual({ router: 0, energy: 0, gun: 2, vida: 3, soco: 0 });
    expect(danoArma(niveis.gun)).toBe(3);
    expect(r.gunAmmo).toBe(11);
    expect([p.jetMs, r.energyMs]).toEqual([7000, 15000]);
    giveGun(r, niveis.gun);
    expect(r.gunAmmo).toBe(12);
  });

  it('guarda a escolha para a próxima coleta quando o item está vazio', () => {
    const niveis = criarMelhorias();
    const p = createPlayer();
    const r = createRun();
    for (const item of ['router', 'energy', 'gun'] as const) melhorarItem(niveis, item, p, r);
    expect([p.jetMs, r.energyMs, r.gunAmmo]).toEqual([0, 0, 0]);
    giveJetpack(p, niveis.router);
    giveEnergy(r, niveis.energy);
    giveGun(r, niveis.gun);
    expect([p.jetMs, r.energyMs, r.gunAmmo]).toEqual([9000, 18000, 10]);
    expect(criarMelhorias()).toEqual({ router: 0, energy: 0, gun: 0, vida: 3, soco: 0 });
  });

  it('acumula vidas e aumenta o dano do soco em um por escolha', () => {
    const niveis = criarMelhorias(), player = createPlayer(), run = createRun();
    for (let i = 1; i <= 3; i++) {
      melhorarItem(niveis, 'vida', player, run);
      expect(niveis.vida).toBe(3 + i);
      expect(danoSoco(niveis.soco)).toBe(i);
      melhorarItem(niveis, 'soco', player, run);
      expect(danoSoco(niveis.soco)).toBe(i + 1);
    }
    expect(run.gunAmmo).toBe(0);
  });

  it('acrescenta a diferença de duração somente ao bônus selecionado', () => {
    const niveis = criarMelhorias();
    const p = createPlayer();
    const r = createRun();
    p.jetMs = 700;
    r.energyMs = 1200;
    r.gunAmmo = 3;
    melhorarItem(niveis, 'energy', p, r);
    expect([p.jetMs, r.energyMs, r.gunAmmo]).toEqual([700, 4200, 3]);
    melhorarItem(niveis, 'router', p, r);
    expect([p.jetMs, r.energyMs, r.gunAmmo]).toEqual([2700, 4200, 3]);
    expect(danoArma(niveis.gun)).toBe(1);
  });
});

describe('altura do salto em diferentes taxas de quadros', () => {
  it('mantém o ápice do salto a até quatro pixels da referência de 60 FPS', () => {
    const altura = (fps: number) => {
      const p = createPlayer();
      let apice = 0;
      for (let i = 0; i < fps; i++) {
        stepPlayer(p, {jumpPressed: i === 0, jumpHeld: true, duckHeld: false}, 1 / fps);
        apice = Math.max(apice, p.y);
      }
      return apice;
    };
    for (const fps of [20, 30, 60, 120]) expect(Math.abs(altura(fps) - altura(60))).toBeLessThan(4);
  });
});
