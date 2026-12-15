const resolve = require('@rollup/plugin-node-resolve');
const commonjs = require('@rollup/plugin-commonjs');
const typescript = require('@rollup/plugin-typescript');
const dts = require('rollup-plugin-dts').default;
const postcss = require('rollup-plugin-postcss');
const terser = require('@rollup/plugin-terser');

const name = 'index';

module.exports = [
  {
    input: 'src/index.ts',
    output: [
      { file: `dist/${name}.esm.js`, format: 'es' },
      { file: `dist/${name}.cjs.js`, format: 'cjs' },
    ],
    external: ['react', 'react-dom','react-intl','react-router','@adminui-dev/layout','nprogress'],
    plugins: [
      resolve(),
      commonjs(),
      typescript({ tsconfig: './tsconfig.json' }),
      terser(),
      postcss({
        autoModules: true, 
        inject: true,
      }),
    ],
  },

  // 2. .d.ts declaration files
  {
    input: 'src/index.ts',
    output: [{ file: 'dist/index.d.ts', format: 'es' }],
    external: [/\.css$/,/^react-router(\/.*)?$/],
    plugins: [dts()],
  },
];