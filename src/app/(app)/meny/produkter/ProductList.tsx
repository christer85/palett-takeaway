"use client";

import { useId, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Clock, GripVertical, ImageIcon, Layers } from "lucide-react";
import type { Menu, MenuProduct } from "@/lib/data/menu";
import { formatKr } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { toast } from "@/components/ui/Toast";
import { reorderProducts } from "../actions";

type Props = {
  products: MenuProduct[];
  optionGroups: Menu["optionGroups"];
  links: Menu["productOptionGroups"];
  sortable: boolean;
  onOpen: (p: MenuProduct) => void;
};

export function ProductList({ products, optionGroups, links, sortable, onOpen }: Props) {
  const [items, setItems] = useState(products);
  const dndId = useId(); // stabile id-er mellom server og klient (unngår hydreringsfeil)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = items.findIndex((p) => p.id === e.active.id);
    const to = items.findIndex((p) => p.id === e.over!.id);
    const next = arrayMove(items, from, to);
    const prev = items;
    setItems(next);
    const res = await reorderProducts(next.map((p) => p.id));
    if (!res.ok) {
      setItems(prev);
      toast(res.message ?? "Kunne ikke lagre rekkefølgen.", "error");
    } else toast("Rekkefølgen er lagret.");
  }

  const optionSummary = (productId: string) => {
    const ids = links.filter((l) => l.product_id === productId).map((l) => l.option_group_id);
    return optionGroups.filter((g) => ids.includes(g.id)).map((g) => g.name);
  };

  return (
    <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((p) => p.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2" aria-label="Produkter">
          {items.map((p) => (
            <Row key={p.id} product={p} sortable={sortable} onOpen={() => onOpen(p)} options={optionSummary(p.id)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({ product: p, sortable, onOpen, options }: { product: MenuProduct; sortable: boolean; onOpen: () => void; options: string[] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: !sortable });
  const style = { transform: CSS.Transform.toString(transform), transition };

  const handle = sortable && (
    <button
      {...attributes}
      {...listeners}
      aria-label={`Flytt ${p.name}`}
      className="-ml-1 cursor-grab touch-none rounded-lg p-1 text-muted hover:bg-card-muted hover:text-ink active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </button>
  );

  if (p.kind === "heading") {
    return (
      <li ref={setNodeRef} style={style} className={cn("flex items-center gap-2 px-1 pt-3 pb-1", isDragging && "relative z-10 opacity-80")}>
        {handle}
        <button onClick={onOpen} className="text-xs font-semibold tracking-wider text-muted uppercase hover:text-ink">
          {p.name}
        </button>
        <span className="h-px flex-1 bg-line" />
      </li>
    );
  }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-card p-3 pr-4 transition-shadow hover:shadow-sm",
        isDragging && "relative z-10 shadow-lg",
        !p.is_active && "opacity-60",
      )}
    >
      {handle}
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card-muted">
          {p.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image_url} alt="" className="size-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-muted/70" strokeWidth={1.5} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">{p.name}</span>
            {p.is_sold_out && <Badge tone="crit">Utsolgt</Badge>}
            {!p.is_active && <Badge tone="off">Skjult</Badge>}
          </span>
          {p.description && <span className="mt-0.5 line-clamp-1 text-[13px] text-muted">{p.description}</span>}
          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {p.sell_pos && <Badge tone="off" dot={false}>Kasse</Badge>}
            {p.sell_online && <Badge tone="ok" dot={false}>Nett</Badge>}
            {!p.allow_delivery && <Badge tone="off" dot={false}>Kun henting</Badge>}
            {p.available_from && (
              <span className="inline-flex items-center gap-1 text-[12px] text-muted tabular">
                <Clock className="size-3" />
                {p.available_from.slice(0, 5)}–{p.available_to?.slice(0, 5)}
              </span>
            )}
            {options.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[12px] text-muted">
                <Layers className="size-3" />
                {options.join(", ")}
              </span>
            )}
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-ink tabular">{formatKr(p.price_ore)}</span>
      </button>
    </li>
  );
}
