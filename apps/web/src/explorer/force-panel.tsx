import { Array as Arr } from "effect";
import { useId, useState } from "react";
import type { ClusterWeighting } from "../catalog/protocol";
import type { Lens } from "./lenses";
import type { ForceSettings } from "./force-motion";

const bridgeLayouts = [
  ["regions", "Region map"],
  ["map", "Dependency map"],
  ["spread", "Spread bridges"],
  ["bands", "Impact bands"],
] as const;

const bridgeProfiles = [
  ["graph", "Match graph"],
  ["equal", "Equal"],
  ["runtime", "Runtime first"],
  ["peers", "Peer first"],
] as const;

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <label className="force-slider" htmlFor={id}>
      <span>
        {label}{" "}
        <span className="force-value" aria-hidden="true">
          {value}
        </span>
      </span>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

export function ForcePanel({
  settings,
  onChange,
  lens,
  depth,
  groupCount,
  projectOnly,
  onDepth,
  weighting,
  onWeighting,
  split,
}: {
  settings: ForceSettings;
  onChange: (settings: ForceSettings) => void;
  lens: Lens;
  depth: number;
  groupCount: number;
  projectOnly: boolean;
  onDepth: (depth: number) => void;
  weighting: ClusterWeighting;
  onWeighting: (value: ClusterWeighting) => void;
  split: boolean;
}) {
  const bridges = lens === "bridges";
  const regions = bridges && settings.bridgeLayout === "regions" && !split;
  let coreLinksHint = "Hidden core links still pull on the layout";
  if (projectOnly) coreLinksHint = "Project links excludes Effect core";
  if (regions)
    coreLinksHint = "Show core connections without changing the region layout";
  const [expanded, setExpanded] = useState(
    () => !matchMedia("(max-width: 42rem)").matches,
  );
  return (
    <details
      className="force-panel"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>Layout controls</summary>
      {bridges ? (
        <div className="force-sliders bridge-controls">
          <label>
            Bridge layout
            <select
              value={settings.bridgeLayout}
              disabled={split}
              onChange={(event) => {
                const choice = bridgeLayouts[event.currentTarget.selectedIndex];
                if (choice) onChange({ ...settings, bridgeLayout: choice[0] });
              }}
            >
              {Arr.map(bridgeLayouts, ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {!regions ? (
            <>
              <label>
                Dependency springs
                <select
                  value={settings.bridgeSprings}
                  onChange={(event) => {
                    const choice =
                      bridgeProfiles[event.currentTarget.selectedIndex];
                    if (choice)
                      onChange({ ...settings, bridgeSprings: choice[0] });
                  }}
                >
                  {Arr.map(bridgeProfiles, ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <Slider
                label="Bridge spacing"
                value={settings.bridgeSpacing}
                min={0}
                max={100}
                step={4}
                disabled={split || settings.bridgeLayout === "map"}
                onChange={(bridgeSpacing) =>
                  onChange({ ...settings, bridgeSpacing })
                }
              />
              <Slider
                label="Link pull %"
                value={settings.linkPull}
                min={0}
                max={160}
                step={5}
                onChange={(linkPull) => onChange({ ...settings, linkPull })}
              />
              <Slider
                label="Repulsion"
                value={settings.repulsion}
                min={10}
                max={100}
                onChange={(repulsion) => onChange({ ...settings, repulsion })}
              />
            </>
          ) : null}
        </div>
      ) : null}
      {!bridges ? (
        <div className="force-sliders">
          <Slider
            label="Repulsion"
            value={settings.repulsion}
            min={10}
            max={100}
            onChange={(repulsion) => onChange({ ...settings, repulsion })}
          />

          <Slider
            label="Group spacing"
            value={settings.groupSpacing}
            min={0}
            max={120}
            step={4}
            disabled={lens !== "clusters" && !split}
            onChange={(groupSpacing) => onChange({ ...settings, groupSpacing })}
          />
          <Slider
            label={
              lens === "clusters"
                ? `Cluster depth · ${groupCount} groups`
                : "Cluster depth"
            }
            value={depth}
            min={0}
            max={5}
            disabled={lens !== "clusters"}
            onChange={onDepth}
          />
          <Slider
            label="Core pull %"
            value={settings.corePull}
            disabled={projectOnly}
            min={0}
            max={100}
            step={5}
            onChange={(corePull) => onChange({ ...settings, corePull })}
          />
        </div>
      ) : null}
      {bridges && split ? (
        <div className="force-sliders">
          <Slider
            label="Group spacing"
            value={settings.groupSpacing}
            min={0}
            max={120}
            step={4}
            onChange={(groupSpacing) => onChange({ ...settings, groupSpacing })}
          />
        </div>
      ) : null}
      <div className="force-toggles">
        {!regions ? (
          <label>
            <input
              type="checkbox"
              checked={settings.pinCore}
              onChange={(event) =>
                onChange({ ...settings, pinCore: event.currentTarget.checked })
              }
            />{" "}
            Pin Effect core
          </label>
        ) : null}
        {!bridges || regions ? (
          <>
            <label title={coreLinksHint}>
              <input
                type="checkbox"
                checked={!projectOnly && settings.showCoreLinks}
                disabled={projectOnly}
                onChange={(event) =>
                  onChange({
                    ...settings,
                    showCoreLinks: event.currentTarget.checked,
                  })
                }
              />{" "}
              Show core links
            </label>
            {!regions ? (
              <label>
                <input
                  type="checkbox"
                  checked={weighting === "weighted"}
                  onChange={(event) =>
                    onWeighting(
                      event.currentTarget.checked ? "weighted" : "equal",
                    )
                  }
                />{" "}
                Weight by dependency kind
              </label>
            ) : null}
          </>
        ) : null}
      </div>
    </details>
  );
}
