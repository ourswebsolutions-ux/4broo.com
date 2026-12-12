"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { deleteProductsAction } from "@/actions/admin/products";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";

const SelectionContext = createContext(null);
const CHECKBOX = "size-4.5 cursor-pointer accent-ink disabled:cursor-wait";
const products = (count) => `${count} product${count === 1 ? "" : "s"}`;

/**
 * Multi-select for the admin product list: a bar with "Select all" and "Delete", and a
 * <SelectProduct> checkbox per row (shared by the phone cards and the desktop table).
 * Only the products on the current page can be selected, so nothing unseen is deleted.
 *
 * @param {{ items: Array<{ id: string, name: string, hasOrders: boolean }>, children: React.ReactNode }} props
 */
export function ProductSelection({ items, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const confirm = useConfirm();
  const [checked, setChecked] = useState(() => new Set());
  const [pending, startTransition] = useTransition();
  const allRef = useRef(null);

  // Products that left the list (deleted, filtered out) no longer count as selected.
  const selected = items.filter((item) => checked.has(item.id));
  const all = selected.length === items.length;
  const partial = selected.length > 0 && !all;

  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = partial;
  }, [partial]);

  const toggle = (id) =>
    setChecked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const remove = async () => {
    const deletable = selected.filter((item) => !item.hasOrders);
    const kept = selected.length - deletable.length;
    const keptNote = `${products(kept)} in past orders cannot be deleted. Archive ${kept === 1 ? "it" : "them"} from the ⋯ menu instead.`;
    if (!deletable.length) {
      toast.error(keptNote);
      return;
    }
    const names = deletable.slice(0, 5).map((item) => item.name).join(", ");
    const more = deletable.length > 5 ? ` and ${deletable.length - 5} more` : "";
    const ok = await confirm({
      title: `Delete ${products(deletable.length)}?`,
      message: `${names}${more} will be permanently removed with all variants and images. This cannot be undone.${kept ? ` ${keptNote}` : ""}`,
      confirmLabel: `Delete ${products(deletable.length)}`,
      tone: "danger",
    });
    if (!ok) return;

    startTransition(async () => {
      let result;
      try {
        result = await deleteProductsAction(deletable.map((item) => item.id));
      } catch {
        result = { ok: false, message: "The products could not be deleted. Check your connection and try again." };
      }
      if (!result.ok) {
        toast.error(result.message);
        router.refresh();
        return;
      }
      const { deleted, inOrders, failed } = result.data;
      if (deleted) toast.success(`${products(deleted)} deleted.`);
      if (inOrders) toast.error(`${products(inOrders)} kept: already in an order. Archive instead.`);
      if (failed) toast.error(`${products(failed)} could not be deleted. Please try again.`);
      setChecked(new Set());
      // The whole page was deleted: go back to the first page instead of an empty one.
      if (deleted === items.length && searchParams.has("page")) {
        const params = new URLSearchParams(searchParams);
        params.delete("page");
        router.replace(params.size ? `${pathname}?${params}` : pathname);
      } else {
        router.refresh();
      }
    });
  };

  return (
    <SelectionContext.Provider value={{ checked, toggle, pending }}>
      <div className="flex flex-col gap-3">
        <div className="sticky top-16 z-10 flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-line bg-paper px-3 py-1.5 md:px-4 lg:top-0">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
            <input ref={allRef} type="checkbox" className={CHECKBOX} checked={all} disabled={pending} onChange={() => setChecked(all ? new Set() : new Set(items.map((item) => item.id)))} />
            Select all
            <span className="font-normal tabular-nums text-mute" aria-live="polite">
              {selected.length ? `${selected.length} of ${items.length} selected` : `${items.length} on this page`}
            </span>
          </label>
          {selected.length ? (
            <div className="flex items-center gap-2">
              {pending ? <Spinner label="Deleting" className="text-mute" /> : null}
              <Button variant="ghost" size="sm" className="!px-3" disabled={pending} onClick={() => setChecked(new Set())}>
                Clear
              </Button>
              <Button size="sm" className="!bg-danger !px-4 hover:!bg-danger/90" disabled={pending} onClick={remove}>
                <Icon name="trash" className="size-4" />
                Delete ({selected.length})
              </Button>
            </div>
          ) : null}
        </div>
        {children}
      </div>
    </SelectionContext.Provider>
  );
}

/** Row checkbox; must be inside <ProductSelection>. */
export function SelectProduct({ id, name }) {
  const { checked, toggle, pending } = useContext(SelectionContext);
  return (
    <label className="-m-2 grid size-11 shrink-0 cursor-pointer place-items-center">
      <input type="checkbox" className={CHECKBOX} checked={checked.has(id)} disabled={pending} onChange={() => toggle(id)} aria-label={`Select ${name}`} />
    </label>
  );
}
