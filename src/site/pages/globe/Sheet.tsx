// On a phone, tapping a country on the globe opens this from the bottom of the screen: a first look before going there.
import { Drawer } from "@base-ui/react/drawer";
import type { Trade } from "../../data.ts";
import { placeFacts } from "../../facts.ts";
import type { Unit } from "../../numbers.ts";
import { useBack } from "../../parts/back.ts";
import { EveryYear, YearStrip } from "../../parts/YearStrip.tsx";
import { nameInSentence } from "../../places.ts";

type Props = { trade: Trade; id: string; unit: Unit; open: boolean; onClose: () => void; onOpen: (id: string) => void };

export default function Sheet({ trade, id, unit, open, onClose, onOpen }: Props) {
  // Only the later year: a sheet is for a quick look.
  const facts = placeFacts({ ...trade, years: trade.years.slice(-1), flows: trade.flows.slice(-1) }, id, unit);
  const name = nameInSentence(facts.country);
  useBack(open, onClose);
  return (
    <Drawer.Root open={open} onOpenChange={(next) => next || onClose()}>
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-behind" />
        <Drawer.Viewport className="sheet-room">
          {/* The globe can't have the focus back, and the first link on the page should not get it. */}
          <Drawer.Popup className="sheet" finalFocus={false}>
            <Drawer.Content>
              <div className="sheet-top">
                <Drawer.Title>{facts.country.name}</Drawer.Title>
                <Drawer.Close className="button">Close</Drawer.Close>
              </div>
              <Drawer.Description>{facts.sentence}</Drawer.Description>
              <YearStrip history={facts.history} years={facts.years} unit={unit} label="" title={<EveryYear unit={unit} />} doubts={facts.doubts} />
              <button type="button" className="button main" onClick={() => onOpen(id)}>
                Open {name}
              </button>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
