"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { matchesClientName } from "@/lib/clients/search";

const ALL_CLIENTS_VALUE = "__all_clients__";

type ClientComboboxProps = {
  clients: { id: string; name: string }[];
  value?: string;
  onValueChange: (value: string | undefined) => void;
  id: string;
  label: string;
};

export function ClientCombobox({
  clients,
  value,
  onValueChange,
  id,
  label,
}: ClientComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const instanceId = React.useId();
  const listboxId = `${instanceId}-client-listbox`;

  const filteredClients = React.useMemo(
    () => clients.filter((client) => matchesClientName(client.name, searchTerm)),
    [clients, searchTerm],
  );
  const options = React.useMemo(
    () => [
      { id: ALL_CLIENTS_VALUE, name: "Todos os clientes" },
      ...filteredClients,
    ],
    [filteredClients],
  );
  const selectedClient = clients.find((client) => client.id === value);
  const selectedLabel = selectedClient?.name ?? "Todos os clientes";
  const selectedIndex = value
    ? Math.max(0, options.findIndex((option) => option.id === value))
    : 0;
  const highlightedIndex = Math.min(activeIndex, options.length - 1);
  const activeOptionId = options[highlightedIndex]
    ? `${instanceId}-client-option-${highlightedIndex}`
    : undefined;

  React.useEffect(() => {
    if (!open || !activeOptionId) return;
    document.getElementById(activeOptionId)?.scrollIntoView({ block: "nearest" });
  }, [activeOptionId, open]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    setSearchTerm("");
    if (nextOpen) setActiveIndex(selectedIndex);
  }

  function selectOption(optionId: string) {
    onValueChange(optionId === ALL_CLIENTS_VALUE ? undefined : optionId);
    setOpen(false);
    setSearchTerm("");
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const activeOption = options[highlightedIndex];
      if (activeOption) selectOption(activeOption.id);
    }
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange} modal={false}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className="w-full justify-between gap-3 font-normal"
          aria-label={`${label}: ${selectedLabel}`}
        >
          <span className="truncate">{selectedLabel}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          id={`${instanceId}-client-popover`}
          align="start"
          sideOffset={4}
          className="z-50 w-(--radix-popover-trigger-width) min-w-64 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-md outline-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchRef.current?.focus();
          }}
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label="Buscar cliente..."
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={listboxId}
              aria-activedescendant={activeOptionId}
              placeholder="Buscar cliente..."
              autoComplete="off"
              className="h-10 pl-9"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
          <div
            id={listboxId}
            role="listbox"
            aria-label="Clientes disponíveis"
            className="mt-2 max-h-60 overflow-y-auto overscroll-contain"
          >
            {options.map((option, index) => {
              const selected =
                option.id === ALL_CLIENTS_VALUE ? !value : option.id === value;
              const highlighted = index === highlightedIndex;

              return (
                <button
                  key={option.id}
                  id={`${instanceId}-client-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm outline-none transition-colors duration-150",
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-surface-soft",
                    highlighted && !selected && "bg-surface-soft",
                  )}
                  onPointerMove={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option.id)}
                >
                  <span className="truncate">{option.name}</span>
                  {selected ? <Check className="size-4 shrink-0" aria-hidden="true" /> : null}
                </button>
              );
            })}
            {filteredClients.length === 0 ? (
              <p className="px-2.5 py-3 text-sm text-muted-foreground" role="status">
                Nenhum cliente encontrado.
              </p>
            ) : null}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
