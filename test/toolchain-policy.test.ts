import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const repositoryRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));

const requireFromRoot = createRequire(resolve(repositoryRoot, 'package.json'));

interface GlobMatcher {
  match(path: string, partial?: boolean): boolean;
}

interface MinimatchApi {
  minimatch(path: string, pattern: string, options: { dot: boolean }): boolean;
  Minimatch: new (pattern: string, options: Record<string, unknown>) => GlobMatcher;
}

function minimatchConsumers(): NodeRequire[] {
  const eslint = createRequire(requireFromRoot.resolve('eslint'));
  const typescriptEslint = createRequire(requireFromRoot.resolve('typescript-eslint'));
  return [
    eslint,
    createRequire(eslint.resolve('@eslint/config-array')),
    createRequire(typescriptEslint.resolve('@typescript-eslint/typescript-estree')),
  ];
}

describe('qualified Minimatch consumer overrides', () => {
  it('resolves the fixed version at every actual consumer edge', () => {
    for (const consumer of minimatchConsumers()) {
      const manifest = consumer('minimatch/package.json') as { version: string };
      expect(manifest.version).toBe('11.0.18');
    }
  });

  it('preserves file selection, ignores and partial directory traversal', () => {
    const cases = [
      ['apps/web/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}', 'apps/web/src/main.jsx', true],
      ['apps/web/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}', 'apps/api/src/main.ts', false],
      ['**/dist/**', 'packages/config/dist/index.js', true],
      ['**/dist/**', 'packages/config/src/index.ts', false],
      ['**/*.{ts,tsx,mts,cts}', '.hidden.ts', true],
      ['**/!(private)/*.ts', 'src/private/main.ts', false],
      ['**/!(private)/*.ts', 'src/public/main.ts', true],
    ] as const;
    for (const consumer of minimatchConsumers()) {
      const api = consumer('minimatch') as MinimatchApi;
      for (const [pattern, path, expected] of cases) {
        expect(api.minimatch(path, pattern, { dot: true }), `${pattern}: ${path}`).toBe(expected);
        expect(new api.Minimatch(pattern, { dot: true, optimizationLevel: 2 }).match(path)).toBe(
          expected,
        );
      }
      const matcher = new api.Minimatch('apps/web/**/*.ts', { dot: true });
      expect(matcher.match('apps/web/src', true)).toBe(true);
      expect(matcher.match('apps/api/src', true)).toBe(false);
      expect(matcher.match('apps/web/src')).toBe(false);
    }
  });

  it('keeps actual ESLint client restrictions effective across JS and TS', async () => {
    const { ESLint } = await import('eslint');
    const eslint = new ESLint({ cwd: repositoryRoot });
    for (const extension of ['ts', 'jsx', 'mjs']) {
      const results = await eslint.lintText("import '@prisma/client';\n", {
        filePath: `apps/web/src/minimatch-proof.${extension}`,
      });
      expect(
        results.flatMap((result) => result.messages).map((message) => message.ruleId),
      ).toContain('no-restricted-imports');
    }
    expect(await eslint.isPathIgnored('packages/config/dist/index.js')).toBe(true);
    expect(await eslint.isPathIgnored('apps/web/src/minimatch-proof.ts')).toBe(false);
  });

  it('rejects glob amplification within a bounded subprocess', () => {
    // Never run the vulnerable baseline on this input. A regression must fail
    // within a memory/time budget rather than exhausting the CI runner.
    const script = `
      const { Minimatch } = require(process.argv[1]);
      try {
        new Minimatch('**/../a/b/'.repeat(30) + 'x', { optimizationLevel: 2 });
        process.exitCode = 1;
      } catch (error) {
        if (!(error instanceof RangeError) || !error.message.includes('too many patterns')) {
          throw error;
        }
        process.stdout.write('bounded');
      }
    `;
    for (const consumer of minimatchConsumers()) {
      expect(
        execFileSync(
          process.execPath,
          [
            '--max-old-space-size=128',
            '--input-type=commonjs',
            '-e',
            script,
            consumer.resolve('minimatch'),
          ],
          { encoding: 'utf8', timeout: 2000 },
        ),
      ).toBe('bounded');
    }
  });
});

const dockerfiles = ['containers/backend.Dockerfile', 'containers/web.Dockerfile'] as const;

const policySettings = [
  'engineStrict',
  'ignoreScripts',
  'saveExact',
  'strictPeerDependencies',
] as const;

function read(relativePath: string): string {
  return readFileSync(resolve(repositoryRoot, relativePath), 'utf8');
}

/**
 * Paths matching `pathspec` that git currently tracks.
 *
 * An ignore rule alone proves nothing about a file that was committed before
 * the rule existed — git keeps tracking it. Only the index answers that.
 */
