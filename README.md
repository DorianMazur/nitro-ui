# React Nitro

React Nitro builds native apps with React. Build iOS apps on Apple Silicon with Bun and Xcode 27, and Android apps on Apple Silicon or x86-64 Linux. The starter includes permanent iOS and Android projects.

- Nitro Core provides JavaScript and native interoperability.
- React renders native UIKit and Android views.
- Hermes runs JavaScript and release bytecode.
- A build-time layout provider calculates layout. Apps use Lynx Starlight by default and can also link Yoga. [Selecting a provider](packages/react-nitro-layout/README.md)
- Rolldown bundles application JavaScript.

## Documentation

Start with [the installation guide](docs/content/docs/installation.mdx) and [your first screen](docs/content/docs/first-screen.mdx). The [guides](docs/content/docs) are written in MDX. To read or edit them with a live preview, run the following from the repository root and open the local URL printed by Next.js.

```sh
cd docs
bun install
bun run dev
```

## Development

Run `git submodule update --init --recursive` and `bun install` before opening the example app in Xcode. Installation prepares native sources from the pinned `nitro-core` npm package and builds the matching Hermes compilers and shared layout bindings. Development requires Bun, CMake, Ninja, and Clang. Building for iOS also requires Xcode 27.

`packages/nitro-core/native` is a source-directory link to the installed dependency and is ignored by Git. The local `Package.swift` supplies this host's build settings.

The root `package.json` defines matching `nitro-core` and `nitrogen` versions in `workspaces.catalog`. Keep both entries on the same exact upstream release. After upgrading, run `bun install` and `bun run specs`. Use `bun run typecheck` to check the libraries and example.

### Android example

Open `apps/example/android` in Android Studio, or build it with:

```sh
cd 'apps/example/android'
./gradlew :app:assembleDebug
```

The host requires JDK 17, SDK 36, NDK 29.0.14206865, CMake 3.22.1, Ninja, Python 3, and Bun.
It builds the pinned Hermes sources and selected layout engine and uses Android's native view
system. Release builds link the React framework into the runtime and compile app code to Hermes bytecode.
See `packages/react-nitro-runtime/README.md` for host and lifecycle details.

### Sharing files between CI jobs

The Hetzner x64 runners can share builds, logs, and other files through a private S3-compatible bucket on the Coolify management server. The AWS CLI is installed on both runners. Use the repository variables `CI_S3_ENDPOINT_URL` and `CI_S3_BUCKET`, the region `garage`, and the repository secrets `CI_S3_ACCESS_KEY_ID` and `CI_S3_SECRET_ACCESS_KEY`. The endpoint is local to each runner and connects to the storage server over SSH.

Store short-lived files under `runs/<run-id>/<run-attempt>/<artifact-name>/`. Objects under `runs/` expire after one day. Pass the upload URI to downstream jobs as a job output so a retried consumer reads the files from the successful producer. See the [example app workflow](.github/workflows/app.yml).

### Contributing performance coverage

When adding a runtime feature or changing one that lacks performance coverage, include a Release Harness scenario in the PR. Exercise the same public operation with a fixed amount of work on both revisions. For a new API with no comparable operation on the base revision, calibrate the workload with two builds of the introducing revision to establish a baseline for future PRs.

A scenario prepares the app state, returns a `run()` function for the measured operation, and checks the native outcome in `verify()`. Keep setup, assertions and cleanup outside the measurement. The mount benchmark commits a fresh tree and checks the text of every native label. The update benchmark prepares its tree before measurement, updates existing rows and verifies that the same native views received the final properties. For interactions that span presented frames, record frame counts and jank for that interaction. [Renderer examples](scripts/performance/scenarios/render.tsx) · [Android benchmark guide](scripts/performance/README.md)

Register the scenario with the suite and keep its measured window identical for baseline and candidate. If the new metric should inform merge decisions, declare it in the report's primary comparison family before inspecting results. Use an A/A comparison to estimate noise and a known extra workload to check sensitivity.

