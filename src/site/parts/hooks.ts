// The view in the address, and the data for the years on screen.
import { useCallback, useEffect, useState } from "react";
import { loadTrade, type Trade } from "../data.ts";
import { readLink, writeLink, type View } from "../link.ts";

/** The view, kept in the address. Only a new place adds a step to the Back button. */
export function useView(): [View, (change: Partial<View>) => void] {
  const [view, setView] = useState(() => readLink(location.search));
  useEffect(() => {
    const back = () => setView(readLink(location.search));
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const change = useCallback((part: Partial<View>) => {
    // Read from the address, so that two changes in one moment both count.
    const old = readLink(location.search);
    const next = { ...old, ...part };
    const address = location.pathname + writeLink(next) + location.hash;
    if (next.place !== old.place) history.pushState(null, "", address);
    else history.replaceState(null, "", address);
    setView(next);
  }, []);
  return [view, change];
}

export type Loaded = {
  /** The newest data that arrived. While other years load, this is still the old ones. */
  trade?: Trade;
  waiting: boolean;
  failed: boolean;
  retry: () => void;
};

export function useTrade(years: number[]): Loaded {
  const key = years.join("-");
  const [got, setGot] = useState<{ trade?: Trade; failed?: string }>({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    loadTrade(key.split("-").map(Number)).then(
      (trade) => left || setGot({ trade }),
      () => left || setGot((old) => ({ ...old, failed: key })),
    );
    return () => void (left = true);
  }, [key, tries]);
  const failed = got.failed === key;
  return {
    trade: got.trade,
    waiting: !failed && got.trade?.years.join("-") !== key,
    failed,
    retry: () => {
      setGot((old) => ({ trade: old.trade }));
      setTries(tries + 1);
    },
  };
}
