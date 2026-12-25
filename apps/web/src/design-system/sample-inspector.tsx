import { Array as Arr, String as Str } from "effect";
import { useState } from "react";
import type { Dependency, DependencyKind } from "../catalog/protocol";
import { Button, GraphKey } from "./atoms";
import { InspectorHeading } from "./layout-parts";
import { groupSamples, type Projection } from "./sample-layout";
import type { SampleNode } from "./sample-graph";

const kindNames: Record<DependencyKind, string> = {
  runtime: "Runtime",
  "required-peer": "Required peer",
  "optional-peer": "Optional peer",
  "optional-runtime": "Optional runtime",
};

type Select = (id: number) => void;

function Neighbor({ item, select }: { item: Dependency; select: Select }) {
  const id = item.id;
  if (id === undefined)
    return (
      <span>
        <code>{item.name}</code> · Outside index
      </span>
    );
  return (
    <button type="button" onClick={() => select(id)}>
      <code>{item.name}</code>
    </button>
  );
}

function ReleaseRows({
  item,
  kind,
  select,
  expanded,
}: {
  item: Dependency;
  kind: "consumer" | "dependency";
  select: Select;
  expanded: boolean;
}) {
  const rows = Arr.map(item.declarations, (declaration, index) => (
    <div key={index} className="declaration">
      <GraphKey kind={kind}>
        {kind === "consumer" ? "Consumer" : "Dependency"}
      </GraphKey>
      <Neighbor item={item} select={select} />
      <span className="release">
        <span className="sr">Declaring release </span>v{declaration.version}
      </span>
      <span className="kind">{kindNames[declaration.kind]}</span>
      <code className="range">
        <span className="sr">Declared range </span>
        {declaration.range}
      </code>
      {declaration.sourcePackage && (
        <span className="pair">
          {declaration.sourcePackage} → {declaration.targetPackage}
        </span>
      )}
    </div>
  ));
  if (expanded || rows.length < 2) return rows;
  return (
    <>
      {rows[0]}
      <details className="release-history">
        <summary>
          {rows.length - 1} more{" "}
          {rows.length === 2 ? "declaration" : "declarations"} for {item.name}
        </summary>
        {Arr.drop(rows, 1)}
      </details>
    </>
  );
}

function Declarations({
  node,
  select,
  expanded,
  consumersFirst,
}: {
  node: SampleNode;
  select: Select;
  expanded: boolean;
  consumersFirst: boolean;
}) {
  const [limit, setLimit] = useState({ consumer: 12, dependency: 12 });
  const [failed, setFailed] = useState(false);
  const { members, releases, dependencies, consumers } = node.details;
  const incoming = {
    kind: "consumer",
    title: "Consumers",
    items: consumers,
  } as const;
  const outgoing = {
    kind: "dependency",
    title: "Dependencies",
    items: dependencies,
  } as const;
  const groups = consumersFirst ? [incoming, outgoing] : [outgoing, incoming];
  return (
    <>
      <div className="evidence-summary">
        {members && <>{members.length} packages · </>}
        {releases} retained {releases === 1 ? "release" : "releases"} ·{" "}
        {consumers.length + dependencies.length} links
      </div>
      {members && (
        <details className="members">
          <summary>Repository packages</summary>
          {Arr.map(members, (name) => (
            <code key={name}>{name}</code>
          ))}
        </details>
      )}
      {failed ? (
        <div className="sample-error">
          <p role="alert">Could not load sample release evidence.</p>
          <Button onClick={() => setFailed(false)}>Retry details</Button>
        </div>
      ) : (
        <>
          {expanded && (
            <div className="column-head" aria-hidden="true">
              <span>Relationship</span>
              <span>{members ? "Repository" : "Package"}</span>
              <span>Declaring release</span>
              <span>Kind</span>
              <span>Range</span>
            </div>
          )}
          {Arr.map(groups, ({ kind, title, items }) => (
            <section key={kind} aria-label={title}>
              <h3>
                <GraphKey kind={kind}>{title}</GraphKey>
                <span>{items.length}</span>
              </h3>
              {!items.length && (
                <p>No direct {Str.toLowerCase(title)} in this sample.</p>
              )}
              {Arr.map(Arr.take(items, limit[kind]), (item) => (
                <div className="link-record" key={item.name}>
                  <ReleaseRows
                    item={item}
                    kind={kind}
                    select={select}
                    expanded={expanded}
                  />
                </div>
              ))}
              {items.length > limit[kind] && (
                <Button
                  onClick={() =>
                    setLimit({ ...limit, [kind]: limit[kind] + 12 })
                  }
                >
                  Show more {Str.toLowerCase(title)}
                </Button>
              )}
            </section>
          ))}
          <Button className="test-failure" onClick={() => setFailed(true)}>
            Preview details failure
          </Button>
        </>
      )}
    </>
  );
}