function trackedPaths(pathspec: string): string[] {
  const output = execFileSync('git', ['ls-files', '--', pathspec], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  });
  return output.split('\n').filter((line) => line.length > 0);
}

/** Non-empty, non-comment lines of an ignore file. */
function ignorePatterns(relativePath: string): string[] {
  return read(relativePath)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

const pinnedNodeVersion = read('.node-version').trim();

interface RootManifest {
  devDependencies?: Record<string, string>;
  engines?: Record<string, string>;
  packageManager?: string;
}

function readRootManifest(): RootManifest {
  return JSON.parse(read('package.json')) as RootManifest;
}

/**
 * The version of a package as actually resolved into `node_modules`.
 *
 * The manifest states an intent; the lockfile and the installed tree state the
 * fact. Only the latter answers what a run would really use.
 */
function installedVersion(packageName: string): string | undefined {
  const manifest = JSON.parse(read(`node_modules/${packageName}/package.json`)) as {
    version?: string;
  };
  return manifest.version;
}

/** `24.21.0` and `24.13.3` share the major `24`. */
function major(version: string): string {
  return version.split('.')[0] ?? version;
}

/** Every place that activates pnpm through corepack. */
const corepackSources = [
  'containers/backend.Dockerfile',
  'containers/web.Dockerfile',
  '.github/workflows/quality.yml',
] as const;

/**
 * Guards the installation policy and the pinned Node version.
 *
 * These assertions read files only and need no Docker daemon, so they run in
 * `pnpm check` and in the `repository` CI job rather than only in the container
 * job. A drift is therefore visible before an image is ever built.
 *
 * They close two regressions found on 2026-08-16:
 *
 * 1. The whole installation policy lived in `.npmrc`, where pnpm 11 ignores it.
 *    pnpm reads only auth and registry settings from that file. Measured: a
 *    lifecycle script still executed with `ignore-scripts=true` set, and an
 *    `engines.node` mismatch produced `[WARN] Unsupported engine` and exit
 *    code 0. `.npmrc` is now gitignored, as the vendor requires for an auth
 *    file, so the policy has exactly one home.
 * 2. A base image bump to a different Node patch level passed every check for
 *    the same reason, leaving the container on a Node version that no other
 *    file in the repository declared.
 */
describe('installation policy', () => {
  it('declares every policy value where pnpm actually reads it', () => {
    const workspace = read('pnpm-workspace.yaml');
    for (const setting of policySettings) {
      expect(workspace, setting).toMatch(new RegExp(`^${setting}: true$`, 'mu'));
    }
  });

  it('keeps .npmrc out of version control and out of the build context', () => {
    // Under pnpm 11 `.npmrc` is an auth and registry file; the vendor requires
    // it to be gitignored. A policy line placed there would be inert anyway,
    // so the invariant worth enforcing is that credentials cannot be committed
    // or shipped into a build context by accident.
    //
    // The index is checked as well as the ignore rules: git keeps tracking a
    // file that was committed before its ignore rule existed, so the rules on
    // their own would not carry the claim this test makes.
    expect(trackedPaths('.npmrc'), '.npmrc liegt im Git-Index').toEqual([]);
    expect(ignorePatterns('.gitignore'), '.gitignore').toContain('.npmrc');
    expect(ignorePatterns('.dockerignore'), '.dockerignore').toContain('.npmrc');
  });

  it('carries the policy into both container builds', () => {
    for (const dockerfile of dockerfiles) {
      const lines = read(dockerfile).split('\n');
      const copyIndex = lines.findIndex(
        (line) => line.startsWith('COPY ') && line.split(/\s+/u).includes('pnpm-workspace.yaml'),
      );
      const installIndex = lines.findIndex((line) => /^RUN\s+pnpm install\b/u.test(line));

      expect(installIndex, `${dockerfile}: kein 'RUN pnpm install' gefunden`).toBeGreaterThan(-1);
      expect(copyIndex, `${dockerfile}: 'pnpm-workspace.yaml' wird nicht kopiert`).toBeGreaterThan(
        -1,
      );
      expect(
        copyIndex,
        `${dockerfile}: 'pnpm-workspace.yaml' wird erst nach der Installation kopiert`,
      ).toBeLessThan(installIndex);
    }
  });
});

/**
 * Every place that has to run the identical Node build.
 *
 * `engineStrict` does not produce this equality. It hardens `engines.node`
 * against the *running* interpreter at install time and cannot see
 * `.node-version` or a Dockerfile at all. Keeping the declarations in sync is
 * what these assertions do, and only together do the two mechanisms make the
 * pin real.
 */
describe('pinned Node version', () => {
  it('names one concrete version rather than a range', () => {
    expect(pinnedNodeVersion).toMatch(/^\d+\.\d+\.\d+$/u);
  });

  it('declares the supported line anchored at that version', () => {
    // `engines.node` states which runtimes are *supported*; `.node-version` and
    // the Dockerfile bases state which one is actually used. Keeping the two
    // apart is not cosmetic: an exact `engines.node` also applies to foreign
    // environments that bring their own Node, and it broke Dependabot's npm
    // updater, whose container runs a different patch level.
    //
    // The caret keeps the range anchored at the pinned version, so raising
    // `.node-version` still forces this entry to move with it. What no longer
    // fails is a foreign tool one patch level ahead within the same line.
    expect(readRootManifest().engines?.node).toBe(`^${pinnedNodeVersion}`);
  });

  it('builds every Node stage on exactly that version', () => {
    for (const dockerfile of dockerfiles) {
      const tags = [...read(dockerfile).matchAll(/^FROM\s+node:([^\s@]+)/gmu)]
        .map((match) => match[1])
        .filter((tag): tag is string => tag !== undefined);

      expect(tags.length, `${dockerfile}: keine Node-Basisstufe gefunden`).toBeGreaterThan(0);
      for (const tag of tags) {
        // `24.21.0-bookworm-slim` traegt die Version vor der Variante.
        expect(tag.split('-')[0], `${dockerfile}: ${tag}`).toBe(pinnedNodeVersion);
      }
    }
  });

  it('types the runtime against the same Node major', () => {
    // `@types/node` follows Node's major line only. Its minor and patch levels
    // are DefinitelyTyped's own and never match the runtime, so demanding full
    // equality here would be wrong and permanently red. The major is the part
    // that decides which APIs are declared, and `.github/dependabot.yml` keeps
    // it in line by ignoring major updates for this package.
    const declared = readRootManifest().devDependencies?.['@types/node'];
    expect(declared, '@types/node fehlt in den devDependencies').toBeDefined();
    expect(major(declared ?? ''), `@types/node ${declared ?? ''}`).toBe(major(pinnedNodeVersion));
  });
});

/**
 * The pnpm half of the same problem.
 *
 * Unlike the Node side, `engines.pnpm` needs no `engineStrict`: pnpm rejects an
 * unsatisfiable pnpm range on its own. Measured — with the switch removed, an
 * unsatisfiable `engines.pnpm` still aborts while an unsatisfiable
 * `engines.node` only warns. The abort text is `bad pnpm and/or Node.js
 * version` either way and does not reveal which rule fired.
 *
 * What neither mechanism sees is the version corepack actually activates, and
 * that is what the assertions below cover.
 */
describe('pinned pnpm version', () => {
  const manifest = readRootManifest();
  const pinnedPnpmVersion = manifest.packageManager?.replace(/^pnpm@/u, '') ?? '';

  it('names one concrete version in packageManager', () => {
    expect(pinnedPnpmVersion).toMatch(/^\d+\.\d+\.\d+$/u);
  });

  it('requires that exact version through an exact engines entry', () => {
    expect(manifest.engines?.pnpm).toBe(pinnedPnpmVersion);
  });

  it('activates exactly that version wherever corepack prepares pnpm', () => {
    for (const source of corepackSources) {
      const versions = [...read(source).matchAll(/corepack prepare pnpm@(\S+)\s/gu)]
        .map((match) => match[1])
        .filter((version): version is string => version !== undefined);

      expect(versions.length, `${source}: kein 'corepack prepare pnpm@'`).toBeGreaterThan(0);
      for (const version of versions) {
        expect(version, source).toBe(pinnedPnpmVersion);
      }
    }
  });
});

/**
 * The Chromium runtime used by the browser smoke.
 *
 * Playwright downloads no browser during installation — measured for 1.62.1
 * with npm and lifecycle scripts fully enabled, which produced an empty browser
 * cache. The binary therefore has to come from somewhere explicit, and the only
 * two options are `playwright install`, which fetches from a CDN pinned by
 * nothing but a version string, or a digest-pinned image. This repository pins
 * every other external artefact by digest, so it does the same here.
 *
 * The digest belongs to the multi-architecture index rather than to one
 * platform manifest: it pins immutably while still resolving on amd64 and
 * arm64. A platform digest would fail on the respective other architecture.
 */
describe('pinned browser runtime', () => {
  const declared = JSON.parse(read('containers/browser-runtime.json')) as {
    image?: string;
    runtimeImage?: string;
  };
  const image = declared.image ?? '';

  it('uses the pinned manufacturer source without inheriting its deleted layers', () => {
    const dockerfile = read('containers/browser.Dockerfile');
    expect(dockerfile).toContain(`FROM ${image} AS prepared`);
    const runtime = dockerfile.split('FROM scratch AS runtime\n')[1];
    expect(runtime, 'separate runtime with no manufacturer layer ancestry').toBeDefined();
    expect(runtime).toContain('COPY --from=prepared / /');
    expect(runtime).toContain('PLAYWRIGHT_BROWSERS_PATH=/ms-playwright');
    expect(runtime).toContain('USER 1000:1000');
    expect(runtime).not.toMatch(/^RUN\s/gmu);
    expect(dockerfile).toContain('apt=2.8.4ubuntu0.1 libapt-pkg6.0t64=2.8.4ubuntu0.1');
    expect(dockerfile).toContain('libpcre2-8-0=10.42-4ubuntu2.2');
    expect(dockerfile).toContain('/usr/lib/node_modules /usr/local/lib/node_modules');
    const prepared = dockerfile.split('FROM scratch AS runtime')[0] ?? '';
    const purge = prepared.split('apt-get purge --yes')[1]?.split('&&')[0] ?? '';
    expect(purge.replaceAll('\\', '').trim().split(/\s+/u)).toEqual([
      'gstreamer1.0-plugins-bad',
      'libgstreamer-plugins-bad1.0-0',
      'gstreamer1.0-libav',
      'libavcodec60',
      'libavfilter9',
      'libavformat60',
      'libavutil58',
      'libpostproc57',
      'libswresample4',
      'libswscale7',
    ]);
    expect(prepared).toContain('&& apt-get check');
    expect(dockerfile).not.toMatch(
      /playwright install|--allow-unauthenticated|--allow-downgrades/u,
    );
  });

  it('declares a fully formed image reference', () => {
    // The whole shape is fixed, not just its parts: registry, repository,
    // `v<semver>` tag, the `-noble` variant this repository has verified, and a
    // digest. Anything else is a different artefact and has to be decided, not
    // slipped in.
    expect(image).toMatch(
      /^mcr\.microsoft\.com\/playwright:v\d+\.\d+\.\d+-noble@sha256:[a-f\d]{64}$/u,
    );
  });

  it('pins that reference by sha256 digest', () => {
    expect(image).toMatch(/@sha256:[a-f\d]{64}$/u);
  });

  it('never resolves through a floating tag', () => {
    expect(image).not.toMatch(/(?:^|:)latest(?:@|$)/u);
  });

  it('names the expected registry', () => {
    // A silent registry swap would keep the digest syntax intact while
    // changing who supplies the binary.
    expect(image.startsWith('mcr.microsoft.com/playwright:'), image).toBe(true);
  });

  it('is referenced identically wherever the image is named', () => {
    expect(declared.runtimeImage).toBe('sosebama-browser:dev');
    expect(read('containers/browser.Dockerfile')).toContain(`FROM ${image} AS prepared`);
    // Scan and execution bind to the built image ID, never the upstream image.
    const workflow = read('.github/workflows/quality.yml');
    const referenced = [...workflow.matchAll(/image-ref:\s*(.+)/gu)]
      .map((match) => match[1])
      .filter((reference): reference is string => reference !== undefined);

    expect(
      referenced.filter((reference) => reference === '${{ steps.browser-image.outputs.id }}'),
    ).toHaveLength(3);
    expect(workflow).not.toContain('image-ref: mcr.microsoft.com/playwright:');
    expect(workflow).toContain("docker image inspect sosebama-browser:dev --format '{{.Id}}'");
    expect(workflow).toContain('SOSEBAMA_BROWSER_IMAGE_ID: ${{ steps.browser-image.outputs.id }}');
    expect(workflow).toMatch(/scanners: secret\s+exit-code: '1'/u);
    expect(workflow).toMatch(/scanners: vuln\s+exit-code: '1'/u);
    const helper = read('tools/check-dev-containers.mjs');
    expect(helper).toContain('image = inspected.Id;');
    expect(helper).toContain("'--pull',\n        'never',");
    expect(helper).toContain("declared.runtimeImage !== 'sosebama-browser:dev'");
    expect(helper).toContain("['io.sosebama.browser-recipe'] !== declared.recipeDigest");
  });

  it('carries the same version as the installed @playwright/test', () => {
    // Both the declaration and the resolved installation are compared. The
    // manifest alone would leave a lockfile drift invisible, which is exactly
    // what this assertion claims to catch.
    const tag = /:v([^-@]+)-/u.exec(image)?.[1];
    const declared = readRootManifest().devDependencies?.['@playwright/test'];
    const installed = installedVersion('@playwright/test');

    expect(tag, `keine Version im Tag: ${image}`).toBeDefined();
    expect(declared, '@playwright/test fehlt in den devDependencies').toBeDefined();
    expect(installed, '@playwright/test ist nicht installiert').toBeDefined();

    expect(installed, `Image ${image} gegen installiertes @playwright/test`).toBe(tag);
    expect(declared, 'Manifest gegen installierte Version').toBe(installed);
  });
});
