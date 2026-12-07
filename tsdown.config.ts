/**
 * Bundle the client half into one CommonJS body.
 *
 * The output is deliberately a plain CJS module: build.mjs wraps it in the
 * module loader's closure factory, so every import the shell owns has to stay a
 * bare `require(...)` that the frozen module table answers at runtime.
 *
 * Exported as a plain object rather than through `defineConfig` so building does
 * not need this package's own `node_modules` just to load the config.
 */
export default {
  entry: ['src/client.tsx'],
  outDir: 'build',
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  dts: false,
  clean: true,
  minify: true,
  /**
   * Words the shell's frozen module table owns. The primitives package is read
   * through a guarded runtime `require` in the source, so it must stay
   * external — bundling it would drag the whole renderer (and its CSS modules)
   * into this bundle.
   */
  deps: {
    neverBundle: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      '@deepseek-ai/dsh-client-ui-primitives',
    ],
  },
  inputOptions: {
    /**
     * lexical's `import` branch prefers a Node build that carries top-level
     * await, which a CJS factory cannot hold; its browser build is the one that
     * ships to the page.
     */
    resolve: { conditionNames: ['production', 'browser', 'import', 'default'] },
  },
  logLevel: 'warn',
}
