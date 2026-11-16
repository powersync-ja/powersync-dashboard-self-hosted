// Asset imports the hosting app's bundler (Vite) resolves. Each app declares these through
// `vite/client`; this package declares only the kind it uses.

declare module '*?worker' {
  /** Starts the bundled worker */
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
