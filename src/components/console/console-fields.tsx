"use client";

import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";
import { useId, type ReactNode } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function CheckboxField({ checked, onChange, children, disabled }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex min-h-8 items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="rounded-none" />
      <Label htmlFor={id} className="min-h-8 cursor-pointer text-xs leading-4">{children}</Label>
    </div>
  );
}

export function SegmentedRadio<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: readonly { value: T; label: string; description?: string }[] }) {
  const labelId = useId();
  return (
    <div className="space-y-1.5">
      <p id={labelId} className="text-xs font-medium">{label}</p>
      <RadioGroup aria-labelledby={labelId} value={value} onValueChange={onChange} className="grid grid-cols-4 gap-1">
        {options.map((item) => (
          <Radio.Root key={item.value} value={item.value} className="flex min-h-9 max-sm:min-h-11 cursor-pointer flex-col items-center justify-center gap-1 border px-0.5 py-2 text-center hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring data-checked:border-primary data-checked:bg-accent">
            <span className="font-display text-[10px] sm:text-xs">{item.label}</span>
            {item.description && <span className="text-[10px] text-muted-foreground">{item.description}</span>}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  );
}