Run `python3 scripts/performance/scenarios/report.py --markdown <session-directory>` on the completed measurements. The default study collects 64 pairs on a single device. All 13 primary intervals share a 5% error budget. The practical regression margins are a 5% increase in elapsed time or CPU work and a 5-percentage-point increase in scroll jank. The scroll rate is 100 times the number of reported scroll frames that exceeded their Android frame deadline divided by the total number of reported frames in the same scroll interaction. For example, an increase from 8% janky frames to 14% is six percentage points. The effect must clear the margin across the whole interval. Device scheduling and the changes between the two checkouts affect precision. Results can remain inconclusive at the selected endpoint.

The report is advisory locally. PR checks use `--require-non-regression`. They pass when every primary metric's upper bound is at or below its regression margin. A confirmed regression exits 2, incomplete primary coverage exits 3, and an interval that still permits a meaningful regression exits 4 for review. Keep the raw SDK window and frame counts with the report so reviewers can inspect the measurements. [Feature-suite report](scripts/performance/scenarios/report.py)

## Standalone apps

```sh
bunx create-react-nitro@latest MyApp
cd MyApp
bun run start
```

The starter imports components and `registerApp` from `react-nitro-renderer`. The starter creates a permanent, user-owned `ios/` and `android/` projects. `react-nitro-cli` resolves installed packages and local `Modules/` into source links and build metadata under `.nitro/`. Upgrade both packages with `bun add react-nitro-cli@latest react-nitro-renderer@latest`. See [the CLI guide](packages/react-nitro-cli/README.md).

Release builds compile React and the renderer to native code with Static Hermes. Application components load from Hermes bytecode.

## Alpha releases

The SDK packages use unscoped names and matching `0.0.1-alpha.N` versions. Their upstream Nitro dependency keeps its own pinned version.

When an SDK change requires edits to an existing app's native project, increment the affected platform's version in `packages/react-nitro-cli/native-project.json` and add a versioned guide under `packages/react-nitro-cli/upgrades/`. Update the starter's native template in the same change. Package-only changes keep the native revision unchanged, so app upgrades do not require unnecessary native edits.

The host compilers ship in `react-nitro-hermes-linux-x64` and `react-nitro-hermes-darwin-arm64`.
Their versions are derived from the Hermes submodule commit and compiler build recipe. The SDK pins both
as optional dependencies so the package manager installs the pair of executables for the build machine.

After a Hermes update lands on `main`, the **Linux Hermes compilers** workflow builds the Linux package on
the CX23 and submits it with `npm stage publish`. The stage-only `HERMES_LINUX_NPM_TOKEN` is restricted to
the runner's IPv4 address. Assign the `hermes-npm-stage` runner label only after its outbound IPv4
is on that token's allowlist. Android builds use their own runner label. A retry skips versions already staged or published. A maintainer reviews the
exact version in npm's **Staged Packages** tab and approves it with 2FA. [npm staged publishing](https://docs.npmjs.com/staged-publishing/)

On an Apple Silicon Mac, `bun run release --publish` checks that the approved Linux version is publicly
installable, publishes the matching Mac package if needed, then publishes the SDK. Ordinary SDK releases
reuse the existing compiler versions.

Prepare the next alpha on the Mac:

```sh
bun run release --version <next-alpha-version>
```

The command updates the package versions and lockfile, then creates `.release/*.tgz` with native sources, materialized headers and exact dependency versions, including the host compiler packages. Test the archives in a separate app and land the version bump on `main`.

The GitHub prerelease groups Conventional Commits since the previous alpha tag by change type, with a bold area label for each commit scope. Commits marked with `!` or a `BREAKING CHANGE:` footer appear under breaking changes. For release-specific upgrade instructions, include `scripts/release-notes/<version>.md` in the version bump. Fetch the tags to preview the notes locally.

```sh
git fetch origin --tags
bun run release --notes
```

From a clean checkout of the landed release commit, publish with an npm login as `hannojg` and a GitHub CLI login with release access.

```sh
bun run release --publish
```

The command publishes all packages under npm's `latest` dist-tag, verifies the public checksums, then tags the commit and creates the GitHub prerelease.

npm can accept uploads before making them installable. The publish command waits for every package to become public, checking pending versions every 30 seconds, then proceeds to GitHub. Use `bun run release --verify` for a single availability and checksum check.
