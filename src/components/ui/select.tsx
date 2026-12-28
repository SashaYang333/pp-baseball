"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

function Select<Value, Multiple extends boolean | undefined = false>({
  modal = false,
  ...props
}: SelectPrimitive.Root.Props<Value, Multiple>) {
  return <SelectPrimitive.Root data-slot="select" modal={modal} {...props} />;
}

function SelectGroup({ ...props }: SelectPrimitive.Group.Props) {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />;
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("min-w-0 truncate text-left", className)}
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  children,
  ...props
}: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "group/select-trigger inline-flex h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-lg border border-[#1D3557]/14 bg-[#FAF8F5] px-3 text-sm text-[#1D3557] transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/24 hover:bg-white focus-visible:border-[#C81E1E]/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/18 focus-visible:outline-none data-[popup-open]:border-[#C81E1E]/55 data-[popup-open]:bg-white data-[popup-open]:ring-2 data-[popup-open]:ring-[#C81E1E]/15 disabled:cursor-not-allowed disabled:opacity-55",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="inline-flex h-4 w-4 shrink-0 origin-center items-center justify-center text-[#1D3557]/50 [transform:translate3d(0,0,0)_rotate(0deg)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-data-[popup-open]/select-trigger:[transform:translate3d(0,0,0)_rotate(180deg)] motion-reduce:transition-none">
        <ChevronDown aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  sideOffset = 6,
  align = "start",
  ...props
}: SelectPrimitive.Popup.Props & {
  sideOffset?: number;
  align?: "start" | "center" | "end";
}) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        alignItemWithTrigger={false}
        className="z-50 outline-none"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "min-w-[var(--anchor-width)] origin-[var(--transform-origin)] translate-y-0 scale-100 overflow-hidden rounded-xl border border-[#1D3557]/12 bg-white p-1.5 text-[#1D3557] opacity-100 shadow-[0_8px_24px_rgba(29,53,87,0.08)] transition-[opacity,transform,translate,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-[starting-style]:-translate-y-1.5 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[ending-style]:-translate-y-1.5 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 motion-reduce:transition-none",
            className
          )}
          {...props}
        >
          <SelectPrimitive.List className="max-h-72 overflow-y-auto outline-none">
            {children}
          </SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex min-h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[#1D3557]/85 outline-none select-none transition-colors duration-100 data-[highlighted]:bg-[#FAF8F5] data-[highlighted]:text-[#1D3557] data-[selected]:font-medium data-[selected]:text-[#1D3557] data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="min-w-0 truncate">
        {children}
      </SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="shrink-0 text-[#C81E1E]">
        <Check aria-hidden="true" strokeWidth={1.75} className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn("px-2.5 py-1.5 text-xs font-medium text-[#1D3557]/50", className)}
      {...props}
    />
  );
}

function SelectSeparator({
  className,
  ...props
}: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("my-1 h-px bg-[#1D3557]/8", className)}
      {...props}
    />
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
