import { Array as Arr } from "effect";
import { useState } from "react";
import { ChoiceGroup, Frame, GraphKey } from "./atoms";
import { edgePath } from "./edge-path";
import { useEdgeStyle } from "./edge-style";
import { EdgeMark, NodeMark } from "./graph-marks";

const filters = ["All links", "Consumers", "Dependencies"] as const;
type Filter = (typeof filters)[number];

function Diagram({ filter, vertical }: { filter: Filter; vertical: boolean }) {
  const [style] = useEdgeStyle();
  const axis = vertical ? "y" : "x";
  const [x, y] = vertical ? [160, 208] : [480, 122];
  return (
    <svg
      className={vertical ? "vertical" : "horizontal"}
      aria-hidden="true"
      viewBox={vertical ? "0 0 320 416" : "0 0 960 244"}
      fill="none"
      stroke="currentColor"
    >
      <g transform={`translate(${x} ${y})`}>
        <g transform="scale(1.6)">
          <NodeMark role="selected" />
        </g>
        {Arr.map([-1, 1], (side) => {
          const incoming = side === -1;
          const names = incoming
            ? ["@demo/api", "@demo/cli"]
            : ["effect", "@demo/db"];
          const hidden = filter === (incoming ? "Dependencies" : "Consumers");
          return (
            <g
              key={side}
              className={incoming ? "incoming" : "outgoing"}
              opacity={hidden ? 0.14 : 1}
            >
              {Arr.map(names, (name, i) => {
                const offset = i === 0 ? -1 : 1;
                const dx = vertical ? offset * 86 : side * 285;
                const dy = vertical ? side * 148 : offset * 65;
                return (
                  <g key={name}>
                    <EdgeMark
                      role={incoming ? "consumer" : "dependency"}
                      path={
                        incoming
                          ? edgePath(style, [dx, dy], [0, 0], 8, 22, axis)
                          : edgePath(style, [0, 0], [dx, dy], 22, 8, axis)
                      }
                    />
                    <g transform={`translate(${dx} ${dy})`}>
                      <NodeMark role={incoming ? "consumer" : "dependency"} />
                      <text
                        x={vertical ? 0 : side * 26}
                        y={vertical ? side * 30 + 5 : 6}
                        textAnchor={vertical ? "middle" : undefined}
                        style={
                          vertical
                            ? {}
                            : { textAnchor: incoming ? "end" : "start" }
                        }
                      >
                        {name}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          );
        })}
        <text
          x={vertical ? 32 : 0}
          y={vertical ? 5 : 46}
          textAnchor={vertical ? "start" : "middle"}
          className="selected-name"
        >
          @demo/store
        </text>
      </g>
    </svg>
  );
}

export function Relationship() {
  const [filter, setFilter] = useState<Filter>("All links");
  return (
    <figure className="relationship">
      <Frame>
        <div className="row">
          <h2>Link direction</h2>
          <ChoiceGroup
            label="Show relationships"
            options={filters}
            value={filter}
            onChange={setFilter}
          />
        </div>
        <div className="plot">
          <Diagram filter={filter} vertical={false} />
          <Diagram filter={filter} vertical />
        </div>
        <div className="legend">
          <GraphKey kind="consumer">Consumer</GraphKey>
          <GraphKey kind="selected">Selected package</GraphKey>
          <GraphKey kind="dependency">Dependency</GraphKey>
        </div>
      </Frame>
      <figcaption aria-live="polite">
        Sample data.{" "}
        {filter !== "Dependencies" && (
          <>
            Both <code>@demo/api</code> and <code>@demo/cli</code> depend on{" "}
            <code>@demo/store</code>.{" "}
          </>
        )}
        {filter !== "Consumers" && (
          <>
            <code>@demo/store</code> declares <code>effect</code> and{" "}
            <code>@demo/db</code>.
          </>
        )}
      </figcaption>
    </figure>
  );
}
