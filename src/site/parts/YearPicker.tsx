// One year, or one year against an earlier one.
import { ListboxPreview as Listbox } from "@base-ui/react/listbox";
import { Popover } from "@base-ui/react/popover";
import type { Side } from "../link.ts";
import { FIRST_YEAR, LAST_YEAR, missingYears, yearLabel } from "../places.ts";
import { Down } from "./icons.tsx";
import "./pickers.css";

const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, n) => LAST_YEAR - n);

type Props = {
  /** One year, or the earlier and the later of two. */
  years: number[];
  onPick: (years: number[]) => void;
  /** The place on the page and what it does, because some have years to be careful with. */
  place?: string;
  side?: Side;
};

export function YearPicker({ years, onPick, place, side }: Props) {
  const year = years.at(-1)!;
  const against = years.length > 1 ? years[0] : undefined;
  return (
    <Popover.Root>
      <Popover.Trigger className="pick">
        <span>
          <span className="unseen">Years: </span>
          {against ? (
            <>
              {year}
              <span className="wide"> against </span>
              <span className="narrow">, </span>
              {against}
            </>
          ) : (
            <>
              <span className="wide">{yearLabel(year, place, side)}</span>
              {/* "2024, incomplete" would be cut off on a phone. The sentence under it says so too. */}
              <span className="narrow">{missingYears(place ?? "", side).includes(year) ? year : yearLabel(year)}</span>
            </>
          )}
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
              onPick={(y) => y && onPick(against && against < y ? [against, y] : [y])}
              list={YEARS.map((y) => ({ value: y, text: yearLabel(y, place, side) }))}
            />
            <Years
              name="Against"
              value={against ?? 0}
              onPick={(y) => onPick(y ? [y, year] : [year])}
              list={[{ value: 0, text: "Nothing" }, ...YEARS.filter((y) => y < year).map((y) => ({ value: y, text: yearLabel(y, place, side) }))]}
            />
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
