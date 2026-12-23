// The files behind the scorecard and the Rwanda story. A page asks for what it can't start without all at once.
import { useEffect, useState } from "react";
import type { RwandaRecords } from "../../../data/format.ts";
import type { Forecast, Scorecard } from "../../../data/scorecard.ts";
import { once } from "../../data.ts";

const read = <T>(file: string): Promise<T> => once(file, (reply) => reply.json() as Promise<T>);
/** Null until the tests have been run. */
export const loadCard = () => read<Scorecard | null>("scorecard.json");
/** Null until there is one. */
export const loadForecast = () => read<Forecast | null>("forecast.json");
export const loadRwanda = () => read<RwandaRecords>("rwanda.json");

/** `load` has to be the same function every time, so make it outside the component. */
export function useLoaded<T>(load: () => Promise<T>): { got?: T; failed: boolean; retry: () => void } {
  const [state, setState] = useState<{ got?: T; failed: boolean }>({ failed: false });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    load().then(
      (got) => left || setState({ got, failed: false }),
      () => left || setState({ failed: true }),
    );
    return () => void (left = true);
  }, [load, tries]);
  return {
    ...state,
    retry: () => {
      setState({ failed: false });
      setTries(tries + 1);
    },
  };
}
