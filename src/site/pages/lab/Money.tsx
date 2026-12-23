// What the change does to money, and two rougher guesses that are not part of the model.
import { memo } from "react";
import { Table } from "../../parts/Table.tsx";
import { moneyOf, type Subject } from "./answer.ts";
import type { Answer } from "./model.ts";
import { Spread } from "./Soon.tsx";
import { moneyRow } from "./tables.ts";

export const Money = memo(function Money({ answer, subject }: { answer: Answer; subject: Subject }) {
  const { side } = subject;
  const { money, rough } = moneyOf(subject, answer.outcome, answer.ranges);
  const rows = (lines: typeof money) => lines.map((line) => moneyRow(line, side, answer.ranges !== undefined));
  const given = answer.ask.changes.some((c) => c.kind === "supply");
  return (
    <>
      <section className="money">
        <h2>Money</h2>
        <Table
          caption="Money, in US dollars a year"
          head={["A year, in US dollars", "Before", "Model says", "Range"]}
          rows={rows(money).map(({ id, name, before, after, range }) => ({ id, name, cells: [before, after, <Spread key="range" text={range} />] }))}
        />
        <p className="note">
          {side === "buys" && "Tariff collected is worked out from the trade on record, so what customs really collected may differ. "}
          A gain or loss is what the new prices are worth to {side === "buys" ? "buyers or sellers" : "sellers"}, counting what they no longer trade.
          {given && " It does not count what the extra clothes bring in."}
          {side === "buys" && " The lines don’t add up to a total for the world: freight costs less when prices fall, and the model counts nobody as losing that."}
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
            New clothes are counted from what shoppers in Angola, Malawi and Mozambique told surveys.
            {rough.some((line) => line.id === "shopPrice") && " The price in shops counts only the change at the border, as if everything a shop adds stayed the same."}
          </p>
        </section>
      )}
    </>
  );
});
