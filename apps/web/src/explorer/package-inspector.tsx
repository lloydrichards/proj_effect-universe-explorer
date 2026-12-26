import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { Array as Arr, Option, String as Str } from "effect";
import { useRef, useState } from "react";
import { packageDetails } from "../catalog/client";
import { consumerArrowLimit } from "./map-paint";
import type {
  CatalogLayout,
  Declaration,
  Dependency,
  GraphScope,
  LayoutNode,
} from "../catalog/protocol";
import { ClusterPanel, type ClusterControls } from "./cluster-panel";
import { lensScore, type Lens } from "./lenses";

const kindLabel: Readonly<Record<Declaration["kind"], string>> = {
  runtime: "Runtime",
  "required-peer": "Required peer",
  "optional-peer": "Optional peer",
  "optional-runtime": "Optional runtime",
};

function DependencyRow({
  row,
  onSelect,
}: {
  row: Dependency;
  onSelect: (id: number) => void;
}) {
  const id = row.id;
  return (
    <li className="dependency-row">
      {id === undefined ? (
        <p className="dependency-name">
          {row.name} <small>Outside index</small>
        </p>
      ) : (
        <button
          className="dependency-name"
          type="button"
          onClick={() => onSelect(id)}
        >
          {row.name}
        </button>
      )}
      <details>
        <summary>
          {row.declarations.length}{" "}
          {row.declarations.length === 1 ? "declaration" : "declarations"}
        </summary>
        <table className="declarations">
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">Release</th>
              <th scope="col">Range</th>
            </tr>
          </thead>
          <tbody>
            {Arr.map(
              row.declarations,
              ({ version, range, kind, sourcePackage, targetPackage }) => (
                <tr
                  key={`${sourcePackage}:${targetPackage}:${version}:${kind}:${range}`}
                >
                  <td>
                    {kindLabel[kind]}
                    {sourcePackage && targetPackage ? (
                      <small className="declaration-pair">
                        {sourcePackage} → {targetPackage}
                      </small>
                    ) : null}
                  </td>
                  <td>
                    <code>{version}</code>
                  </td>
                  <td>
                    <code>{range}</code>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </details>
    </li>
  );
}

function DependencyList({
  title,
  rows,
  onSelect,
}: {
  title: string;
  rows: ReadonlyArray<Dependency>;
  onSelect: (id: number) => void;
}) {
  const [limit, setLimit] = useState(12);
  return (
    <section className="dependency-list" aria-label={title}>
      <h4>
        {title} <span className="list-count">{rows.length}</span>
      </h4>
      {rows.length > 0 ? (
        <ul>
          {Arr.map(Arr.take(rows, limit), (row) => (
            <DependencyRow key={row.name} row={row} onSelect={onSelect} />
          ))}
        </ul>
      ) : (
        <p className="muted">None in this snapshot.</p>
      )}
      {rows.length > limit ? (
        <button type="button" onClick={() => setLimit(limit + 12)}>
          Show more {Str.toLowerCase(title)}
        </button>
      ) : null}
    </section>
  );
}

function PackageEvidence({
  node,
  generatedAt,
  lens,
  scope,
  onSelect,
}: {
  node: LayoutNode;
  generatedAt: string;
  lens: Lens;
  scope: GraphScope;
  onSelect: (id: number) => void;
}) {
  const query = packageDetails(node.id, generatedAt, scope);
  const result = useAtomValue(query);
  const retry = useAtomRefresh(query);
  if (result._tag === "Initial" || result.waiting)
    return <p role="status">Loading release evidence…</p>;
  if (result._tag === "Failure")
    return (
      <>
        <p role="alert">Could not load package details.</p>
        <button type="button" onClick={retry}>
          Retry details
        </button>
      </>
    );
  const { releases, members, dependencies, consumers } = result.value;
  const outgoing = (
    <DependencyList
      key="outgoing"
      title="Dependencies"
      rows={dependencies}
      onSelect={onSelect}
    />
  );
  const incoming = (
    <DependencyList
      key="incoming"
      title={
        scope === "repositories"
          ? "Consuming repositories"
          : "Indexed consumers"
      }
      rows={consumers}
      onSelect={onSelect}
    />
  );
  let context = `${releases} retained ${releases === 1 ? "release" : "releases"}`;
  if (node.external)
    context = "Effect core · Incoming declarations from indexed packages";
  else if (members)
    context = `${members.length} ${members.length === 1 ? "package" : "packages"} · ${releases} retained releases`;
  return (
    <>
      <p className="muted">{context}</p>
      {members ? (
        <details>
          <summary>Repository packages</summary>
          <ul>
            {Arr.map(members, (name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {lens === "consumers" ? [incoming, outgoing] : [outgoing, incoming]}
    </>
  );
}

function CandidateList({
  nodes,
  lens,
  scope,
  selected,
  onSelect,
}: {
  nodes: ReadonlyArray<LayoutNode>;
  lens: "bridges" | "consumers";
  scope: GraphScope;
  selected?: number | undefined;
  onSelect: (id: number) => void;
}) {
  const [limit, setLimit] = useState(8);
  const candidates = Arr.filter(nodes, (node) => lensScore(node, lens) > 0);
  candidates.sort(
    (a, b) =>
      lensScore(b, lens) - lensScore(a, lens) ||
      Str.localeCompare(a.name, b.name),
  );
  const bridges = lens === "bridges";
  const repositories = scope === "repositories";
  const entity = repositories ? "repositories" : "packages";
  const title = bridges
    ? `Bridge ${entity}`
    : `${repositories ? "Repositories" : "Packages"} with consumers`;

  return (
    <section className="lens-candidates" aria-labelledby="candidates-heading">
      <h3 id="candidates-heading">
        {title} <span className="list-count">{candidates.length}</span>
      </h3>
      <p className="muted">
        {bridges
          ? `Ranked by ${entity} separated from the largest remaining piece. Links to Effect core are excluded.`
          : `Ranked by distinct direct consumers from ${scope === "repositories" ? "known repositories" : "indexed packages"}.`}
      </p>
      {candidates.length > 0 ? (
        <ol>
          {Arr.map(Arr.take(candidates, limit), (node) => (
            <li key={node.id}>
              <button
                type="button"
                aria-pressed={bridges ? node.id === selected : undefined}
                onClick={() => onSelect(node.id)}
              >
                <span>{node.name}</span>
                <span className="candidate-score">
                  {lensScore(node, lens)} {bridges ? "separated" : "consumers"}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">No candidates in this snapshot.</p>
      )}
      {candidates.length > limit ? (
        <button type="button" onClick={() => setLimit(limit + 8)}>
          Show more candidates
        </button>
      ) : null}
    </section>
  );
}

function LensEvidence({ node, lens }: { node: LayoutNode; lens: Lens }) {
  const entity = node.repository ? "repository" : "package";
  const entities = node.repository ? "repositories" : "packages";
  if (lens === "bridges") {
    if (!node.bridge)
      return (
        <p className="muted">
          Removing this {entity} creates no additional connected groups.
        </p>
      );
    const { parts, detached } = node.bridge;
    return (
      <p className="lens-evidence">
        Removing this {entity} would split its group into{" "}
        <strong>{parts} pieces</strong> and leave{" "}
        <strong>
          {detached} {detached === 1 ? entity : entities}
        </strong>{" "}
        outside the largest remaining piece.
      </p>
    );
  }
  if (lens === "consumers") {
    return (
      <p className="lens-evidence">
        <strong>
          {node.consumers} {node.repository ? "repository" : "indexed"}{" "}
          {node.consumers === 1 ? "consumer" : "consumers"}
        </strong>{" "}
        across all retained releases.
        {node.consumers > consumerArrowLimit
          ? " The map samples links. The list below includes all consumers."
          : null}
      </p>
    );
  }
  return null;
}

function SharedConsumers({
  peers,
  onSelect,
}: {
  peers: ReadonlyArray<{
    id: number;
    name: string;
    shared: number;
    similarity: number;
  }>;
  onSelect: (id: number) => void;
}) {
  if (peers.length === 0) return null;
  return (
    <section
      className="lens-candidates"
      aria-labelledby="shared-consumers-heading"
    >
      <h4 id="shared-consumers-heading">Shared consumer links</h4>
      <ol>
        {Arr.map(peers, ({ id, name, shared, similarity }) => (
          <li key={id}>
            <button type="button" onClick={() => onSelect(id)}>
              <span>{name}</span>
              <span className="candidate-score">
                {shared} shared · {Math.round(similarity * 100)}%
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PackageInspector({
  node,
  nodes,
  lens,
  generatedAt,
  scope,
  clusterControls,
  onSelect,
  bridgePreview,
  consumerLinks,
}: {
  node: LayoutNode | undefined;
  nodes: ReadonlyArray<LayoutNode>;
  lens: Lens;
  generatedAt: string;
  scope: GraphScope;
  clusterControls: ClusterControls;
  consumerLinks: CatalogLayout["consumerFamilies"]["links"];
  onSelect: (id: number) => void;
  bridgePreview?:
    | {
        active: boolean;
        status?: string | undefined;
        onToggle: () => void;
      }
    | undefined;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  function select(id: number) {
    onSelect(id);
    heading.current?.focus({ preventScroll: true });
    heading.current?.parentElement?.scrollTo({ top: 0 });
  }

  let content = (
    <p className="muted">
      Select or search for a{" "}
      {scope === "repositories" ? "repository" : "package"} to see its
      dependencies and consumers.
    </p>
  );
  if (node) {
    const peers =
      lens === "consumers"
        ? Arr.flatMap(
            Arr.take(
              Arr.filter(
                consumerLinks,
                ({ source, target }) =>
                  source === node.id || target === node.id,
              ).sort(
                (a, b) => b.shared - a.shared || b.similarity - a.similarity,
              ),
              6,
            ),
            ({ source, target, shared, similarity }) => {
              const id = source === node.id ? target : source;
              const candidate = Option.getOrUndefined(
                Arr.findFirst(nodes, (candidate) => candidate.id === id),
              );
              return candidate
                ? [{ id, name: candidate.name, shared, similarity }]
                : [];
            },
          )
        : [];
    content = (
      <>
        {lens !== "bridges" ? <LensEvidence node={node} lens={lens} /> : null}
        <SharedConsumers peers={peers} onSelect={select} />
        <PackageEvidence
          key={node.id}
          node={node}
          lens={lens}
          scope={scope}
          generatedAt={generatedAt}
          onSelect={select}
        />
      </>
    );
  } else if (lens === "consumers") {
    content = (
      <CandidateList
        key={lens}
        nodes={nodes}
        lens={lens}
        scope={scope}
        onSelect={select}
      />
    );
  }

  return (
    <aside
      className="inspector"
      id="package-inspector"
      aria-labelledby="inspector-heading"
    >
      <h2 id="inspector-heading" ref={heading} tabIndex={-1}>
        Package inspector
      </h2>
      {node ? <h3 aria-live="polite">{node.name}</h3> : null}
      {lens === "clusters" ? (
        <ClusterPanel {...clusterControls} node={node} />
      ) : null}
      {lens === "bridges" ? (
        <>
          {node ? <LensEvidence node={node} lens={lens} /> : null}
          {bridgePreview ? (
            <div className="bridge-preview">
              <button type="button" onClick={bridgePreview.onToggle}>
                {bridgePreview.active ? "Restore graph" : "Preview split"}
              </button>
              {bridgePreview.active ? (
                <a className="inspector-jump" href="#dependency-map">
                  View map ↑
                </a>
              ) : null}
              <p className="muted" role="status">
                {bridgePreview.status}
              </p>
            </div>
          ) : null}
          <CandidateList
            nodes={nodes}
            lens="bridges"
            scope={scope}
            selected={node?.id}
            onSelect={select}
          />
        </>
      ) : null}
      {lens === "dependencies" || lens === "consumers" || node ? content : null}
    </aside>
  );
}
