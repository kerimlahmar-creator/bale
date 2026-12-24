// What the page keeps while it is open: the question, which is also the address, and the model's newest answer.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Country, RwandaRecords } from "../../../data/format.ts";
import { loadCountries, once } from "../../data.ts";
import { whoOf, type Ask, type Duties } from "./form.ts";
import { readLink, writeLink, type Opened } from "./link.ts";
import { startModel, type Answer, type Model } from "./model.ts";

/** Browsers stop a page that writes its address many times a second, so a moving slider waits until it rests. */
const REST = 300;
/** Whose rules are about to change, change by change. */
const places = ({ changes }: Ask) => changes.map((c) => whoOf(c).join()).join(" ");

/** The question, kept in the address. Only other countries, in any of its changes, add a step to the Back button. */
export function useAsk(ids: string[]): Opened & { change: (next: Ask) => void } {
  const [opened, setOpened] = useState<Opened>(() => readLink(location.search, ids));
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { ask } = opened;
  useEffect(() => {
    const back = () => {
      clearTimeout(waiting.current);
      setOpened(readLink(location.search, ids));
    };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, [ids]);
  const change = useCallback(
    (next: Ask) => {
      clearTimeout(waiting.current);
      const address = () => location.pathname + writeLink(next) + location.hash;
      if (places(next) === places(ask)) waiting.current = setTimeout(() => history.replaceState(null, "", address()), REST);
      else {
        // The step before this one has to end with what was on screen.
        history.replaceState(null, "", location.pathname + writeLink(ask) + location.hash);
        history.pushState(null, "", address());
      }
      setOpened({ ask: next });
    },
    [ask],
  );
  return { ...opened, change };
}

export type Things = { countries: Country[]; duties: Duties };
/** What the form needs. The model fetches the trade by itself. */
export function useThings(): { things?: Things; failed: boolean; retry: () => void } {
  const [got, setGot] = useState<{ things?: Things; failed: boolean }>({ failed: false });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    Promise.all([loadCountries(), once("duties.json", (r) => r.json() as Promise<Duties>)]).then(
      ([countries, duties]) => left || setGot({ things: { countries, duties }, failed: false }),
      () => left || setGot({ failed: true }),
    );
    return () => void (left = true);
  }, [tries]);
  const retry = () => {
    setGot({ failed: false });
    setTries(tries + 1);
  };
  return { ...got, retry };
}

/** The newest answer. It is a few milliseconds behind the question, and stays while the next one is worked out. */
export function useAnswer(ask: Ask, duties: Duties): { answer?: Answer; failed: boolean; retry: () => void } {
  const [answer, setAnswer] = useState<Answer>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const model = useRef<Model>(undefined);
  useEffect(() => {
    const mine = startModel(duties, setAnswer, () => setFailed(true));
    model.current = mine;
    return () => mine.end();
  }, [duties, tries]);
  useEffect(() => model.current?.ask(ask), [ask, duties, tries]);
  const retry = () => {
    setFailed(false);
    setTries(tries + 1);
  };
  return { answer, failed, retry };
}

/** Rwanda's own records, fetched only when it is the one being asked about. */
export function useRwanda(needed: boolean): RwandaRecords | undefined {
  const [records, setRecords] = useState<RwandaRecords>();
  useEffect(() => {
    if (!needed) return;
    let left = false;
    // Without them the warning still stands, only without its numbers.
    once("rwanda.json", (r) => r.json() as Promise<RwandaRecords>).then((r) => left || setRecords(r), () => undefined);
    return () => void (left = true);
  }, [needed]);
  return records;
}
