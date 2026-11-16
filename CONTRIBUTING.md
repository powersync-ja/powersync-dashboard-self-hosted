# Contributing

Thank you for helping with the PowerSync Self-hosted Dashboard. This repository is published from PowerSync's internal repository, so pull requests work a little differently than usual.

## What Happens to Your Pull Request

1. Open a pull request against `main` as usual.
2. A maintainer reviews it here.
3. Once it is approved, a maintainer ports the change into the monorepo, where it goes through the
   same review and checks as any other change.
4. When the port is merged, it is synced back here as a commit that names you as co-author
   (`Co-authored-by`) and closes your pull request. Your pull request shows as closed, not merged.


## Working on the Code

See [README.md](README.md) for setup. Before opening a pull request, run:

```bash
pnpm install
pnpm turbo run lint typecheck test build
```
