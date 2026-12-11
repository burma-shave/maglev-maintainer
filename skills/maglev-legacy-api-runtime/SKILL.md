---
name: maglev-legacy-api-runtime
description: Start, inspect, or stop the pinned legacy Java OneBusAway API service using an isolated Docker Compose runtime.
---

# Legacy OBA API runtime

Manage service lifecycle only. Do not infer or initiate testing, analysis, comparison, or any other activity from a request to start or stop the service.

1. Call `maglev_workspace_context` before resolving runtime paths.
2. Use `maglev_api_runtime_start` with `implementation: "legacy"`. Do not supply `pr` or `workingDirectory`; this runtime uses the version pinned in the package's `assets/legacy-oba/VERSION`.
3. Dry-run is the default. Set `apply: true` only when the user explicitly requests starting the legacy API. Do not start services merely because another task might benefit from them.
4. Wait for successful completion and capture `version`, `sourcePath`, `baseUrl`, `apiKey`, and `ready`. Report these service details to the user. On authorized start, the tool resolves matching Java source through the shared checkout manager at `<maintainer-root>/runtimes/source/oba-<version>`, using a shallow clone of tag `v<version>` with verified repository-local group sharing. Existing caches are inspected without updates or configuration changes; creation failures stop build/start. Plans and status do not create source directories. The image retrieves Maven artifacts for the pinned version.
5. Use `maglev_api_runtime_status` with `implementation: "legacy"` to inspect readiness and container state. Even already-running services must pass the non-empty agencies readiness check.
6. On an explicit stop request, use `maglev_api_runtime_stop` with `implementation: "legacy", apply: true`. GTFS bundle and MySQL volumes are preserved by default. Only use `removeVolumes: true` after explicit permission to destroy those data; use `removeImages: true` only when image removal is requested.

## Preflight and stalled readiness

- Before applying start, inspect existing runtime status and request a start plan. Use the returned runtime directory to read `runtime.json` if present. Report the saved `gtfsUrl` and port: existing settings are reused, so a new start is not proof that the default feed or fresh data will be used. Flag loopback/private fixture URLs and confirm their availability and intended use before proceeding. Do not edit tool-owned runtime manifests.
- For a reused Java runtime, check available federation logs for the bundle's service range and compare it with the runtime's current date. An expired fixture bundle cannot become active merely by waiting. A successful image build and Tomcat startup do not establish that a transit bundle loaded.
- If requests time out or startup fails/is aborted, promptly inspect status, the returned build log, and application logs; do not blindly repeat the full 1800-second wait. Keep the user informed of the phase and blocker rather than silently waiting through repeated readiness failures.
- The useful application logs are `/opt/oba/logs/transit-data-federation-webapp.log` and `/opt/oba/logs/api-webapp.log` inside the app container. Resolve the container through the returned Compose project/file, not a hard-coded name. Logs may be copied to temporary files for reading. Inspect these in addition to Compose stdout, which may show successful Tomcat startup while transit data is unavailable.
- `No valid and active bundles found!` together with `Bundle is not ready or none is loaded` identifies a bundle-loading blocker. Check logged service dates, bundle discovery/configuration, and saved feed settings. Distinguish this from slow image builds, HTTP startup, and unrelated database warnings; do not attribute the failure to a warning without tracing its effect.
- Recovery must preserve existing bundle/database volumes unless the user explicitly authorizes their destruction. Propose a current-feed bundle in a separate configured maintainer root, or an explicitly requested historical fixture setup. Do not silently change the system clock, rewrite manifests, delete volumes, or assume passing a new `gtfsUrl` replaces persisted settings/data.
- Report the actual readiness result and supporting log evidence. A source inspection is not a live API test; do not report behavioral confirmation until an eligible trip has been queried successfully.

## Defaults and caveats

- Requires Docker Engine, Docker Compose v2, Git, network access, and enough disk/memory for Tomcat, MySQL, and the GTFS bundle build.
- Default base URL: `http://127.0.0.1:8080`; API key: `test`. Host MySQL is not exposed. Containers have no global fixed names.
- Default static feed is Sound Transit's KCM feed. Override `gtfsUrl` or `port` on first start. Realtime is not configured.
- The cached Java source matches the pinned release. This Docker image retrieves published Maven artifacts rather than compiling local Java edits.
- The first start can take many minutes. Default `timeoutSeconds` is 1800 for each build command and readiness wait.
- Readiness means a successful OBA envelope and non-empty agencies. Do not substitute `current-time` or assume a running Tomcat has loaded transit data.
- Saved feed/port settings are reused. For different settings use a separate configured maintainer root so the persisted GTFS bundle cannot silently mismatch the feed.
- Failures leave containers for inspection; report the build log and returned Compose log command. Do not automatically destroy volumes as recovery.
- Services persist after Pi exits; stop them only when requested.
