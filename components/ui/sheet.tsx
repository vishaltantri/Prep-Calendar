"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;

export function SheetContent({
  side = "right",
  className,
  children,
  title,
  hideHeader = false,
}: {
  side?: "right" | "bottom";
  className?: string;
  children: React.ReactNode;
  title: string;
  hideHeader?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px]" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn(
          "fixed z-50 flex flex-col border border-border bg-card text-card-foreground shadow-2xl focus:outline-none",
          side === "right" &&
            "animate-drawer-right inset-y-0 right-0 h-full w-full max-w-md border-y-0 border-r-0",
          side === "bottom" &&
            "animate-drawer-bottom inset-x-0 bottom-0 max-h-[80dvh] rounded-t-2xl border-x-0 border-b-0",
          className,
        )}
      >
        {!hideHeader && (
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <DialogPrimitive.Title className="text-sm font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
        )}
        {hideHeader && <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
