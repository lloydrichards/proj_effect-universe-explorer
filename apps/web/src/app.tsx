import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Cause, Option, String } from "effect";
import { catalogSummary } from "./catalog/client";
import { releaseSource } from "./catalog/protocol";

const formatNumber = new Intl.NumberFormat();

export default function App() {
  const result = useAtomValue(catalogSummary);
  const reload = useAtomRefresh(catalogSummary);
  const error =
    result._tag === "Failure"
      ? Cause.findErrorOption(result.cause)
      : Option.none();
  const summary = result._tag === "Success" ? result.value : undefined;
  const loading = result._tag === "Initial" || result.waiting;

  return (
    <main>
      <header>
        <h1>Effect Universe Explorer</h1>
        <p>Dependency topology across the indexed Effect ecosystem.</p>
      </header>

      <section aria-labelledby="catalog-heading" aria-busy={loading}>
        <div className="section-heading">
          <h2 id="catalog-heading">Release catalog</h2>
          <button type="button" disabled={loading} onClick={reload}>
            {result._tag === "Failure" ? "Retry" : "Reload"}
          </button>
        </div>
        {summary ? (
          <>
            <dl className="stats">
              <div>
                <dt>Indexed packages</dt>
                <dd>{formatNumber.format(summary.packages)}</dd>
              </div>
              <div>
                <dt>Retained releases</dt>
                <dd>{formatNumber.format(summary.releases)}</dd>
              </div>
              <div>
                <dt>Indexed dependency links</dt>
                <dd>{formatNumber.format(summary.links)}</dd>
              </div>
              <div>
                <dt>Connected groups</dt>
                <dd>{formatNumber.format(summary.connectedGroups)}</dd>
              </div>
              <div>
                <dt>Isolated packages</dt>
                <dd>{formatNumber.format(summary.isolatedPackages)}</dd>
              </div>
            </dl>
            <p>All retained releases · Indexed packages only</p>
            <p>
              Snapshot{" "}
              <time dateTime={summary.generatedAt}>
                {String.slice(summary.generatedAt, 0, 10)} UTC
              </time>
            </p>
          </>
        ) : null}
        {result._tag === "Failure" && !loading ? (
          <p role="alert">
            {Option.isSome(error) && error.value._tag === "CatalogError"
              ? error.value.message
              : "The catalog worker could not complete the request."}
          </p>
        ) : null}
        <p role="status">{loading ? "Loading release catalog…" : ""}</p>
        <a href={releaseSource}>View upstream release JSON</a>
      </section>
    </main>
  );
}