function Candidates({
  projection,
  select,
}: {
  projection: Projection;
  select: Select;
}) {
  const [limit, setLimit] = useState(8);
  const bridges = projection.lens === "Bridges";
  const score = (node: SampleNode) =>
    bridges ? (node.impact?.detached ?? 0) : node.details.consumers.length;
  const ranked = Arr.filter(
    projection.graph.nodes,
    (node) => score(node) > 0,
  ).sort((a, b) => score(b) - score(a) || Str.localeCompare(a.name, b.name));
  return (
    <section className="sample-ranking">
      <h3>
        {bridges ? "Bridge candidates" : "Direct consumers"}{" "}
        <span>{ranked.length}</span>
      </h3>
      {Arr.map(Arr.take(ranked, limit), (node) => (
        <button
          type="button"
          key={node.id}
          aria-pressed={node === projection.selected}
          onClick={() => select(node.id)}
        >
          <code>{node.name}</code>
          <span>
            {score(node)} {bridges ? "separated" : "direct"}
          </span>
        </button>
      ))}
      {ranked.length > limit && (
        <Button onClick={() => setLimit(limit + 8)}>
          Show more candidates
        </Button>
      )}
    </section>
  );
}

function Groups({
  projection,
  onGroup,
  onLayout,
}: {
  projection: Projection;
  onGroup: (id: number) => void;
  onLayout: () => void;
}) {
  const { clusters, graph, selected } = projection;
  const groups = groupSamples(graph, clusters);
  const [limit, setLimit] = useState(8);
  return (
    <section className="sample-ranking">
      <h3>
        Dependency groups <span>{groups.length}</span>
      </h3>
      <button type="button" onClick={onLayout}>
        {clusters.projectOnly ? "Project links only" : "Full network"} ·{" "}
        {clusters.weighting === "weighted"
          ? "By dependency kind"
          : "Equal per pair"}{" "}
        · Edit
      </button>
      {Arr.map(Arr.take(groups, limit), (group) => (
        <button
          type="button"
          key={group.id}
          aria-pressed={clusters.group === group.id}
          onClick={() => onGroup(group.id)}
        >
          <code>{group.members[0]?.name}</code>
          <span>{group.members.length} nodes</span>
          <small>
            {group.internal} internal · {group.boundary} boundary pairs
            {selected && Arr.some(group.members, (node) => node === selected)
              ? " · Selected node"
              : ""}
          </small>
        </button>
      ))}
      {groups.length > limit && (
        <Button onClick={() => setLimit(limit + 8)}>Show more groups</Button>
      )}
    </section>
  );
}

export function SampleInspector({
  projection,
  expanded,
  onExpand,
  onHide,
  onCenter,
  onSelect,
  onGroup,
  onPreview,
  onMap,
  onLayout,
}: {
  projection: Projection;
  expanded: boolean;
  onExpand: () => void;
  onHide: () => void;
  onCenter: () => void;
  onSelect: Select;
  onGroup: (id: number) => void;
  onPreview: () => void;
  onMap: () => void;
  onLayout: () => void;
}) {
  const { selected, lens, preview } = projection;
  return (
    <div className="evidence surface">
      <InspectorHeading
        expanded={expanded}
        onExpand={onExpand}
        onHide={onHide}
        onCenter={selected ? onCenter : undefined}
      >
        {selected?.name ?? lens}
      </InspectorHeading>
      <div className="evidence-body" key={`${lens}-${selected?.name}`}>
        {lens === "Clusters" && (
          <Groups
            projection={projection}
            onGroup={onGroup}
            onLayout={onLayout}
          />
        )}
        {lens === "Bridges" && (
          <>
            {selected &&
              (selected.impact ? (
                <div className="bridge-preview">
                  <p>
                    {selected.impact.parts} pieces · {selected.impact.detached}{" "}
                    nodes outside the largest piece. Core links excluded.
                  </p>
                  <Button onClick={onPreview}>
                    {preview ? "Restore graph" : "Preview split"}
                  </Button>
                  {preview && <Button onClick={onMap}>View map</Button>}
                </div>
              ) : (
                <p>This node is not a bridge.</p>
              ))}
            <Candidates projection={projection} select={onSelect} />
          </>
        )}
        {lens === "Consumers" &&
          (!selected ? (
            <Candidates projection={projection} select={onSelect} />
          ) : (
            <p>
              {selected.details.consumers.length} direct consumers across
              retained releases.
            </p>
          ))}
        {selected && (
          <Declarations
            node={selected}
            select={onSelect}
            expanded={expanded}
            consumersFirst={lens === "Consumers"}
          />
        )}
        {!selected && lens === "Dependencies" && (
          <p>
            Search or select a node to inspect its dependencies and consumers.
          </p>
        )}
      </div>
    </div>
  );
}
