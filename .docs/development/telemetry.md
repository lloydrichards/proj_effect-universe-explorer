# Browser worker telemetry

The catalog worker instruments download, decode and graph computation with Effect spans. It records structured load logs and increments `explorer.catalog.loads` with a bounded success or failure label. Effect OTLP exports traces, metrics and logs when `VITE_OTLP_URL` is set. The default build sends no telemetry.

## Local Grafana

With Docker Compose available, start the collector and the app from the workspace root.

```sh
bun run telemetry:up
VITE_OTLP_URL=/otlp bun run dev
```

The Vite proxy forwards `/otlp/v1/*` to the loopback OTLP/HTTP receiver. Open the app, check that a catalog snapshot appears, and allow up to ten seconds for the export interval. In [Grafana Explore](http://127.0.0.1:3300/explore), use Tempo, Prometheus and Loki to find data from `effect-universe-explorer-worker`.

```sh
bun run telemetry:down
```

The static site can export to a public HTTPS OTLP/HTTP base URL or a same-origin collector route provided by the host. Set `VITE_OTLP_URL` before building. Cross-origin receivers need CORS and the site's content security policy must allow the endpoint. Vite build variables are public. Keep collector credentials on the receiving infrastructure. [OpenTelemetry browser exporters](https://opentelemetry.io/docs/languages/js/exporters/)
