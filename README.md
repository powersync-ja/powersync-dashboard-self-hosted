# PowerSync Self-hosted Dashboard

The Self-hosted Dashboard to be used with a Self-hosted PowerSync Service instance.

## About the repository

This repository is published from PowerSync's internal repository. Every commit here is a commit from that internal repository, with its original author and a `GitOrigin-RevId` trailer.

## Contributing
Pull requests are welcome, but they are not merged here: a maintainer ports the change into the internal repository, and it comes back as a commit that credits you and closes the pull request. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Structure

```plaintext
apps/
└── self-hosted/              # The Self-hosted Dashboard (Vite SPA) and its Docker image
packages/
├── ui/                       # Shared UI components (shadcn/ui)
├── instance/                 # Shared instance features, including Sync Test
├── diagnostics-ui/           # Embedded PowerSync DevTools and its Vite plugin
├── eslint-config/            # Shared ESLint configuration
└── typescript-config/        # Shared TypeScript configuration
```

## Getting Started

You need Node.js 24 (see `.nvmrc`) and pnpm, which Corepack provides.

```bash
pnpm install
cp apps/self-hosted/.env.example apps/self-hosted/.env   # then set POWERSYNC_ADMIN_TOKEN
pnpm dev
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the dashboard against the Service in `apps/self-hosted/.env` |
| `pnpm build` | Builds every package and the app |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Checks the workspace |

## Docker Image

Build the image from the repository root:

```bash
docker build -f apps/self-hosted/docker/Dockerfile -t powersync-self-hosted-dashboard .
```

See [apps/self-hosted/docker/README.md](apps/self-hosted/docker/README.md) for configuration.

# License

This repository is published under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

View [license information](https://github.com/powersync-ja/powersync-dashboard-self-hosted/blob/main/LICENSE)
