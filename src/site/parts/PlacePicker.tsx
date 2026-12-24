// A searchable list of places. A box under the button on a computer, and the whole screen on a phone.
import { Select } from "@base-ui/react/select";
import { type ComponentProps, useMemo, useState } from "react";
import { useBack } from "./back.ts";
import { Down } from "./icons.tsx";
import { search } from "./search.ts";
import { groupBy } from "../../model/group.ts";
import "./pickers.css";

type Props = {
  /** What is being picked: "Country". */
  label: string;
  /** `under` is a heading in the list, for places of more than one kind. It leaves while someone searches. */
  places: { id: string; name: string; under?: string }[];
  value: string;
  onPick: (id: string) => void;
  /** The label is also written on the box, where nothing beside it says what it is for. */
  named?: boolean;
  /** What can be searched, if it is more than countries. */
  search?: string;
  /** Words for the button when the value is none of the places. */
  says?: string;
  /** A link in a line of text instead of a box, for adding a place to others. */
  link?: boolean;
  /** Where the keyboard goes when the list closes, if that is not back to the button. */
  finalFocus?: ComponentProps<typeof Select.Popup>["finalFocus"];
};

export function PlacePicker({ label, named, places, value, onPick, search: what, says, link, finalFocus }: Props) {
  const [open, setOpen] = useState(false);
  useBack(open, () => setOpen(false));
  const [typed, setTyped] = useState("");
  const found = useMemo(() => search(places, typed), [places, typed]);
  const items = useMemo(() => places.map((p) => ({ value: p.id, label: p.name })), [places]);
  // Typing on the closed button would jump straight to a country. It opens the list and searches instead, and
  // letters typed before the search box has the focus are not lost. Nor is the Enter after them: on a slow computer
  // it still lands here, where it would only close the list.
  const type: ComponentProps<typeof Select.Trigger>["onKeyDown"] = (event) => {
    const first = open && typed && event.key === "Enter" ? found[0] : undefined;
    if (!first && (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.metaKey || event.altKey)) return;
    event.preventDefault();
    event.preventBaseUIHandler();
    if (first) {
      onPick(first.id);
      setOpen(false);
      return;
    }
    setTyped((before) => before + event.key);
    setOpen(true);
  };
  const item = (p: Props["places"][number]) => (
    <Select.Item key={p.id} value={p.id} className="choice">
      <Select.ItemText>{p.name}</Select.ItemText>
    </Select.Item>
  );
  return (
    <Select.FilterProvider filter={null} value={typed} onValueChange={setTyped} autoHighlight>
      <Select.Root items={items} value={value} onValueChange={(id) => id && onPick(id)} open={open} onOpenChange={setOpen}>
        <Select.Trigger className={link ? "textlink" : "pick"} aria-label={label} data-name={named ? label : undefined} onKeyDown={type}>
          {says ? <span>{says}</span> : <Select.Value />}
          {!link && <Down />}
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="over whole" align="start" sideOffset={-2}>
            <Select.Popup className="popup places" aria-label={label} finalFocus={finalFocus}>
              <div className="places-top">
                <Select.Input className="places-search" aria-label={what ?? "Search countries"} placeholder={what ?? "Search"} />
                <button type="button" className="button narrow-only" onClick={() => setOpen(false)}>
                  Close
                </button>
              </div>
              <Select.Empty>
                <p className="places-none">No country matches that.</p>
              </Select.Empty>
              <Select.List className="places-list" aria-label={label}>
                {[...groupBy(found, (p) => (typed ? undefined : p.under))].map(([under, list]) =>
                  under ? (
                    <Select.Group key={under}>
                      <Select.GroupLabel className="places-under">{under}</Select.GroupLabel>
                      {list.map(item)}
                    </Select.Group>
                  ) : (
                    list.map(item)
                  ),
                )}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Select.FilterProvider>
  );
}
