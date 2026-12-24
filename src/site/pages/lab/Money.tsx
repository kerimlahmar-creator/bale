// What the change does to money, and two rougher guesses that are not part of the model.
import { memo } from "react";
import { Table } from "../../parts/Table.tsx";
import { moneyOf, type Subject } from "./answer.ts";
import type { Row } from "../../../data/scorecard.ts";
import { BUYERS } from "./form.ts";
import type { Answer } from "./model.ts";
import { Spread } from "./Soon.tsx";
import { newClothesNote, takenNote } from "./notes.ts";
import { moneyRow } from "./tables.ts";

export const Money = memo(function Money({ answer, subject, tests }: { answer: Answer; subject: Subject; tests?: Row[] }) {
  const { side } = subject;
  const { money, rough } = moneyOf(subject, answer.outcome, answer.ranges);
  const rows = (lines: typeof money) => lines.map((line) => moneyRow(line, side));
  const [amounts, changes] = [money.filter((line) => line.before !== undefined), money.filter((line) => line.before === undefined)];
  const range = answer.ask.buyers === BUYERS.middle ? "Range" : "Range, if your guess is right";
  const taken = side === "buys" ? takenNote(money, tests) : undefined;
  const given = answer.ask.changes.some((c) => c.kind === "supply");
  return (
    <>
      <section className="money">
        <h2>Money</h2>
        <Table
          caption="Money, in US dollars a year"
          head={["A year, in US dollars", "Before", "Model says", range]}
          rows={rows(amounts).map(({ id, name, before, after, range }) => ({ id, name, cells: [before, after, <Spread key="range" text={range} />] }))}
        />
        {/* A gain has no "before", so these are a table of their own. */}
        <Table
          caption="Prices, gains and losses"
          head={["What changes", "Model says", range]}
          rows={rows(changes).map(({ id, name, after, range }) => ({ id, name, cells: [after, <Spread key="range" text={range} />] }))}
        />
        {taken && (
          <p className="taken">
            <b>{taken.bold}</b> {taken.text}
          </p>
        )}
        <p className="note">
          {side === "buys" && !taken && "Tariff collected is worked out from the trade on record, so what customs really collected may differ. "}
          A gain or loss is what the new prices are worth to {side === "buys" ? "buyers or sellers" : "sellers"}, counting what they no longer trade.
          {given && " It does not count what the extra clothes bring in."}
          {side === "buys" && " Added up, they are still not the world’s: other countries’ tariffs bring in a little more or less too, and nobody is counted as losing the freight that is saved when prices fall."}
        </p>
      </section>
      {rough.length > 0 && (
        <section className="money">
          <h2>Rougher guesses</h2>
          <Table
            caption="Rougher guesses, worked out beside the model"
            head={["Not part of the model", "Guess", "Range"]}
            rows={rows(rough).map(({ id, name, after, range }) => ({ id, name, cells: [after, <Spread key="range" text={range} />] }))}
          />
          <p className="note">
            {rough.some((line) => line.id === "newClothes") && `New clothes are counted from what shoppers in Angola, Malawi and Mozambique told surveys. ${newClothesNote(tests) ?? ""}`}
            {rough.some((line) => line.id === "shopPrice") && " The price in shops counts only the change at the border, as if everything a shop adds stayed the same."}
          </p>
        </section>
      )}
    </>
  );
});
