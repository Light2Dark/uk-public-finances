import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

type DropdownOption = {
  value: string;
  label: string;
  description?: string;
};

export function Dropdown({
  id,
  value,
  onValueChange,
  options,
  ariaLabel,
  placeholder,
  note,
  align = "start",
  contentClassName,
  className,
  matchLongest = false,
}: {
  id?: string | undefined;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly DropdownOption[];
  ariaLabel?: string | undefined;
  placeholder?: string | undefined;
  note?: string | undefined;
  align?: "start" | "end" | undefined;
  contentClassName?: string | undefined;
  className?: string | undefined;
  matchLongest?: boolean | undefined;
}) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`select-trigger${className ? ` ${className}` : ""}`}
      >
        {matchLongest ? (
          <span className="grid text-left">
            {options.map((option) => (
              <span
                key={option.value}
                aria-hidden
                className="invisible col-start-1 row-start-1 whitespace-nowrap"
              >
                {option.label}
              </span>
            ))}
            <span className="col-start-1 row-start-1">
              <Select.Value placeholder={placeholder} />
            </span>
          </span>
        ) : (
          <span className="min-w-0 truncate">
            <Select.Value placeholder={placeholder} />
          </span>
        )}
        <Select.Icon asChild>
          <ChevronDown className="shrink-0 text-slate-500" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className={
            "z-30 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-lg " +
            (contentClassName ??
              "w-max max-w-[min(26rem,calc(100vw-1.5rem))] min-w-[var(--radix-select-trigger-width)]")
          }
        >
          <Select.Viewport className="max-h-[var(--radix-select-content-available-height)] p-1">
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                textValue={option.label}
                className="select-item relative flex cursor-pointer items-center gap-2 rounded-md py-1.5 pr-3 pl-2 outline-none select-none data-highlighted:bg-teal-50 data-[state=checked]:text-teal-800"
              >
                <span className="flex size-4 shrink-0 justify-center">
                  <Select.ItemIndicator>
                    <Check size={16} />
                  </Select.ItemIndicator>
                </span>
                <span className="min-w-0 flex-1">
                  <Select.ItemText className={option.description ? "font-medium" : undefined}>
                    {option.label}
                  </Select.ItemText>
                  {option.description && (
                    <span className="block text-xs leading-4 text-slate-500">
                      {option.description}
                    </span>
                  )}
                </span>
              </Select.Item>
            ))}
            {note && (
              <p className="mt-1 border-t border-slate-200 px-3 py-2 text-xs leading-4 text-slate-500">
                {note}
              </p>
            )}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
