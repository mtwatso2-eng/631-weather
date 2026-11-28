import type { ReactNode } from "react";

export type IconName = "tree" | "wind" | "drop" | "gauge" | "sun" | "cloud" | "house";

const ICON_PATHS: Record<IconName, string> = {
  tree: "M12 3 L7 11 H10 L6 17 H18 L14 11 H17 Z M12 17 V21",
  wind: "M3 8h11a3 3 0 1 0-3-3 M3 12h15a3 3 0 1 1-3 3 M3 16h6",
  drop: "M12 3 C12 3 6 10 6 14 a6 6 0 0 0 12 0 C18 10 12 3 12 3 Z",
  gauge: "M4 15 a8 8 0 0 1 16 0 M12 15 l4-4",
  sun: "M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  cloud: "M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z",
  house: "M3 11l9-7 9 7v9H3z M10 20v-5h4v5",
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {name === "sun" ? <circle cx="12" cy="12" r="4" /> : null}
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export default function Card({
  icon,
  title,
  children,
  onTitleClick,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
  onTitleClick?: () => void;
}) {
  return (
    <section className="card">
      <div className="card-header">
        <div className="icon-circle">
          <Icon name={icon} />
        </div>
        {onTitleClick ? (
          <button type="button" className="card-title card-title-btn" onClick={onTitleClick}>
            {title}
          </button>
        ) : (
          <div className="card-title">{title}</div>
        )}
      </div>
      <div className="card-body">{children}</div>
    </section>
  );
}
