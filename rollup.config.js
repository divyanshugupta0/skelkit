import postcss from 'rollup-plugin-postcss';
import terser from '@rollup/plugin-terser';

export default {
  input: 'src/index.js',
  output: [
    {
      file: 'dist/skelkit.cjs.js',
      format: 'cjs',
      exports: 'default',
      sourcemap: true,
    },
    {
      file: 'dist/skelkit.esm.js',
      format: 'esm',
      sourcemap: true,
    },
    {
      file: 'dist/skelkit.umd.js',
      format: 'umd',
      name: 'SkelKit',
      exports: 'default',
      sourcemap: true,
    },
    {
      file: 'dist/skelkit.min.js',
      format: 'umd',
      name: 'SkelKit',
      exports: 'default',
      sourcemap: true,
      plugins: [terser()],
    },
  ],
  plugins: [
    postcss({
      extract: 'skelkit.css',
      minimize: true,
    }),
  ],
};
