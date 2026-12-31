import type { ReactNode } from "react";
import { color } from "./App";

type Props = {
  index: number;
  item: readonly string[];
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

export function ExerciseTile({ index, item: [title, icon, subtitle], disabled, onClick, children }: Props) {
  return (
    <button className="tile" data-mode="study" style={color(index * 5 + 1)} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d={icon} />
      </svg>
      <strong>{title}</strong>
      <small>{subtitle}</small>
      <span className="new-count">{children}</span>
    </button>
  );
}
