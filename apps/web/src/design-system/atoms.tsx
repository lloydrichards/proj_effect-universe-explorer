import { Array as Arr } from "effect";
import { useId, type ComponentProps, type ReactNode } from "react";
import "./atoms.css";

export function Button({
  variant = "secondary",
  type = "button",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "quiet" }) {
  return (
    <button
      {...props}
      type={type}
      className={`hud-button ${className}`}
      data-variant={variant}
    />
  );
}

type InputProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  label: string;
};

export function SearchField({ label, ...props }: InputProps) {
  return (
    <label className="hud-field">
      {label}
      <input
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        {...props}
        type="search"
      />
    </label>
  );
}

export function SelectField({
  label,
  ...props
}: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="hud-field">
      {label}
      <select {...props} />
    </label>
  );
}

export function Checkbox({ label, ...props }: InputProps) {
  return (
    <label className="hud-check">
      <input {...props} type="checkbox" />
      {label}
    </label>
  );
}

export function Slider({
  label,
  value,
  unit = "",
  ...props
}: Omit<InputProps, "value" | "defaultValue"> & {
  value: number;
  unit?: string;
}) {
  const text = `${value}${unit}`;
  return (
    <label className="hud-field">
      <span>
        {label}
        <span className="hud-value" aria-hidden="true">
          {text}
        </span>
      </span>
      <input aria-valuetext={text} {...props} type="range" value={value} />
    </label>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
  icon,
}: {
  label: string;
  icon?: (option: T) => ReactNode;
  options: ReadonlyArray<T>;
  value: NoInfer<T>;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <div className="hud-choices" role="radiogroup" aria-label={label}>
      {Arr.map(options, (option) => (
        <label key={option}>
          <input
            name={name}
            type="radio"
            value={option}
            checked={value === option}
            disabled={disabled}
            onChange={() => onChange(option)}
          />
          {icon?.(option)}
          {option}
        </label>
      ))}
    </div>
  );
}

export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="hud-metric">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function Status({
  tone,
  children,
}: {
  tone: "ready" | "pending" | "error" | "empty";
  children: ReactNode;
}) {
  return (
    <span className="hud-status" data-tone={tone}>
      {children}
    </span>
  );
}

export function GraphKey({
  kind,
  children,
}: {
  kind: "selected" | "consumer" | "dependency";
  children: ReactNode;
}) {
  return (
    <span className="hud-key" data-kind={kind}>
      {children}
    </span>
  );
}

export function Frame({ children }: { children: ReactNode }) {
  return <div className="hud-frame">{children}</div>;
}
