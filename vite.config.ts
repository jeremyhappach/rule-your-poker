import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { execSync } from "child_process";
import { componentTagger } from "lovable-tagger";
import { assertRun21AppTestEnvironment } from "./src/lib/run21/appTestEnvironment";
import { riverText } from "./dev/river-city-run/riverText";
import { run21LocalServer } from "./server/run21/plugin";
import { hillCountryImport } from "./dev/hill-country/admin";

function getGitShaShort(): string | null {
  try {
    const out = execSync("git rev-parse --short=12 HEAD").toString().trim();
    return /^[0-9a-f]{7,40}$/i.test(out) ? out : null;
  } catch {
    return null;
  }
}

function getGitShaFull(): string | null {
  // Prefer explicit env overrides from the deploy pipeline; fall back to
  // whatever `git` returns inside the build container.
  const fromEnv =
    process.env.LOVABLE_COMMIT_SHA ||
    process.env.COMMIT_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    null;
  if (fromEnv && /^[0-9a-f]{40}$/i.test(fromEnv)) return fromEnv;
  try {
    const out = execSync("git rev-parse HEAD").toString().trim();
    return /^[0-9a-f]{40}$/i.test(out) ? out : null;
  } catch {
    return null;
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const appTestEnv = loadEnv(mode, process.cwd(), 'VITE_');
  let branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch) {
    try { branch = execSync('git branch --show-current').toString().trim(); }
    catch { branch = ''; }
  }
  const run21AppTestLane = ['codex/run21-app-test', 'codex/run21-app-test-reconciled'].includes(branch) || appTestEnv.VITE_RUN21_APP_TEST_ENABLED === 'true';
  assertRun21AppTestEnvironment({
    lane: run21AppTestLane,
    enabled: appTestEnv.VITE_RUN21_APP_TEST_ENABLED,
    supabaseUrl: appTestEnv.VITE_SUPABASE_URL,
    projectRef: appTestEnv.VITE_SUPABASE_URL === 'https://xvhmbuppghwmwpwrkzao.supabase.co' ? 'xvhmbuppghwmwpwrkzao' : appTestEnv.VITE_RUN21_TEST_PROJECT_REF,
    deploymentEnvironment: process.env.VERCEL_ENV,
    productionAuthority: 'vercel',
  });
  const isProd = mode === "production";
  const fullSha = getGitShaFull();
  const shortSha = getGitShaShort();

  // Release-integrity guard: production builds MUST embed a real 40-char
  // commit SHA. No "dev" fallback, no empty string, no "unknown". If the
  // build environment cannot produce a SHA, fail loud — a bundle with no
  // build identity is unshippable per the diagnostic-only contract.
  if (isProd && !fullSha) {
    throw new Error(
      "[vite.config] Production build aborted: unable to resolve a 40-char " +
        "Git SHA. Set LOVABLE_COMMIT_SHA (or COMMIT_SHA / VERCEL_GIT_COMMIT_SHA / " +
        "GITHUB_SHA) in the build environment, or run inside a git checkout.",
    );
  }

  const effectiveFullSha = fullSha ?? "dev-no-git";
  const effectiveShortSha = shortSha ?? effectiveFullSha.slice(0, 12);
  const buildTimestamp = new Date().toISOString();
  const deploymentId =
    process.env.LOVABLE_DEPLOYMENT_ID ||
    process.env.DEPLOYMENT_ID ||
    "";

  return {
    // The interactive fixture is available on previews only, never production.
    build: process.env.VERCEL_ENV === 'preview' ? {rollupOptions:{input:{app:path.resolve(__dirname,'index.html'),chessInteraction:path.resolve(__dirname,'chess-preview/try.html')}}} : undefined,
    server: {
      host: run21AppTestLane ? "127.0.0.1" : "::",
      port: 8080,
    },
    define: {
      __RUN21_APP_TEST_LANE__: JSON.stringify(run21AppTestLane),
      // Legacy short hash kept for existing consumers (buildMeta, cribbage
      // scoring trace, etc). Now sourced from the same authoritative pipeline.
      __BUILD_HASH__: JSON.stringify(effectiveShortSha),
      __BUILD_TIMESTAMP__: JSON.stringify(buildTimestamp),
      // Full 40-char SHA — required for release-integrity reconciliation.
      __APP_BUILD_SHA__: JSON.stringify(effectiveFullSha),
      __APP_BUILD_TIMESTAMP__: JSON.stringify(buildTimestamp),
      __APP_DEPLOYMENT_ID__: JSON.stringify(deploymentId),
      // Phase 7: enable canonical neutral interstitial between dealer games.
      // Phase 5 shell-lift flag (VITE_CANONICAL_SHELL_LIFT) is intentionally
      // NOT set here so its existing rollback behavior remains intact.
      "import.meta.env.VITE_CANONICAL_SLOT_NEUTRAL": JSON.stringify("on"),
    },
    plugins: [
      react(),
      riverText(),
      run21LocalServer(loadEnv(mode, process.cwd(), '')),
      mode === "development" && hillCountryImport(loadEnv(mode, process.cwd(), 'VITE_')),
      mode === "development" && componentTagger(),
      {
        // Emits /build-manifest.json alongside the bundle so an already-open
        // client can independently detect a newer publication. Generated at
        // build time; served fresh (no-store fetch) — a stale cached bundle
        // cannot mask a newer manifest value.
        name: "emit-build-manifest",
        apply: "build",
        generateBundle(_options, bundle) {
          let entryBundleFilename = "";
          for (const [fileName, chunk] of Object.entries(bundle)) {
            const c = chunk as { type?: string; isEntry?: boolean; name?: string };
            if (c.type === "chunk" && c.isEntry && c.name !== "chessInteraction") {
              entryBundleFilename = fileName;
              break;
            }
          }
          const manifest = {
            buildId: effectiveFullSha,
            publishedAt: buildTimestamp,
            bundleFilename: entryBundleFilename,
            deploymentId,
          };
          this.emitFile({
            type: "asset",
            fileName: "build-manifest.json",
            source: JSON.stringify(manifest, null, 2),
          });
        },
      } satisfies Plugin,
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
