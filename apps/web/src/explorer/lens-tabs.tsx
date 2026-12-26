import { Array as Arr } from "effect";
import { lensLabel, lenses, type Lens } from "./lenses";

function showTab(button: HTMLButtonElement) {
  const strip = button.parentElement;
  if (!strip) return;
  const tab = button.getBoundingClientRect();
  const list = strip.getBoundingClientRect();
  if (tab.left < list.left) strip.scrollBy({ left: tab.left - list.left });
  else if (tab.right > list.right)
    strip.scrollBy({ left: tab.right - list.right });
}

export function LensTabs({
  lens,
  onChange,
}: {
  lens: Lens;
  onChange: (lens: Lens) => void;
}) {
  return (
    <div
      className="lens-tabs"
      role="tablist"
      aria-label="Graph views"
      onKeyDown={(event) => {
        const active = lenses.indexOf(lens);
        let index = active;
        switch (event.key) {
          case "ArrowRight":
            index = (active + 1) % lenses.length;
            break;
          case "ArrowLeft":
            index = (active + lenses.length - 1) % lenses.length;
            break;
          case "Home":
            index = 0;
            break;
          case "End":
            index = lenses.length - 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        const target = lenses[index];
        if (!target) return;
        const button = event.currentTarget
          .querySelectorAll<HTMLButtonElement>('[role="tab"]')
          .item(index);
        button.focus({ preventScroll: true });
        showTab(button);
        onChange(target);
      }}
    >
      {Arr.map(lenses, (item) => (
        <button
          key={item}
          id={`lens-${item}`}
          type="button"
          role="tab"
          tabIndex={item === lens ? 0 : -1}
          aria-selected={item === lens}
          onClick={(event) => {
            showTab(event.currentTarget);
            onChange(item);
          }}
        >
          {lensLabel[item]}
        </button>
      ))}
    </div>
  );
}
