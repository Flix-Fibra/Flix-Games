import { describe, expect, it } from 'vitest';
import { haBandaParaHD } from './qualidadeDoPercurso';

function amostra(nome: string, fim: number, bytes = 2_000_000, duracao = 150) {
  return { name: '/img/cenarios/' + nome + '.mp4', startTime: fim - duracao,
    responseEnd: fim, transferSize: bytes, responseStatus: 206 };
}

describe('qualidade do vídeo de percurso', () => {
  it('exige dois arquivos recentes realmente transferidos', () => {
    const a = amostra('mg/portal-fim', 71_000);
    const b = amostra('resende/percurso-leve', 79_000);
    expect(haBandaParaHD([a, b], 80_000)).toBe(true);
    expect(haBandaParaHD([a, { ...b, name: a.name }], 80_000)).toBe(false);
    expect(haBandaParaHD([a, { ...b, transferSize: 0 }], 80_000)).toBe(false);
    expect(haBandaParaHD([a, amostra('go/antigo', 10_000)], 80_000)).toBe(false);
  });

  it('respeita a amostra lenta mais recente mesmo fora de ordem de início', () => {
    const a = amostra('comercial/ambiente', 67_000);
    const b = amostra('mg/ambiente', 72_000);
    const lenta = amostra('pr/percurso-leve', 75_000, 2_000_000, 2000);
    expect(haBandaParaHD([lenta, a, b], 80_000)).toBe(false);
    expect(haBandaParaHD([{ ...lenta, responseStatus: 0 }], 80_000)).toBe(false);
  });
});
