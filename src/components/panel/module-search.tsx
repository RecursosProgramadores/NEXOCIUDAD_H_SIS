import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { findEntries, groupOfEntry, type NavGroup } from "@/lib/panel/navigation";
import { marksText, type NavMarks } from "@/lib/panel/nav-counts";

/** Va directo a un módulo. Solo ofrece los que la persona puede abrir. */
export function ModuleSearch({
  groups,
  marks,
  onClose,
}: {
  groups: NavGroup[];
  marks: NavMarks;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const navigate = useNavigate();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="nc-pfind">
        <DialogTitle className="sr-only">Buscar un módulo</DialogTitle>
        <DialogDescription className="sr-only">
          Escribe y elige con las flechas y Enter.
        </DialogDescription>
        <Command shouldFilter={false} label="Buscar un módulo">
          <CommandInput
            value={text}
            onValueChange={setText}
            maxLength={40}
            placeholder="Escribe el nombre de un módulo"
          />
          <CommandList label="Módulos">
            <CommandEmpty>Ningún módulo coincide con «{text}».</CommandEmpty>
            <CommandGroup>
              {findEntries(groups, text).map((entry) => {
                const Icon = entry.icon;
                const note = marksText(marks[entry.id] ?? []);
                return (
                  <CommandItem
                    key={entry.id}
                    value={entry.id}
                    onSelect={() => {
                      onClose();
                      void navigate({ to: entry.to, search: (entry.search ?? {}) as never });
                    }}
                  >
                    <Icon aria-hidden="true" />
                    <span>{entry.label}</span>
                    <small>{note || groupOfEntry(entry.id)?.label}</small>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
        <button
          type="button"
          className="nc-pfind-close"
          aria-label="Cerrar buscador"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </button>
      </DialogContent>
    </Dialog>
  );
}
