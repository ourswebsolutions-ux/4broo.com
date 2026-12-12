"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";

const CELL = "h-10 w-full min-w-0 border bg-paper px-2.5 text-sm outline-none focus:border-ink";

/**
 * Specification rows (label → value) shown as a table on the product page.
 * Rows suggested by AI that were not stated by the admin carry `needsVerification`
 * (highlighted) until the admin edits or confirms them. Blank rows are ignored on save.
 *
 * @param {{ rows: Array<{ label: string, value: string, needsVerification?: boolean }>, onChange: (rows: any[]) => void, error?: string[] }} props
 */
export function SpecsEditor({ rows, onChange, error }) {
  const update = (index, changes) => onChange(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));
  const flagged = rows.filter((row) => row.needsVerification).length;

  return (
    <div className="flex flex-col gap-3">
      {flagged ? (
        <p className="border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold-deep">
          {flagged} row{flagged === 1 ? "" : "s"} suggested by AI must be checked against the real product. Edit or confirm each highlighted row — remove anything you cannot verify.
        </p>
      ) : null}
      {rows.length ? (
        <ul className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <li key={index} className={cn("grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-2", row.needsVerification && "bg-gold/10 p-1.5")}>
              <input aria-label={`Specification ${index + 1} name`} value={row.label} maxLength={60} placeholder="e.g. Fit" onChange={(event) => update(index, { label: event.target.value, needsVerification: false })} className={cn(CELL, "border-line")} />
              <input aria-label={`Specification ${index + 1} value`} value={row.value} maxLength={300} placeholder="e.g. Regular" onChange={(event) => update(index, { value: event.target.value, needsVerification: false })} className={cn(CELL, "border-line")} />
              <div className="flex items-center">
                {row.needsVerification ? (
                  <button type="button" onClick={() => update(index, { needsVerification: false })} className="eyebrow h-10 px-2 !text-[0.625rem] text-gold-deep hover:text-ink" title="Mark as verified">
                    Verify
                  </button>
                ) : null}
                <button type="button" onClick={() => onChange(rows.filter((_, i) => i !== index))} aria-label={`Remove specification ${index + 1}`} className="grid size-10 place-items-center text-mute hover:text-danger">
                  <Icon name="trash" className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-mute">No specifications yet. Add only facts you can confirm (fit, closure, care…).</p>
      )}
      {error ? <p className="text-xs text-danger">{[].concat(error).join(" ")}</p> : null}
      <Button variant="secondary" size="sm" className="self-start" onClick={() => onChange([...rows, { label: "", value: "", needsVerification: false }])}>
        <Icon name="plus" className="size-4" />
        Add specification
      </Button>
    </div>
  );
}
