import { createContext, useContext, useState, type ReactNode } from "react";
import { ChoiceGroup } from "./atoms";
import { edgeStyles, type EdgeStyle } from "./edge-path";

const EdgeContext = createContext<
  [EdgeStyle, (style: EdgeStyle) => void] | null
>(null);

export function EdgeStyleProvider({ children }: { children: ReactNode }) {
  const state = useState<EdgeStyle>(edgeStyles[0]);
  return <EdgeContext value={state}>{children}</EdgeContext>;
}

export function useEdgeStyle() {
  const value = useContext(EdgeContext);
  if (!value) throw new Error("Missing EdgeStyleProvider");
  return value;
}

const icons = {
  Arc: "M1 14Q9 -4 23 6",
  Flow: "M1 14C14 14 10 2 23 2",
  Straight: "M1 14L23 2",
};

export function EdgeOptions() {
  const [style, setStyle] = useEdgeStyle();
  return (
    <ChoiceGroup
      label="Edge style"
      options={edgeStyles}
      value={style}
      onChange={setStyle}
      icon={(option) => (
        <svg
          width="24"
          height="16"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d={icons[option]} />
        </svg>
      )}
    />
  );
}
