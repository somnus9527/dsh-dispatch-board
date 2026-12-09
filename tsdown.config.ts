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
      'react-dom/client',
      'react/jsx-runtime',
      '@deepseek-ai/dsh-client-ui-primitives',
    ],
    /**
     * The editor's packages are this bundle's own dependency, not the shell's.
     * They sit in `dependencies` for type checking, which a package-aware
     * bundler otherwise treats as external — and the frozen table would then
     * refuse the runtime require.
     */
    alwaysBundle: [
      'lexical',
      '@lexical/history',
      '@lexical/plain-text',
      '@lexical/text',
      '@lexical/utils',
    ],
  },
  inputOptions: {
    /**
     * lexical's `import` branch prefers a Node build that carries top-level
     * await, which a CJS factory cannot hold; its browser build is the one that
     * ships to the page.
     */
    /** `DSH_BOARD_LEXICAL_DEV=1` keeps lexical's readable error messages for smoke runs. */
    resolve: {
      conditionNames: process.env.DSH_BOARD_LEXICAL_DEV === '1'
        ? ['development', 'browser', 'import', 'default']
        : ['production', 'browser', 'import', 'default'],
    },
  },
  logLevel: 'warn',
}
