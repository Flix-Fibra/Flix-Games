import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const raiz = fileURLToPath(new URL('.', import.meta.url));
const publicos = join(raiz, 'public');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export default defineConfig(({ command }) => {
  const versoes = {};
  if (command === 'build') {
    for (const item of readdirSync(publicos, { recursive: true, withFileTypes: true })) {
      if (!item.isFile()) continue;
      const arquivo = join(item.parentPath, item.name);
      const chave = relative(publicos, arquivo).split(sep).join('/');
      // Os percursos antigos permanecem como fontes de arte no repositório.
      if (/^img\/(cenarios|paisagens|pistas|minas-hd|resende-hd)\//.test(chave)) continue;
      versoes[chave] = sha256(readFileSync(arquivo));
    }
  }

  return {
    base: './',
    define: { __VERSOES_DO_RUNNER__: JSON.stringify(versoes) },
    build: { target: 'es2022', chunkSizeWarningLimit: 1500, copyPublicDir: false },
    plugins: [{
      name: 'runner-publicos-versionados',
      apply: 'build',
      writeBundle({ dir }) {
        const saida = resolve(raiz, dir);
        for (const [chave, hash] of Object.entries(versoes)) {
          const versionado = join(saida, 'midia', hash, chave);
          if (!existsSync(versionado)) {
            const bytes = readFileSync(join(publicos, chave));
            if (sha256(bytes) !== hash) throw new Error(`O recurso mudou durante a compilação: ${chave}`);
            mkdirSync(dirname(versionado), { recursive: true });
            writeFileSync(versionado, bytes, { flag: 'wx' });
          }
          const legado = join(saida, chave);
          mkdirSync(dirname(legado), { recursive: true });
          // Em um build incremental, desligue o nome antigo antes de substituí-lo.
          // Escrever sobre ele alteraria também os bytes de uma URL já publicada.
          rmSync(legado, { force: true });
          try {
            linkSync(versionado, legado);
          } catch (erro) {
            if (!['EPERM', 'EACCES', 'EXDEV', 'EMLINK', 'ENOTSUP', 'EOPNOTSUPP'].includes(erro.code)) throw erro;
            copyFileSync(versionado, legado);
          }
        }
      },
    }],
  };
});
