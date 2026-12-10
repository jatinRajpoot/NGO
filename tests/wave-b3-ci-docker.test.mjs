import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Wave B3 regression tests: Dockerfile BuildKit cache mounts and
// deploy-cloud-run.yml quality gating, SHA-pinned actions, Buildx GHA caching,
// and Cloud Run cold-start tuning. Static file assertions only; no Docker,
// gcloud, or network access is required to run this test.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readRepo = (rel) => readFile(path.join(repoRoot, rel), 'utf8');

const dockerfile = await readRepo('Dockerfile');
const deployYml = await readRepo('.github/workflows/deploy-cloud-run.yml');
const qualityYml = await readRepo('.github/workflows/quality.yml');

function pinnedSha(yml, action) {
  const match = yml.match(new RegExp(`uses:\\s*${action.replaceAll('/', '\\/')}@([0-9a-f]{40})`));
  return match?.[1];
}

test('Dockerfile: BuildKit syntax directive and cache mounts', () => {
  const lines = dockerfile.split(/\r?\n/);
  assert.equal(lines[0], '# syntax=docker/dockerfile:1');
  assert.ok(
    dockerfile.includes('RUN --mount=type=cache,target=/root/.npm npm ci'),
    'npm ci must reuse the /root/.npm BuildKit cache mount'
  );
  assert.ok(
    dockerfile.includes('RUN --mount=type=cache,target=/app/.next/cache npm run build'),
    'npm run build must reuse the /app/.next/cache BuildKit cache mount'
  );
});

test('Dockerfile: node 22 slim, standalone output, non-root, port 8080, healthcheck', () => {
  assert.equal(dockerfile.match(/FROM node:22-bookworm-slim/g)?.length, 2, 'builder and runner both use node:22-bookworm-slim');
  assert.ok(dockerfile.includes('COPY package.json package-lock.json ./'));
  assert.ok(dockerfile.includes('npm ci --no-audit --no-fund'));
  assert.ok(dockerfile.includes('npm run build'));
  assert.ok(dockerfile.includes('COPY --from=builder /app/.next/standalone ./'), 'standalone output copied to runner');
  assert.ok(dockerfile.includes('COPY --from=builder /app/.next/static ./.next/static'));
  assert.ok(dockerfile.includes('COPY --from=builder /app/public ./public'));
  assert.ok(dockerfile.includes('ENV PORT=8080'));
  assert.ok(dockerfile.includes('EXPOSE 8080'));
  assert.ok(dockerfile.includes('USER node'), 'runner must drop to the non-root node user');
  assert.ok(!/^USER root$/m.test(dockerfile), 'runner must never run as root');
  const healthcheck = dockerfile.match(/^HEALTHCHECK.*$/m)?.[0] ?? '';
  assert.ok(healthcheck.includes('/api/health/'), 'healthcheck must probe /api/health/');
  assert.ok(dockerfile.includes('CMD ["node", "server.js"]'), 'standalone server is PID 1');
  assert.ok(/rm -rf[\s\S]*?\/usr\/local\/bin\/npm/.test(dockerfile), 'runner strips npm/npx to shrink attack surface');
});

test('deploy workflow: valid YAML structure (no tabs, expected jobs and top-level keys)', () => {
  assert.ok(!deployYml.includes('\t'), 'YAML must not contain tab characters');
  for (const key of ['name:', 'on:', 'permissions:', 'concurrency:', 'env:', 'jobs:']) {
    assert.ok(new RegExp(`^${key.replace(':', '')}:`, 'm').test(deployYml), `top-level ${key} present`);
  }
  assert.ok(/^ {2}quality:$/m.test(deployYml), 'quality job defined');
  assert.ok(/^ {2}deploy:$/m.test(deployYml), 'deploy job defined');
  assert.ok(deployYml.indexOf('\n  quality:') < deployYml.indexOf('\n  deploy:'), 'quality job is defined before deploy');
  for (const line of deployYml.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    assert.equal(indent % 2, 0, `indentation must be a multiple of 2: ${JSON.stringify(line)}`);
  }
});

test('deploy workflow: every action is pinned to a full commit SHA', () => {
  const usesLines = deployYml.split(/\r?\n/).filter((line) => line.includes('uses:'));
  assert.ok(usesLines.length >= 7, `expected checkout/setup-node/auth/gcloud/buildx/build-push uses lines, got ${usesLines.length}`);
  for (const line of usesLines) {
    assert.match(line, /uses:\s*[\w.-]+\/[\w.-]+@[0-9a-f]{40}\b/, `action must be SHA-pinned, not tag-pinned: ${line.trim()}`);
    assert.ok(!/@v\d/.test(line), `tag-only pinning is not allowed: ${line.trim()}`);
  }
});

