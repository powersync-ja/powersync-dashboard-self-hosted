# @powersync-dashboard/instance

Instance features shared by the PowerSync dashboards: the Self-hosted Dashboard
(`apps/self-hosted`) and the PowerSync Cloud dashboard, which is not part of the public
repository.

Features read and act through the `InstanceData` seam, supplied by each app's adapter through
`InstanceDataProvider`. They never ask which product they run in, and never import Cloud routes,
authentication, permissions, analytics, or private packages. Each app composes the features into
its own pages.

The contract is the JSDoc on `InstanceData` (`src/instance-data/InstanceData.ts`) and the cases in
`src/testing/contract.ts` that every adapter passes. A new adapter is correct when it passes
`describeInstanceDataContract`.

## Entry points

| Import | Use |
| --- | --- |
| `@powersync-dashboard/instance` | The seam, its provider and query keys, shared hooks, the Health and Reprocess features, and the Client SDK language helpers. Loads no Monaco. |
| `@powersync-dashboard/instance/sync-config-editor` | `useSyncConfigEditor` and `SyncConfigEditorPanel`. Loads Monaco. |
| `@powersync-dashboard/instance/client-sdk-setup` | `ClientSdkSetup` and its file type. Loads Monaco. |
| `@powersync-dashboard/instance/testing` | The in-memory adapter and diagnostics fixtures, for tests and development |
| `@powersync-dashboard/instance/testing/contract` | `describeInstanceDataContract`, the cases every adapter must pass (Vitest) |

## Rules

- Public dependencies only. The package exports its source; each app's bundler builds it.
- Relative imports inside the package. `@/` belongs to `@powersync-dashboard/ui`.
- Product differences inside a feature are capabilities on `InstanceData`. Links, copy that belongs
  to a page, and anything route-shaped arrive as component props.
- Import the Monaco entries only from code an app loads on demand (a route, or a `React.lazy`
  component), never from a layout every page renders.
- Mount one Sync Config editor per instance. The editor never follows an instance switch itself:
  a host that can switch instance keys the page that calls `useSyncConfigEditor` by `instanceId`.
- Test features against `createInMemoryInstanceData()` in `tests/`. Editor tests render with
  `isKeyedByInstance`, as the apps do.
