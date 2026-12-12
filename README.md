# PlayTak-UI
Javascript based Play Tak web client

Playtak backend can be found here: [playtak-api](https://github.com/USTakAssociation/playtak-api)

## Getting Started
Pull the source by cloning the repository, then cd in to the project
```
git clone git@github.com:USTakAssociation/playtak-ui.git
cd playtak-ui
```

Install the dev dependencies to run locally or run it using some web server like apache or nginx.

Running locally requires Node 22 or later and pnpm 11. [Node](http://nodejs.org/) and [pnpm](https://pnpm.io/) which are really easy to install.

To make sure you have them available on your machine, try running the following command.

```sh
node -v && pnpm -v
```

To get started run the following:
```
pnpm i
pnpm run dev
```

This starts the Vite dev server with hot reloading.

### Project layout
- `index.html`, `ratings.html`: the pages, built by Vite
- `src/`: new TypeScript and Vue code, bundled by Vite, grouped by feature
  - `features/<name>/`: everything one feature owns (its components, store, logic), e.g. `features/game/tak-game.ts`, the rules
  - `shared/`: code more than one feature uses: `protocol/` (the server protocol), `styles/tokens.css` (colours, type, spacing), and later the UI components
  - `legacy/`: bridges that hand new code to the old scripts in `public/js`; deleted with them
- `public/`: the original scripts, styles and images, served unchanged at the same URLs while they are moved into `src/`

### Scripts
- `pnpm build`: production build into `dist/`; `pnpm preview` serves it
- `pnpm test`: unit tests (Vitest)
- `pnpm perf`: load times of `dist/` on a simulated phone over slow connections, averaged over five first visits (run `pnpm build` first). `--base <dir>` compares against another build and fails if any time is more than 10% slower. `--bytes` counts the bytes each route downloads instead, without throttling, in seconds; CI runs that against the target branch on every pull request. `--url https://playtak.com/` measures a live site. Options are listed at the top of `tests/perf/measure.js`
- `pnpm test:e2e`: browser tests and screenshot checks (Playwright) against the production build. Run it locally: screenshot references are recorded on macOS and CI does not run it

To play locally against the live PlayTak server, have `serverUrl` in `src/shared/connection/connection.ts` return `wss://playtak.com/ws` and reload


## TODO
- Parametrize environment variables

## Contributing
PlayTak is an OPEN Open Source Project. This means that:

> Individuals making significant and valuable contributions are given commit-access to the project to contribute as they see fit.

Please read [CONTRIBUTING.md](docs/CONTRIBUTING.md) for details on our code of conduct, and the process for submitting pull requests to us.

1. Fork it!
2. Create your feature branch: git checkout -b my-new-feature
3. Add your changes: git add .
4. Commit your changes: git commit -am 'Add some feature'
5. Push to the branch: git push origin my-new-feature
6. Submit a pull request

## Versioning
We use [SemVer](http://semver.org/) for versioning. For the versions available, see the tags on this repository.

## Contributors
Play tak is only possible due to the excellent work of the following contributors:

||
:----:|
|[chaitu](https://github.com/chaitu236)|
|[Nohat](https://github.com/NoHatCoder)|
|[Nitzel](https://github.com/nitzel)|
|[InvaderB](https://github.com/invaderb)|

See also the list of contributors who participated in this project.

This project is tested with BrowserStack.

License
MIT License © USTA see LICENSE.md file

