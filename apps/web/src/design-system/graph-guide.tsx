import { Array as Arr, Option } from "effect";
import { useEffect, useMemo, useState } from "react";
import { defaultForces } from "../explorer/force-motion";
import {
  Button,
  Checkbox,
  ChoiceGroup,
  Frame,
  GraphKey,
  Slider,
} from "./atoms";
import { Icon } from "./layout-parts";
import { SampleMap } from "./sample-map";
import { denseSample, samples, type Sample } from "./sample-graph";
import {
  directions,
  initialClusters,
  visibleEdges,
  type Direction,
  type Projection,
  edgeRole,
  type Link,
  type Role,
} from "./sample-layout";
import { EdgeOptions, useEdgeStyle } from "./edge-style";
import { edgePath } from "./edge-path";
import { EdgeMark, NodeMark } from "./graph-marks";
import { settleMs, useReducedMotion } from "./graph-motion";

const names = {
  runtime: "runtime",
  "required-peer": "required peer",
  "optional-runtime": "optional runtime",
  "optional-peer": "optional peer",
};

function Evidence({
  graph,
  links,
  edge,
  choose,
}: {
  graph: Sample;
  links: Array<Link>;
  edge: Link | undefined;
  choose: (edge: Link | undefined) => void;
}) {
  if (!edge)
    return (
      <div className="trace-strip" role="status">
        No links in this direction. Choose another package or show all links.
      </div>
    );
  const source = graph.nodes[edge.from];
  const target = graph.nodes[edge.to];
  const row =
    source &&
    Option.getOrUndefined(
      Arr.findFirst(source.details.dependencies, (d) => d.id === edge.to),
    );
  if (!source || !target || !row) return null;
  const index = Option.getOrElse(
    Arr.findFirstIndex(links, (l) => l === edge),
    () => 0,
  );
  function step(offset: number) {
    choose(links[(index + links.length + offset) % links.length]);
  }
  return (
    <div className="trace-strip">
      <div className="trace-step">
        <Button
          aria-label="Previous link"
          disabled={links.length < 2}
          onClick={() => step(-1)}
        >
          <Icon name="back" />
        </Button>
        <span>
          {index + 1} / {links.length}
        </span>
        <Button
          aria-label="Next link"
          disabled={links.length < 2}
          onClick={() => step(1)}
        >
          <Icon name="back" />
        </Button>
      </div>
      <div role="status" aria-atomic="true">
        <code>{source.name}</code> declares <code>{target.name}</code>
        <div className="trace-releases">
          {Arr.map(row.declarations, (d, i) => (
            <span key={i}>
              <code>v{d.version}</code> · {names[d.kind]} ·{" "}
              <code>{d.range}</code>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function GraphExample() {
  const [dense, setDense] = useState(window.location.hash === "#graph/dense");
  useEffect(() => {
    function openDenseExample() {
      if (window.location.hash === "#graph/dense") setDense(true);
    }
    window.addEventListener("hashchange", openDenseExample);
    return () => window.removeEventListener("hashchange", openDenseExample);
  }, []);
  const graph = useMemo(
    () => (dense ? denseSample() : samples.indexed),
    [dense],
  );
  const [id, setId] = useState(0);
  const [direction, setDirection] = useState<Direction>("All links");
  const [trace, setTrace] = useState<Link>();
  const [repulsion, setRepulsion] = useState(defaultForces.repulsion);
  const [instant, setInstant] = useState(false);
  const reduced = useReducedMotion();
  const selected = graph.nodes[id];
  const projection: Projection = {
    graph,
    lens: "Dependencies",
    selected,
    forces: { ...defaultForces, repulsion },
    clusters: initialClusters,
    preview: false,
  };
  const links = Arr.filter(
    visibleEdges(projection),
    (edge) => edgeRole(edge, id, direction) !== "context",
  );
  const edge = trace && Arr.contains(links, trace) ? trace : links[0];
  function select(next: number | undefined) {
    if (next === undefined) return;
    setId(next);
    setTrace(undefined);
  }
  return (
    <figure className="graph-example">
      <Frame>
        <div className="graph-toolbar">
          <label>
            Sample package
            <select
              value={id}
              onChange={(e) => select(Number(e.currentTarget.value))}
            >
              {Arr.map(graph.nodes, (node) => (
                <option key={node.id} value={node.id}>
                  {node.name}
                </option>
              ))}
            </select>
          </label>
          <Checkbox
            label="Dense sample"
            checked={dense}
            onChange={() => {
              setDense(!dense);
              select(id < samples.indexed.nodes.length ? id : 0);
            }}
          />
          <EdgeOptions />
          <ChoiceGroup
            label="Highlight direction"
            options={directions}
            value={direction}
            onChange={(value) => {
              setDirection(value);
              setTrace(undefined);
            }}
          />
        </div>
        <Evidence graph={graph} links={links} edge={edge} choose={setTrace} />
        <div className="demo-map">
          <SampleMap
            projection={projection}
            instant={instant}
            onSelect={select}
            trace={edge}
            onTrace={setTrace}
            direction={direction}
          />
          <div className="legend">
            <GraphKey kind="consumer">Consumer</GraphKey>
            <GraphKey kind="selected">Selected</GraphKey>
            <GraphKey kind="dependency">Dependency</GraphKey>
          </div>
        </div>
      </Frame>
      <figcaption>
        {graph.nodes.length} sample packages · {graph.edges.length} links. Point
        to an arrow or step through the links to read each declaration. Drag
        anywhere to pan.
      </figcaption>
      <div className="graph-tuning">
        <Slider
          label="Repulsion"
          min={10}
          max={100}
          value={repulsion}
          onChange={(e) => setRepulsion(e.currentTarget.valueAsNumber)}
        />
        <Button
          onClick={() =>
            setRepulsion(
              repulsion === defaultForces.repulsion
                ? 95
                : defaultForces.repulsion,
            )
          }
        >
          {repulsion === defaultForces.repulsion
            ? "Spread nodes"
            : "Reset spacing"}
        </Button>
        <Checkbox
          label={reduced ? "Reduced motion active" : "Instant layout"}
          checked={reduced || instant}
          disabled={reduced}
          onChange={(e) => setInstant(e.currentTarget.checked)}
        />
      </div>
    </figure>
  );
}

const nodeSpecs: ReadonlyArray<[Role, string, string]> = [
  [
    "context",
    "Context",
    "A neutral circle keeps the rest of the network in view.",
  ],
  ["consumer", "Consumer", "A mint diamond declares the selected package."],
  ["selected", "Selected", "A cyan ring marks the package under inspection."],
  [
    "dependency",
    "Dependency",
    "A violet square receives a declaration from the selection.",
  ],
];
const edgeSpecs: ReadonlyArray<[Role, string, string, boolean]> = [
  [
    "consumer",
    "Incoming",
    "Follow the mint arrow from the consumer to the selected package.",
    false,
  ],
  [
    "dependency",
    "Outgoing",
    "Follow the violet arrow from the selection to its dependency.",
    false,
  ],
  [
    "context",
    "Context",
    "A thin line preserves connectivity. Select an endpoint to reveal direction.",
    false,
  ],
  [
    "dependency",
    "Group boundary",
    "A dashed line crosses clusters. Direction still comes from the arrowhead.",
    true,
  ],
];

function MarkReference() {
  const [style] = useEdgeStyle();
  return (
    <>
      <section id="graph/nodes">
        <h2>Nodes</h2>
        <p>
          Shape shows a package’s role relative to the selection. Changing the
          selection reassigns roles in place.
        </p>
        <div className="node-specs">
          {Arr.map(nodeSpecs, ([role, title, copy]) => (
            <div key={role}>
              <svg
                width="88"
                height="88"
                viewBox="-44 -44 88 88"
                aria-hidden="true"
              >
                <NodeMark role={role} />
              </svg>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
        <div className="graph-rule">
          <h3>Additional evidence</h3>
          <div>
            <p>
              Label the selected package and its direct neighbors. In the dense
              sample, keep only the two names on the current link. Use the
              package menu to reach crowded nodes.
            </p>
            <p>
              In Bridges, a dotted ring marks a bridge. In Consumers, the number
              counts distinct direct consumers across retained releases. Read
              the exact evidence in the inspector.
            </p>
          </div>
        </div>
      </section>
      <section id="graph/edges">
        <h2>Edges</h2>
        <p>
          Every declaration runs from consumer to dependency. Multiple versions
          can share one arrow. Keep the release and range together in the text
          record.
        </p>
        <div className="edge-specs">
          {Arr.map(edgeSpecs, ([role, title, copy, boundary]) => (
            <div className="edge-spec" key={title}>
              <svg
                width="148"
                height="44"
                viewBox="-24 -22 148 44"
                aria-hidden="true"
              >
                <EdgeMark
                  role={role}
                  boundary={boundary}
                  path={edgePath(
                    style,
                    [0, 8],
                    [100, -8],
                    role === "dependency" ? 10 : 6,
                    role === "consumer" ? 10 : 6,
                  )}
                />
                <g transform="translate(0 8)">
                  <NodeMark
                    role={role === "dependency" ? "selected" : role}
                    compact
                  />
                </g>
                <g transform="translate(100 -8)">
                  <NodeMark
                    role={role === "consumer" ? "selected" : role}
                    compact
                  />
                </g>
              </svg>
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          ))}
        </div>
        <div className="graph-rule">
          <h3>Edge style</h3>
          <p>
            Flow uses S-curves to separate branches and keeps aligned links
            straight. Arc bows each link to one side so opposite declarations
            take separate paths. Straight connects the endpoints directly.
            Changing styles preserves the camera and the current declaration.
          </p>
        </div>
        <p>
          Hidden links to Effect core still pull on the layout. Selecting an
          endpoint reveals those direct links. Bridges excludes core links from
          the analysis.
        </p>
      </section>
    </>
  );
}

export function GraphGuide() {
  return (
    <main className="wrap graph-guide" id="graph">
      <div className="graph-intro">
        <h1>Graph style guide</h1>
        <a href="#layouts/floating">
          Open floating workspace <Icon name="back" />
        </a>
      </div>
      <p>
        Select a node in the D3 diagram. Arrows point from consumers to
        dependencies.
      </p>
      <GraphExample />
      <MarkReference />
      <section id="graph/interaction">
        <h2>Interaction</h2>
        <div className="graph-rule">
          <h3>Inspect a link</h3>
          <p>
            Point to a highlighted edge or tap it to read the declaring release.
            Use Previous link and Next link for the same evidence with a
            keyboard.
          </p>
        </div>
        <div className="graph-rule">
          <h3>Follow a package</h3>
          <p>
            Click a node or focus it and press Enter or Space. Use the package
            menu for offscreen nodes. The sample keeps one selection. In the
            workspace, Escape or empty space clears it.
          </p>
        </div>
        <div className="graph-rule">
          <h3>Move the camera</h3>
          <p>
            Drag from any node or empty space to pan. Focus the map and use
            arrow keys for 40 px steps. Scroll or pinch to zoom. Fit frames the
            network. Opening an inspector preserves the camera.
          </p>
        </div>
      </section>
      <section id="graph/motion">
        <h2>Motion</h2>
        <div className="graph-rule">
          <h3>Immediate</h3>
          <p>
            Keep positions fixed during selection and filtering. Pan and zoom
            follow the pointer directly. Never move a node toward the cursor.
          </p>
        </div>
        <div className="graph-rule">
          <h3>160 ms emphasis</h3>
          <p>
            Fade unrelated edges when isolating a direction. Keep the arrowhead
            attached to its line and the selected label readable.
          </p>
        </div>
        <div className="graph-rule">
          <h3>{settleMs} ms layout</h3>
          <p>
            Change repulsion to run a bounded force simulation. Ease into the
            settled positions and move connected edges in the same frame. A new
            change starts from the current frame.
          </p>
        </div>
        <div className="graph-rule">
          <h3>Reduced motion</h3>
          <p>
            Apply the final positions and emphasis immediately when the system
            requests reduced motion. Use Instant layout to compare the two
            spacing states without interpolation.
          </p>
        </div>
        <details>
          <summary>SVG and D3 implementation</summary>
          <pre>
            <code>{`// Start with fresh copies. D3 writes positions and link endpoints.
const simulation = forceSimulation(points).stop()
  .force("link", forceLink(springs).id(d => d.id))
  .force("charge", forceManyBody().strength(-12 * repulsion))
  .force("collide", forceCollide(54).iterations(2))
  .alphaDecay(0.08)

simulation.tick(90)`}</code>
          </pre>
          <p>
            The sample also uses X and Y anchors for a repeatable arrangement.
            Draw links first, then node groups. Apply the camera to positions so
            strokes, labels and hit areas stay in screen pixels.
          </p>
        </details>
      </section>
      <footer className="row">
        <a href="#top">Design system</a>
        <a href="#graph">Back to graph</a>
      </footer>
    </main>
  );
}
