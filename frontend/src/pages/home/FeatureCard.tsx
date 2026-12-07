import { Check, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card, IconTile } from "../../shared/ui/ui";

// What one feature card offers, ticked off.
export function Features({ items }: { items: Array<string> }) {
  return (
    <ul className="flex flex-col gap-1 text-sm text-zinc-300">
      {items.map((f) => (
        <li key={f} className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" />
          {f}
        </li>
      ))}
    </ul>
  );
}

// One of the home page's two cards: what it's for, what it offers, and its buttons at the bottom.
export function FeatureCard({
  icon: Icon,
  title,
  text,
  children,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
  // Buttons, kept at the card's bottom so cards side by side line them up.
  actions?: ReactNode;
}) {
  return (
    <Card className="flex h-full flex-col gap-3">
      <div className="flex items-start gap-3">
        <IconTile>
          <Icon className="size-5" />
        </IconTile>
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-sm text-zinc-400">{text}</p>
        </div>
      </div>
      {children}
      {actions && <div className="mt-auto flex flex-col gap-3 pt-1">{actions}</div>}
    </Card>
  );
}
