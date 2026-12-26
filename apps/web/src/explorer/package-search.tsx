import { Array as Arr, String as Str } from "effect";
import { useRef, useState } from "react";
import type { LayoutNode } from "../catalog/protocol";

function matchRank(name: string, input: string) {
  if (name === input) return 0;
  if (Str.startsWith(name, input)) return 1;
  if (Arr.some(Str.split(name, /[/_-]/), (part) => Str.startsWith(part, input)))
    return 2;
  return Str.includes(name, input) ? 3 : Infinity;
}

function searchPackages(nodes: ReadonlyArray<LayoutNode>, input: string) {
  if (input === "") return [];
  const matches = Arr.map(nodes, (node) => ({
    node,
    rank: matchRank(Str.toLowerCase(node.name), input),
  }));
  return Arr.filter(matches, (match) => Number.isFinite(match.rank)).sort(
    (a, b) => a.rank - b.rank || Str.localeCompare(a.node.name, b.node.name),
  );
}

type Props = {
  nodes: ReadonlyArray<LayoutNode>;
  repositories: boolean;
  onSelect: (id: number) => void;
};

export function PackageSearch({ nodes, repositories, onSelect }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const query = Str.toLowerCase(Str.trim(text));
  const matches = open ? searchPackages(nodes, query) : [];
  const results = open && query !== "";
  const count = matches.length;
  let status = `${count} ${count === 1 ? "match" : "matches"}`;
  if (count === 0)
    status = repositories ? "No matching repositories" : "No matching packages";
  else if (count > 8) status = `Showing 8 of ${count} matches`;

  function choose(id: number) {
    setText("");
    setOpen(false);
    onSelect(id);
    input.current?.focus({ preventScroll: true });
  }

  return (
    <search
      className="package-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <form
        action=""
        onSubmit={(event) => {
          event.preventDefault();
          const match = matches[0];
          if (match) choose(match.node.id);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !results) return;
          event.stopPropagation();
          event.preventDefault();
          input.current?.focus({ preventScroll: true });
          setOpen(false);
        }}
      >
        <label htmlFor="package-query">
          {repositories ? "Find a repository" : "Find a package"}
        </label>
        <input
          ref={input}
          id="package-query"
          type="search"
          name="package"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={
            repositories
              ? "e.g. effect-ts/effect"
              : "e.g. @effect-messaging/nats"
          }
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setText(event.currentTarget.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && matches.length > 0) {
              event.preventDefault();
              document.getElementById("first-package-match")?.focus();
            }
          }}
        />
        {results ? (
          <div className="search-results">
            <p role="status">{status}</p>
            {matches.length > 0 ? (
              <ul>
                {Arr.map(Arr.take(matches, 8), ({ node }, index) => (
                  <li key={node.id}>
                    <button
                      id={index === 0 ? "first-package-match" : undefined}
                      type="button"
                      onClick={() => choose(node.id)}
                    >
                      {node.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </form>
    </search>
  );
}
