# Contributing

Bug reports and ideas are welcome as [issues](https://github.com/dominikspiertz/lovelace-porcelain/issues).
Pull requests are not taken yet. The rules for working on the code are in [`AGENTS.md`](AGENTS.md).

## Build it

With [Bun](https://bun.sh), `bun install` and `bun run build` write the files of a release to `dist/`.

## Try it without touching your home

Needs Docker and Bun.

```bash
bun install
```

```bash
bun run e2e:up
```

Then open <http://127.0.0.1:8124>. All devices there are made up, and so are the weeks of readings
behind the charts. Everything it writes stays in a Docker volume; `bun run e2e:reset` removes it
again.

> [!WARNING]
> The test home lets every local request in without a password. Keep it on your own machine.

## Check a release

In a folder with the files and `SHA256SUMS` of a release:

```bash
sha256sum --check SHA256SUMS --ignore-missing
```

```bash
gh attestation verify porcelain.js --repo dominikspiertz/lovelace-porcelain
```
