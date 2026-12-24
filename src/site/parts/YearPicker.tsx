// One year, or two to compare.
import { ListboxPreview as Listbox } from "@base-ui/react/listbox";
import { Popover } from "@base-ui/react/popover";
import { useState } from "react";
import { yearLabel, type Doubts } from "../doubts.ts";
import { FIRST_YEAR, LAST_YEAR } from "../places.ts";
import { useBack } from "./back.ts";
import { Down } from "./icons.tsx";
import "./pickers.css";

const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, n) => LAST_YEAR - n);

type Props = {
  /** One year, or the earlier and the later of two. */
  years: number[];
  onPick: (years: number[]) => void;
  /** Years to read with care, for the place on the page. */
  doubts?: Doubts;
};

export function YearPicker({ years, onPick, doubts }: Props) {
  const year = years.at(-1)!;
  const other = years.length > 1 ? years[0] : undefined;
  const [open, setOpen] = useState(false);
  useBack(open, () => setOpen(false));
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="pick pick-years" data-name={other ? "Years" : "Year"}>
        <span>
          <span className="unseen">Years: </span>
          {other ? `${other} and ${year}` : yearLabel(year, doubts, 1)}
        </span>
        <Down />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="over" align="start" sideOffset={-2}>
          <Popover.Popup className="popup years" aria-label="Years">
            <Years
              name="Year"
              value={year}
              // A later year to compare with makes no sense, so it goes when the year moves before it.
              onPick={(y) => y && onPick(other && other < y ? [other, y] : [y])}
              list={YEARS.map((y) => ({ value: y, text: yearLabel(y, doubts) }))}
            />
            <Years
              name="Compare with"
              value={other ?? 0}
              onPick={(y) => onPick(y ? [y, year] : [year])}
              list={[{ value: 0, text: "No other year" }, ...YEARS.filter((y) => y < year).map((y) => ({ value: y, text: yearLabel(y, doubts) }))]}
            />
            <Popover.Close className="button narrow-only">Close</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Years({ name, value, onPick, list }: { name: string; value: number; onPick: (year: number) => void; list: { value: number; text: string }[] }) {
  return (
    <Listbox.Root value={value} onValueChange={(y) => typeof y === "number" && onPick(y)}>
      <div>
        <Listbox.Label className="years-name">{name}</Listbox.Label>
        <Listbox.List className="years-list" ref={showPicked}>
          {list.map((y) => (
            <Listbox.Item key={y.value} value={y.value} className="choice">
              {y.text}
            </Listbox.Item>
          ))}
        </Listbox.List>
      </div>
    </Listbox.Root>
  );
}

/** Opens each list at the year that is on. */
function showPicked(list: HTMLDivElement | null) {
  const picked = list?.querySelector<HTMLElement>("[data-selected]");
  if (list && picked) list.scrollTop = picked.offsetTop - list.clientHeight / 2 + picked.offsetHeight / 2;
}