test('deploy workflow: actions/checkout and actions/setup-node SHAs match quality.yml', () => {
  for (const action of ['actions/checkout', 'actions/setup-node']) {
    const fromQuality = pinnedSha(qualityYml, action);
    assert.ok(fromQuality, `${action} must be SHA-pinned in quality.yml to compare against`);
    assert.equal(pinnedSha(deployYml, action), fromQuality, `${action} SHA in deploy workflow must match quality.yml`);
  }
  // SHAs verified via `gh api repos/<owner>/<repo>/git/refs/tags/<tag>` (lightweight
  // tags pointing directly at commits) when this wave was implemented; never guess.
  assert.equal(pinnedSha(deployYml, 'google-github-actions/auth'), '7c6bc770dae815cd3e89ee6cdf493a5fab2cc093');
  assert.equal(pinnedSha(deployYml, 'google-github-actions/setup-gcloud'), 'aa5489c8933f4cc7a4f7d45035b3b1440c9c10db');
  assert.equal(pinnedSha(deployYml, 'docker/setup-buildx-action'), '8d2750c68a42422c14e847fe6c8ac0403b4cbd6f');
  assert.equal(pinnedSha(deployYml, 'docker/build-push-action'), '10e90e3645eae34f1e60eeb005ba3a3d33f178e8');
});

test('deploy workflow: quality gate runs the required commands before deploy', () => {
  assert.match(deployYml, /^ {4}needs:\s*quality$/m, 'deploy job must declare needs: quality');
  const qualitySection = deployYml.slice(deployYml.indexOf('\n  quality:'), deployYml.indexOf('\n  deploy:'));
  const required = [
    'npm ci',
    'npm run check',
    'npm run test:smoke',
    'npm run test:admin',
    'npm run test:storage',
  ];
  let cursor = -1;
  for (const command of required) {
    const at = qualitySection.indexOf(command);
    assert.ok(at > cursor, `quality job must run "${command}" in order (after previous step)`);
    cursor = at;
  }
  assert.ok(!qualitySection.includes('id-token: write'), 'quality job must not receive OIDC/Google credentials');
});

test('deploy workflow: Buildx with GHA layer cache pushed by SHA-tagged image', () => {
  assert.ok(pinnedSha(deployYml, 'docker/setup-buildx-action'), 'setup-buildx-action present and SHA-pinned');
  assert.ok(pinnedSha(deployYml, 'docker/build-push-action'), 'build-push-action present and SHA-pinned');
  assert.ok(deployYml.includes('cache-from: type=gha'), 'cache-from type=gha restores layers and BuildKit mounts cache');
  assert.ok(deployYml.includes('cache-to: type=gha,mode=max'), 'cache-to type=gha,mode=max persists layers and BuildKit mounts cache');
  assert.match(deployYml, /push:\s*true/, 'build-push-action pushes the image');
  assert.ok(
    deployYml.includes('${{ env.SERVICE }}:${{ github.sha }}'),
    'image is tagged with the commit SHA'
  );
  assert.ok(deployYml.includes('gcloud auth configure-docker'), 'Artifact Registry docker auth configured before push');
});

test('deploy workflow: Cloud Run production target preserved with cold-start tuning', () => {
  assert.ok(deployYml.includes('PROJECT_ID: aitryout-485605'));
  assert.ok(deployYml.includes('REGION: asia-south1'));
  assert.ok(deployYml.includes('SERVICE: gsdd-foundation'));
  assert.ok(deployYml.includes('workload_identity_provider: ${{ env.WIF_PROVIDER }}'), 'WIF auth preserved');
  assert.ok(deployYml.includes('id-token: write'), 'deploy job retains id-token: write for WIF');
  assert.ok(deployYml.includes('gcloud run deploy "$SERVICE"'));
  for (const flag of [
    '--project="$PROJECT_ID"',
    '--region="$REGION"',
    '--image="$IMAGE"',
    '--service-account="$RUNTIME_SERVICE_ACCOUNT"',
    '--port=8080',
    '--memory=512Mi',
    '--cpu=1',
    '--min-instances=0',
    '--max-instances=3',
    '--concurrency=40',
    '--timeout=60s',
    '--cpu-boost',
  ]) {
    assert.ok(deployYml.includes(flag), `deploy command must include ${flag}`);
  }
  assert.ok(!deployYml.includes('--no-cpu-boost'), '--no-cpu-boost must be replaced by --cpu-boost');
  assert.ok(!deployYml.includes('--concurrency=80'), '--concurrency=80 must be tuned down to 40');
});
