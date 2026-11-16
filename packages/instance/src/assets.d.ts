// Asset imports the hosting app's bundler (Vite) resolves. Each app declares these through
// `vite/client`; this package declares only the kinds it uses.

declare module '*.svg' {
  /** The asset's URL */
  const src: string;
  export default src;
}

declare module '*.txt?raw' {
  /** The file's text */
  const content: string;
  export default content;
}

declare module '*?worker' {
  /** Starts the bundled worker */
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}

interface ImportMeta {
  /** Vite's hot module replacement, in development only */
  readonly hot?: { dispose(callback: () => void): void };
}
