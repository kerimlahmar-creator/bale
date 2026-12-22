// A searchable list of places. A box under the button on a computer, and the whole screen on a phone.
import { Select } from "@base-ui/react/select";
import { type ComponentProps, useMemo, useState } from "react";
import { Down } from "./icons.tsx";
import { search } from "./search.ts";
import "./pickers.css";

type Props = {
  /** What is being picked: "Country". */
  label: string;
  places: { id: string; name: string }[];
  value: string;
  onPick: (id: string) => void;
};

export function PlacePicker({ label, places, value, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const found = useMemo(() => search(places, typed), [places, typed]);
  const items = useMemo(() => places.map((p) => ({ value: p.id, label: p.name })), [places]);
  // Typing on the closed button would jump straight to a country. It opens the list and searches instead, and
  // letters typed before the search box has the focus are not lost.
  const type: ComponentProps<typeof Select.Trigger>["onKeyDown"] = (event) => {
    if (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.preventBaseUIHandler();
    setTyped((before) => before + event.key);
    setOpen(true);
  };
  return (
    <Select.FilterProvider filter={null} value={typed} onValueChange={setTyped} autoHighlight>
      <Select.Root items={items} value={value} onValueChange={(id) => id && onPick(id)} open={open} onOpenChange={setOpen}>
        <Select.Trigger className="pick" aria-label={label} onKeyDown={type}>
          <Select.Value />
          <Down />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="over whole" align="start" sideOffset={-2}>
            <Select.Popup className="popup places" aria-label={label}>
              <div className="places-top">
                <Select.Input className="places-search" aria-label="Search countries" placeholder="Search" />
                <button type="button" className="button narrow-only" onClick={() => setOpen(false)}>
                  Close
                </button>
              </div>
              <Select.Empty>
                <p className="places-none">No country matches that.</p>
              </Select.Empty>
              <Select.List className="places-list" aria-label={label}>
                {found.map((p) => (
                  <Select.Item key={p.id} value={p.id} className="choice">
                    <Select.ItemText>{p.name}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Select.FilterProvider>
  );
}
