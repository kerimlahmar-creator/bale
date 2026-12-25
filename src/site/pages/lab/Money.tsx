// What the change does to money, and two rougher guesses that are not part of the model.
import { memo } from "react";
import { Table } from "../../parts/Table.tsx";
import { MINISTRY, SHOPS } from "../studies.ts";
import { moneyOf, shutsOut, type Subject } from "./answer.ts";
import type { Row } from "../../../data/scorecard.ts";
import { countedApart } from "../../../model/scenario.ts";
import { BUYERS } from "./form.ts";
import { titled, type Naming } from "./groups.ts";
import type { Answer } from "./model.ts";
import { Spread } from "./Soon.tsx";
import { newClothesNote, takenNote } from "./notes.ts";
import { moneyRow } from "./tables.ts";

export const Money = memo(function Money({ answer, subject, tests, naming }: { answer: Answer; subject: Subject; tests?: Row[]; naming: Naming }) {
  const { side } = subject;
  const { buyers } = countedApart(answer.ask);
  const { money, rough } = moneyOf(subject, answer.outcome, answer.ranges, answer.ask.changes);
  const rows = (lines: typeof money) => lines.map((line) => moneyRow(line, side, titled(buyers, naming)));
  const [amounts, changes] = [money.filter((line) => line.before !== undefined), money.filter((line) => line.before === undefined)];
  const range = answer.ask.buyers === BUYERS.middle ? "Range" : "Range, if your guess is right";
  const taken = side === "buys" ? takenNote(money, tests) : undefined;
  const given = answer.ask.changes.some((c) => c.kind === "supply");
  const counted = newClothesNote(tests);
  const [only] = subject.ids;
  const noPrice = side === "buys" && subject.ids.length === 1 && shutsOut(answer.ask.changes, only!, answer.outcome);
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
          {side === "buys" && "Tariff collected is worked out, before the change too: it is the tariff times the trade on record. What customs really collected may be far from it. "}
          A gain or loss is what the new prices {given && "and the change in what is given away "}are worth to buyers or sellers, counting what they no longer trade. Added up, they are still not the world’s:
          {side === "buys" ? " other countries’ tariffs bring in a little more or less too," : " tariffs bring in more or less too,"} and nobody is counted as losing the freight that is saved when prices fall.
          {noPrice && " There is no line for the price at the border: the model’s would count the banned clothes too, at a price that nobody pays."}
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
          {rough.some((line) => line.id === "newClothes") && (
            <p className="note">
              New clothes are counted from what shoppers in Angola, Malawi and Mozambique told surveys.
              {counted && (
                <>
                  {" "}
                  {counted[0]} <a href={`${MINISTRY.url}#page=51`}>{counted[1]}</a> {counted[2]}
                </>
              )}
            </p>
          )}
          {rough.some((line) => line.id === "shopPrice") && (
            <p className="note">
              The price in shops counts only the change at the border, as if everything a shop adds stayed the same. The guess takes the border as 30% of that price. The range takes 26% to 35%,
              from <a href={SHOPS.url}>a study of three African countries</a> that the used-clothing industry paid for.
            </p>
          )}
        </section>
      )}
    </>
  );
});
