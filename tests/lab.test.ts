// The policy lab: its ready-made cases, its form and link, and what it says beside a result.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeFlows, type RwandaRecords, type Yearly } from "../src/data/format.ts";
import { clearedIn } from "../src/data/rwanda.ts";
import type { Row, Scorecard } from "../src/data/scorecard.ts";
import { countries, labDuties, loadBase } from "../src/model/node.ts";
import { drawRanges, MIDDLE, NUMBERS } from "../src/model/draws.ts";
import { exceptions, dutyOnRecord } from "../src/model/notes.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { LAB_YEARS } from "../src/model/base.ts";
import { actorsOf, countedApart, cutOff, decode, encode } from "../src/model/scenario.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Change, Outcome, Range, Ranges, WorkerReply, WorkerRequest } from "../src/model/types.ts";
import type { StartMessage } from "../src/model/worker.ts";
import { closedTo, lostBy, membersOf, moneyOf, movedBy, partnersIn, priceOf, rowsOf, shutsOut, subjectOf } from "../src/site/pages/lab/answer.ts";
import { askOf, caseOf, CASES } from "../src/site/pages/lab/cases.ts";
import { fileFor, toLines } from "../src/site/pages/lab/csv.ts";
import { addChange, BUYERS, endDeals, inOnePart, isUnchanged, mainPart, oneTariff, partsOf, readNumber, reset, sameDuty, setDuty, setKind, setPartners, setWho, today, whoOf, type Ask } from "../src/site/pages/lab/form.ts";
import { groupOf, groupsOf, said, titled, UNIONS } from "../src/site/pages/lab/groups.ts";
import { readLink, start, writeLink } from "../src/site/pages/lab/link.ts";
import { agreeNotes, asInRwanda, banNote, closedNotes, heavierNote, hubsNote, insideNote, listsNotes, mixedNote, newClothesNote, noRowNote, onPage, onPaperNote, resellNotes, rwandaNote, silentNote, startNotes, startsApart, takenNote, weightNote, todayNotes, trackRecord, unionNote } from "../src/site/pages/lab/notes.ts";
import { askedInShort, cutOffLine, headline, inShort, lostInWords, ofPrice, rangeInWords, ruleInWords } from "../src/site/pages/lab/say.ts";
import type { Answer } from "../src/site/pages/lab/model.ts";
import { moneyRow, movedWords, shifted, spreadInTable } from "../src/site/pages/lab/tables.ts";
import { LEFT_OUT, WHO } from "../src/site/pages/globe/beside.ts";
import { stayedIn } from "../src/site/pages/scorecard/lines.ts";

const base = loadBase(LAB_YEARS, labDuties);
const ids = countries.map((c) => c.id);
const byId = new Map(countries.map((c) => [c.id, c]));
const naming = { byId, groups: groupsOf(countries) };

/** The model's middle answer to a scenario code, as the worker gives it. */
function outcome(code: string): { changes: Change[]; outcome: Outcome } {
  const scenario = decode(code, ids);
  const policy = policyFor(base, scenario);
  return { changes: scenario.changes, outcome: outcomeOf(base, policy, solve(base, policy, MIDDLE), MIDDLE) };
}
function ranges(code: string, draws = 30): Ranges {
  const scenario = decode(code, ids);
  return drawRanges(base, policyFor(base, scenario), draws, 1, countedApart(scenario));
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

describe("what stands beside the film on the front page", () => {
  const [last, congo, range, hubs, right] = LEFT_OUT.map(({ bold, text }) => `${bold} ${text}`);
  const { years, imports, toCongo, congoGot, months } = JSON.parse(readFileSync("public/data/rwanda.json", "utf8")) as RwandaRecords;
  it("whose word it is that the clothes went on to Congo", () => {
    expect(congo).toBe("Only Rwanda’s records say that it went on to Congo. DR Congo’s own have less than 5% of it. The film uses Rwanda’s, so its totals are not quite those of this page.");
    const parts = years.flatMap((year, n) => (year >= 2017 && congoGot[n] ? [congoGot[n] / toCongo[n]!] : []));
    expect(parts).toHaveLength(7);
    expect(Math.max(...parts)).toBeLessThan(0.05);
  });
  it("why Pakistan may not buy more", () => {
    expect(hubs).toMatch(/^Pakistan and Angola are the least sure part\. Pakistan sells used clothes to Kenya too/);
    const { outcome: o } = outcome(CASES[0]!.code);
    const sold = o.routes.find((r) => r.from === "PAK" && r.to === "KEN")!.tonnes;
    expect(sold.after).toBeLessThan(sold.before / 2);
    // Angola's total for 2022 is mostly one route, and more than twice what its own customs weighed.
    expect(hubs).toMatch(/hangs on one weight that looks too high\. By its own customs, it bought less than half as much in 2022\.$/);
    const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    const here = yearly.usedInTonnes.AGO![yearly.years.indexOf(2022)]!;
    expect(yearly.own.usedIn.AGO![2022]!.tonnes).toBeLessThan(here / 2);
    const file = readFileSync("public/data/flows/2022.bin");
    const f = decodeFlows(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
    const [china, angola] = ["CHN", "AGO"].map((id) => ids.indexOf(id));
    expect(f.tonnes[f.from.findIndex((from, n) => from === china && f.to[n] === angola)]! / here).toBeGreaterThan(0.75);
    // The two that Kerim names are the two that the model has gaining most.
    const gains = o.importers.map((c) => ({ id: c.id, more: c.tonnes.after - c.tonnes.before })).sort((a, b) => b.more - a.more);
    expect(gains.slice(0, 2).map((c) => c.id)).toEqual(["PAK", "AGO"]);
  });
  it("the peak before the fall, and the years after it", () => {
    const came = (year: number) => imports[years.indexOf(year)]!;
    expect(last).toBe("The fall started from a peak, and it didn’t last. June 2016 is the highest of the 48 months we have. In 2022 Rwanda brought in almost as much as in 2015.");
    expect(months.imports).toHaveLength(48);
    expect(months.imports.indexOf(Math.max(...months.imports))).toBe(12 * (2016 - months.from) + 5);
    expect(came(2017) / came(2015)).toBeLessThan(0.5);
    expect(Math.round((100 * came(2022)) / came(2015))).toBe(95);
  });
  it("the range around the number that Kerim says", () => {
    const { code } = CASES[0]!;
    const { before, after } = outcome(code).outcome.importers.find((c) => c.id === "KEN")!.tonnes;
    const { low, high } = ranges(code, 400).together!.buyers.tonnes;
    const less = (tonnes: number) => `${Math.round(100 * (1 - tonnes / before!))}%`;
    expect(readFileSync("public/film/bale.vtt", "utf8")).toContain(`The model says Kenya would buy ${less(after)} less.`);
    expect(range).toBe(`${less(after)} is the middle of a range. The model says that Kenya would buy between ${less(high)} and ${less(low)} less. Where in between is a guess about buyers.`);
  });
  it("the answer to the question in it, and whose work it is", () => {
    const { bold, text } = trackRecord((JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard).rows);
    expect(right).toBe(`${bold} ${text}`);
    expect(WHO).toContain("Claude, an AI model, wrote the code and the model");
  });
});

describe("numbers as people type them", () => {
  it.each([
    ["1.5", 1.5],
    ["1,5", 1.5],
    ["2,50", 2.5],
    [",5", 0.5],
    ["0,125", 0.125], // no thousands start with a zero
    ["1,000", 1000],
    ["12,345.5", 12345.5],
    ["99999", 99999],
    ["-5", -5],
    ["−5", -5],
    [" 1 000 ", 1000],
    ["5,", 5], // half typed
  ])("%s is %d", (typed, number) => expect(readNumber(typed)).toBe(number));
  it.each(["", "-", ",", "1.2.3", "1,5,5"])("%s is no number", (typed) => expect(readNumber(typed)).toBeUndefined());
});

describe("the page and its worker", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("leaves out a range that arrives after a newer question", async () => {
    const sent: WorkerRequest[] = [];
    const worker = {
      postMessage: (m: WorkerRequest | StartMessage) => void ("id" in m && sent.push(m)),
      terminate: () => {},
      onmessage: undefined as ((event: { data: WorkerReply }) => void) | undefined,
    };
    vi.stubGlobal("document", { documentElement: { dataset: { root: "../" } } });
    vi.stubGlobal("location", { href: "https://bale.test/lab/" });
    vi.stubGlobal("Worker", function () {
      return worker;
    });
    vi.useFakeTimers();
    const { startModel } = await import("../src/site/pages/lab/model.ts");
    const told: Answer[] = [];
    const model = startModel(labDuties, (answer) => told.push(answer), () => {});
    const reply = (data: WorkerReply) => worker.onmessage!({ data });
    const [kenya, uganda] = ["KEN.ban", "UGA.ban"].map((code) => ({ ask: { changes: decode(code, ids).changes, buyers: BUYERS.middle }, outcome: outcome(code).outcome, ranges: ranges(code, 3) }));

    model.ask(kenya!.ask);
    reply({ id: 1, kind: "outcome", outcome: kenya!.outcome, notes: [] });
    model.ask(uganda!.ask); // the worker is still at the range for Kenya
    reply({ id: 2, kind: "outcome", outcome: uganda!.outcome, notes: [] });
    vi.advanceTimersByTime(1000); // the form rests, so the range is asked for
    expect(sent.map((m) => [m.id, m.draws > 1])).toEqual([[1, true], [2, false], [3, true]]);
    const before = told.length;
    reply({ id: 1, kind: "ranges", ranges: kenya!.ranges });
    reply({ id: 2, kind: "ranges", ranges: kenya!.ranges });
    expect(told).toHaveLength(before);
    reply({ id: 3, kind: "outcome", outcome: uganda!.outcome, notes: [] });
    reply({ id: 3, kind: "ranges", ranges: uganda!.ranges });
    expect(told.at(-1)).toMatchObject({ ask: uganda!.ask, outcome: uganda!.outcome, ranges: uganda!.ranges });
    model.end();
  });
});

describe("the ready-made cases", () => {
  it.each(CASES.map((c) => [c.name, c] as const))("%s: can be read, solved and shared", (_, { code, sources = [] }) => {
    const scenario = decode(code, ids);
    expect(encode(scenario)).toBe(code);
    expect(exceptions(base, scenario)).toEqual([]); // no case tells a reader that part of it does nothing
    const policy = policyFor(base, scenario);
    const solution = solve(base, policy, MIDDLE);
    expect(solution.gap).toBeLessThan(1e-9);
    const { worldTonnes } = outcomeOf(base, policy, solution, MIDDLE);
    expect(Math.abs(worldTonnes.after - worldTonnes.before)).toBeGreaterThan(1);
    for (const { url } of sources) expect(url).toMatch(/^https:\/\//);
  });

  it("have different names", () => {
    expect(new Set(CASES.map((c) => c.name)).size).toBe(CASES.length);
  });

  it("are named only while everything is as they have it", () => {
    const name = (code: string, buyers = BUYERS.middle) => caseOf({ changes: decode(code, ids).changes, buyers }, ids)?.name;
    for (const c of CASES) expect(caseOf(askOf(c, ids), ids)).toBe(c);
    expect(name("KEN.duty.0p-2.5kg.sum.general")).toBe("Kenya does what Rwanda did");
    // The same question written differently: a rule with one part has nothing to choose between, and lists have no order.
    expect(name("KEN.duty.0p-2.5kg.max.general")).toBe("Kenya does what Rwanda did");
    expect(name("BDI-KEN-TZA-UGA.duty.0p-2.5kg.sum.general")).toBe("Four countries do what Rwanda did");
    for (const code of ["KEN.duty.0p-2.45kg.sum.general", "KEN.duty.0p-2.5kg.sum", "KEN.duty.0p-2.5kg.sum.CHN", "KEN.duty.0p-2.5kg.sum.general_UGA.ban", "KEN-UGA.duty.0p-2.5kg.sum.general", "USA.supply.1.3x"]) {
      expect(name(code), code).toBeUndefined();
    }
    expect(name("KEN.ban", 1.1)).toBeUndefined();
  });
});

describe("what is said beside a result", () => {
  const said = (code: string) => exceptions(base, decode(code, ids)).join(" ");

  it("names what a policy leaves out, whichever kind it is", () => {
    const [left, nothing] = [/other members are left out/, /nothing changes/];
    expect(said("FRA.ban")).toMatch(left);
    expect(said("FRA.ban")).not.toMatch(nothing);
    expect(said("FRA.exportBan.DEU")).toMatch(left);
    expect(said("FRA.exportBan.DEU")).toMatch(nothing);
    expect(said("CHL.ban.TUV")).toMatch(nothing);
    expect(said("FRA.supply.1.2x")).toBe(""); // more clothes from France go to its neighbors too
    expect(said("FRA.exportBan.DEU_KEN.ban")).not.toMatch(nothing); // one of the two does something
  });

  it("states the duty on record, its trade deals and any ban on paper", () => {
    expect(dutyOnRecord(undefined, " in Chad")).toBe("Duty in Chad: not known, so it counts as zero.");
    expect(dutyOnRecord(labDuties.KEN)).toMatch(/^Duty in 2023: 35% or \$0\.20 per kg, whichever is higher\. \d+ countries have a trade deal/);
    const banned = Object.values(labDuties).find((d) => d.ban)!;
    expect(dutyOnRecord(banned)).toContain(`On paper: ${banned.ban}`);
    // A tariff without any deal says so, because a missing record and a missing deal look the same.
    expect(dutyOnRecord(labDuties.PAN)).toBe("Duty in 2023: 10%. No trade deal is on record, so everyone pays this in the model.");
    for (const duty of Object.values(labDuties)) {
      const taxed = duty.percent > 0 || duty.perKg > 0;
      expect(dutyOnRecord(duty)).toMatch(duty.deals ? /ha(s|ve) a trade deal/ : duty.all ? /trade deal or not/ : taxed ? /No trade deal is on record/ : /^((?!deal).)*$/);
    }
    expect(dutyOnRecord(labDuties.TUN)).toMatch(/^Duty in 2023: \$0\.33\d? per kg\. No tariff, but a charge of 1 dinar a kilo .*\. In the model everyone pays this, trade deal or not\.$/);
  });
});

describe("whose rules change", () => {
  const actors = (code: string) => actorsOf(decode(code, ids));

  it("tells buyers from sellers, and names each once", () => {
    expect(actors("KEN-UGA.duty.50p-0kg.sum_KEN.ban.USA")).toEqual({ buyers: ["KEN", "UGA"], sellers: [] });
    expect(actors("USA.supply.1.2x_USA-CAN.exportBan.KEN_KEN.ban")).toEqual({ buyers: ["KEN"], sellers: ["USA", "CAN"] });
  });

  it("adds a group up within each draw", () => {
    const ranges = (code: string) => {
      const scenario = decode(code, ids);
      return drawRanges(base, policyFor(base, scenario), 30, 1, actorsOf(scenario));
    };
    const one = ranges("KEN.duty.0p-2.5kg.sum.general");
    const kenya = one.importers.find((c) => c.id === "KEN")!;
    expect(one.together.buyers.tonnes).toEqual(kenya.tonnes);
    expect(one.together.buyers.revenue).toEqual(kenya.revenue);
    expect(one.together.sellers.tonnes).toEqual({ low: 0, high: 0 });

    const two = ranges("KEN-UGA.duty.0p-2.5kg.sum.general");
    const [ken, uga] = ["KEN", "UGA"].map((id) => two.importers.find((c) => c.id === id)!.tonnes) as [Range, Range];
    const { low, high } = two.together.buyers.tonnes;
    expect(low / (ken.low + uga.low)).toBeCloseTo(1, 1); // about the sum, because one policy moves both the same way
    expect(high / (ken.high + uga.high)).toBeCloseTo(1, 1);
    expect(high).toBeGreaterThan(ken.high);

    const giver = ranges("USA.supply.1.2x");
    expect(giver.together.sellers.tonnes).toEqual(giver.exporters.find((c) => c.id === "USA")!.tonnes);
  }, 60_000);
});

describe("the form", () => {
  const change = (code: string) => decode(code, ids).changes[0]!;

  it("starts a tariff nobody has touched at what the next country charges today", () => {
    const kenya = setKind(change("KEN.ban"), "duty", labDuties);
    expect(kenya).toMatchObject({ exporters: "general", duty: { percent: 0.35, perKg: 0.2, rule: "max" } });
    expect(setWho(kenya, ["UGA"], labDuties)).toMatchObject({ importers: ["UGA"], duty: { percent: 0.5, perKg: 0 } });
    const mine = change("KEN.duty.0p-2.5kg.sum.general");
    expect(setWho(mine, ["UGA"], labDuties)).toMatchObject({ importers: ["UGA"], duty: { percent: 0, perKg: 2.5 } }); // the reader's own stays
    const fromUsa = change("KEN.duty.35p-0.2kg.max.USA");
    expect(setWho(fromUsa, ["UGA"], labDuties)).toEqual(change("UGA.duty.50p-0kg.sum.USA"));
    expect(setWho(fromUsa, ["KEN", "RWA"], labDuties)).toEqual(change("KEN-RWA.duty.35p-0.2kg.max.USA"));
  });

  it("changes nothing for countries with different tariffs until somebody sets one for all of them", () => {
    const kenya = change("KEN.duty.35p-0.2kg.max.general");
    const both = setWho(kenya, ["KEN", "RWA"], labDuties);
    expect(both).toEqual(change("KEN-RWA.today"));
    expect(isUnchanged({ changes: [both] }, labDuties)).toBe(true);
    expect(setWho(both, ["KEN"], labDuties)).toEqual(kenya);
    expect(setWho(both, ["DEU", "FRA"], labDuties)).toMatchObject({ kind: "duty", importers: ["DEU", "FRA"], duty: { percent: 0.053 } }); // these two charge the same

    const set = oneTariff(whoOf(both), "all", labDuties);
    expect(set).toEqual(change("KEN-RWA.duty.35p-0.2kg.max.general"));
    expect(isUnchanged({ changes: [set] }, labDuties)).toBe(false);
    expect(setWho(set, ["KEN", "RWA", "UGA"], labDuties)).toEqual(change("KEN-RWA-UGA.duty.35p-0.2kg.max.general")); // now it is the reader's own

    // Whose clothes it is about can only be said of a tariff or a ban, so naming somebody sets one.
    expect(setPartners(both, ["USA"], labDuties)).toEqual(change("KEN-RWA.duty.35p-0.2kg.max.USA"));
    expect(setPartners(both, "all", labDuties)).toEqual(both);
    expect(setKind(both, "duty", labDuties)).toEqual(both);
    expect(setKind(both, "ban", labDuties)).toEqual(change("KEN-RWA.ban"));
    expect(setKind(change("KEN-RWA.ban"), "duty", labDuties)).toEqual(both);
    expect(setKind(change("KEN-RWA.ban"), "duty", labDuties, kenya)).toEqual(both);
    expect(setKind(change("KEN-RWA.ban.USA"), "duty", labDuties, both)).toEqual(setPartners(both, ["USA"], labDuties));
    expect(setKind(change("KEN.ban"), "duty", labDuties, both)).toEqual(kenya);
  });

  it("takes a group's most common tariff, and counts those not on record", () => {
    expect(today(["DEU", "FRA"], labDuties)).toMatchObject({ same: true, unknown: 0 });
    expect(today(["BDI", "KEN", "RWA", "TZA", "UGA"], labDuties)).toMatchObject({ duty: { percent: 0.35, perKg: 0 }, same: false });
    const missing = ids.find((id) => !labDuties[id])!;
    expect(today([missing], labDuties)).toEqual({ duty: { percent: 0, perKg: 0, rule: "sum" }, same: true, unknown: 1 });
  });

  it("keeps who and whose clothes when the kind changes, as far as that makes sense", () => {
    const part = change("KEN-UGA.duty.60p-0kg.sum.USA-GBR");
    expect(setKind(part, "ban", labDuties)).toEqual(change("KEN-UGA.ban.USA-GBR"));
    expect(setKind(part, "exportBan", labDuties)).toEqual(change("KEN-UGA.exportBan"));
    // Whoever compares a tariff with a ban finds the tariff again, for the countries that are picked now.
    const [mine, ban] = [change("KEN.duty.120p-0kg.sum.general"), change("KEN.ban")];
    expect(setKind(ban, "duty", labDuties, mine)).toEqual(mine);
    expect(setKind(setWho(ban, ["UGA"], labDuties), "duty", labDuties, mine)).toEqual(change("UGA.duty.120p-0kg.sum.general"));
    expect(setKind(setPartners(ban, ["USA"], labDuties), "duty", labDuties, mine)).toEqual(change("KEN.duty.120p-0kg.sum.USA"));
    expect(setKind(ban, "duty", labDuties, endDeals(mine, true))).toEqual(endDeals(mine, true));
    expect(setKind(ban, "duty", labDuties, setKind(ban, "supply", labDuties))).toEqual(setKind(ban, "duty", labDuties));
    expect(setKind(change("USA.exportBan.KEN"), "supply", labDuties)).toEqual(change("USA.supply.1.2x"));
    expect(setPartners(change("KEN.duty.60p-0kg.sum.USA"), "all", labDuties)).toMatchObject({ exporters: "general" });
    expect(setPartners(change("KEN.ban.USA"), "all", labDuties)).toMatchObject({ exporters: "all" });
  });

  it("turns a tariff into about the same one in the other unit", () => {
    const kenya = { percent: 0.35, perKg: 0.2, rule: "max" } as const;
    expect(partsOf(kenya)).toEqual(["percent", "perKg"]);
    expect(partsOf({ percent: 0, perKg: 0, rule: "sum" })).toEqual(["percent"]);
    expect(inOnePart({ percent: 0, perKg: 2.5, rule: "sum" }, "percent", 1.25)).toEqual({ percent: 2, perKg: 0, rule: "sum" });
    expect(inOnePart({ percent: 0.5, perKg: 0, rule: "sum" }, "perKg", 1.25)).toEqual({ percent: 0, perKg: 0.63, rule: "sum" });
    expect(inOnePart(kenya, "percent", 1)).toEqual({ percent: 0.35, perKg: 0, rule: "sum" }); // the higher part stays
    expect(inOnePart(kenya, "percent", undefined)).toEqual({ percent: 0.35, perKg: 0, rule: "sum" });
    expect([mainPart(kenya, 1), mainPart(kenya, 0.5), mainPart(kenya, undefined), mainPart({ ...kenya, rule: "sum" }, 1)]).toEqual(["percent", "perKg", undefined, undefined]);
  });

  it("can go back to today's rules, and knows when it is there", () => {
    const ask: Ask = { changes: decode("KEN.ban_UGA.ban", ids).changes, buyers: 1.4 };
    const back = reset(ask, labDuties);
    expect(isUnchanged(ask, labDuties)).toBe(false);
    expect(isUnchanged(back, labDuties)).toBe(true);
    expect(back.buyers).toBe(1);
    expect(whoOf(back.changes[0]!)).toEqual(["KEN"]);
    expect(isUnchanged({ changes: [endDeals(back.changes[0]!, true)] }, labDuties)).toBe(false); // its deals end
    expect(isUnchanged(addChange(back, "UGA", labDuties), labDuties)).toBe(true);
    expect(isUnchanged(reset({ changes: decode("USA.exportBan.KEN", ids).changes, buyers: 1 }, labDuties), labDuties)).toBe(true);
  });

  it("goes back to today's rules for whoever is picked, and to the model too nothing has changed then", () => {
    const alone = ids.filter((id) => base.ids.includes(id)).map((id) => [id]);
    const several = [["KEN", "RWA"], ["RWA", "KEN"], ["KEN", "UGA", "TZA", "BDI"], ...UNIONS.map((u) => u.ids), ...naming.groups.map((g) => g.ids)];
    for (const who of [...alone, ...several]) {
      const { changes } = reset({ changes: [{ kind: "duty", importers: who, exporters: "all", duty: { percent: 3, perKg: 0, rule: "sum" } }], buyers: 1.4 }, labDuties);
      expect(changes.map(whoOf)).toEqual([who]);
      expect(isUnchanged({ changes }, labDuties)).toBe(true);
      const { before, after, banned } = policyFor(base, { changes });
      expect(after.filter((duty, r) => !sameDuty(duty, before[r]!))).toEqual([]);
      expect(banned.some(Boolean)).toBe(false);
    }
  });
});

describe("the link", () => {
  const read = (search: string) => readLink(search, ids);
  const same = (ask: Ask) => expect(read(writeLink(ask))).toEqual({ ask });

  it("gives back exactly the same scenario", () => {
    for (const { code } of CASES) same({ changes: decode(code, ids).changes, buyers: 1 });
    const kenya = decode("KEN.duty.0p-0kg.sum.general", ids).changes[0]!;
    for (const percent of [0.12345, 0.07, 0.29, 0.57, 1.1, 2.675]) same({ changes: [setDuty(kenya, { percent, perKg: 0, rule: "sum" }, ids)], buyers: 1 });
    same({ changes: [setDuty(kenya, { percent: 0.35, perKg: 0.2, rule: "max" }, ids)], buyers: 0.5 });
    same({ changes: [endDeals(kenya, true), setPartners(kenya, ["USA", "CHN"], labDuties), setKind(kenya, "supply", labDuties)], buyers: 1.6 });
    same({ changes: [setWho(reset({ changes: [kenya], buyers: 1 }, labDuties).changes[0]!, ["KEN", "RWA"], labDuties)], buyers: 1 });
  });

  it("holds only what differs from the start", () => {
    expect(writeLink(start(ids))).toBe("");
    expect(read("")).toEqual({ ask: start(ids) });
    expect(writeLink({ ...start(ids), buyers: 1.4 })).toBe("?v=1&buyers=1.4");
    expect(writeLink({ changes: decode("KEN.ban", ids).changes, buyers: 1 })).toBe("?v=1&do=KEN.ban");
  });

  it("opens the start, and says why, when it is damaged or from another version", () => {
    for (const bad of ["?do=KEN.bann", "?v=1&do=XXX.ban", "?do=KEN.ban&buyers=7", "?buyers=fast", "?do=KEN.ban_UGA.ban_TZA.ban_BDI.ban", "?do=KEN.duty.900000p-0kg.sum"]) {
      expect(read(bad)).toEqual({ ask: start(ids), trouble: "damaged" });
    }
    expect(read("?v=2&do=KEN.ban")).toEqual({ ask: start(ids), trouble: "outdated" });
  });
});

describe("groups", () => {
  it("are known by their members, in any order", () => {
    const eu = CASES.find((c) => c.code.includes("exportBan"))!.code.split(".")[0]!.split("-");
    expect(groupOf(eu.toReversed(), naming.groups)?.name).toBe("European Union");
    expect(groupOf(eu.slice(1), naming.groups)).toBeUndefined();
    expect(said(eu, naming)).toBe("the European Union");
    expect(titled(["KEN", "UGA", "TZA", "BDI"], naming)).toBe("Kenya and 3 others");
    expect(said(["KEN", "USA"], naming)).toBe("Kenya and the United States");
    expect(said(["KEN", "UGA", "TZA", "BDI", "USA"], naming)).toBe("Kenya and 4 other countries");
  });

  it("follow the lists they name", () => {
    const list = readFileSync(new URL("../data/trade-groups.csv", import.meta.url), "utf8").split("\n").find((line) => line.startsWith("P21,"))!;
    expect(naming.groups.find((g) => g.id === "group:EAC")!.ids.join(" ")).toBe(list.split(",").at(-1)!.trim());
    for (const group of naming.groups) {
      expect(group.ids.length).toBeGreaterThan(1);
      expect(decode(`${group.ids.join("-")}.ban`, ids).changes).toHaveLength(1);
    }
  });
});

describe("the sentence", () => {
  const says = (code: string, more: { unchanged?: boolean; still?: boolean } = {}) => {
    const answer = outcome(code);
    const subject = subjectOf(answer.changes, answer.outcome);
    return headline({ name: said(subject.ids, naming), side: subject.side, tonnes: subject.tonnes, changes: answer.changes, ...more });
  };
  const N = String.raw`[\d,.]+(?: million)?`;

  it.each([
    ["falls", "KEN.duty.0p-2.5kg.sum.general", `At this tariff, the model says Kenya would buy ${N} tonnes a year, down \\d+% from ${N}\\.`],
    ["rises", "UGA.duty.0p-0kg.sum", `Without a tariff, the model says Uganda would buy ${N} tonnes a year, up \\d+% from ${N}\\.`],
    ["hardly changes", "GTM.duty.40p-0kg.sum.general", `At this tariff, the model says Guatemala would buy about as much as before, which was ${N} tonnes a year\\.`],
    ["stops altogether", "KEN.ban", `With this ban, the model says Kenya would buy no used clothes, instead of ${N} tonnes a year\\.`],
    ["is about two", "KEN-UGA.duty.60p-0kg.sum.general", `If both charged this tariff, the model says Kenya and Uganda would buy ${N} tonnes a year, down \\d+% from ${N}\\.`],
    ["is about four", "KEN-UGA-TZA-BDI.duty.0p-2.5kg.sum.general", `If all 4 charged this tariff, the model says Kenya, Uganda, Tanzania and Burundi would buy ${N} .*`],
    ["is about a seller", "USA.supply.1.2x", `With 20% more given away, the model says the United States would ship ${N} tonnes a year, up \\d+% from ${N}\\.`],
    ["is about sellers", CASES.find((c) => c.code.includes("exportBan"))!.code, `If these shipments stopped, the model says the European Union would ship ${N} tonnes a year, down \\d+% from ${N}\\.`],
    ["has two causes", "KEN.ban.USA_UGA.ban", `With these changes, the model says Kenya and Uganda would buy ${N} .*`],
    ["has nothing to change", "PCN.ban", `Pitcairn(?: Islands)? bought no used clothes from 2021 to 2023, so the model has nothing to change\\.`],
  ])("%s", (_, code, sentence) => {
    expect(says(code)).toMatch(new RegExp(`^${sentence}$`));
  });

  it("says when nothing is changed, or nothing moves", () => {
    expect(says("KEN.duty.35p-0.2kg.max.general", { unchanged: true })).toMatch(/^Kenya bought [\d,]+ tonnes a year\. Nothing is changed yet\.$/);
    expect(says("KEN-RWA.today", { unchanged: true })).toMatch(/^Kenya and Rwanda bought [\d,]+ tonnes a year\. Nothing is changed yet\.$/);
    expect(says("KEN-RWA.today_UGA.ban")).toMatch(/^With these changes, the model says Kenya, Rwanda and Uganda would buy [\d,]+ tonnes a year, down \d+% from /);
    expect(says("CHL.ban.TUV", { still: true })).toMatch(/^With this ban, the model says Chile would still buy [\d,]+ tonnes a year\. Nothing changes\.$/);
  });

  it("gives the model's numbers three digits, and the recorded ones all of theirs", () => {
    const tonnes = { before: 186_199.4, after: 72_068 };
    const [change] = decode("KEN.duty.0p-2.5kg.sum.general", ids).changes;
    const kenya = (before: number, after: number) => headline({ name: "Kenya", side: "buys", tonnes: { before, after }, changes: [change!] });
    expect(kenya(tonnes.before, tonnes.after)).toBe("At this tariff, the model says Kenya would buy 72,100 tonnes a year, down 61% from 186,199.");
    expect(kenya(100, 243)).toBe("At this tariff, the model says Kenya would buy 243 tonnes a year. That is 2.4 times as much as the 100 before.");
    expect(kenya(100_000, 100)).toMatch(/ would buy 100 tonnes a year, down more than 99% from 100,000\.$/);
  });

  it("has a short form that says who, if that fits on one line of a phone", () => {
    const short = (name: string, side: "buys" | "ships", before: number, after: number, more: { unchanged?: boolean } = {}, trusted = true) =>
      inShort({ name, side, tonnes: { before, after }, ...more }, trusted);
    expect(short("Kenya", "buys", 186_199, 72_068)).toBe("Model: Kenya buys 72,100 tonnes, down 61%");
    expect(short("the European Union", "ships", 1_150_314, 1_325_826)).toBe("Model: 1.33 million tonnes, up 15%");
    expect(short("Rwanda", "buys", 13_500, 5_010, {}, false)).toBe("Not to be trusted: 5,010 tonnes, down 63%");
    expect(short("Pitcairn", "buys", 500, 0)).toBe("Model: none, down from 500 tonnes");
    expect(short("Kenya", "buys", 500, 501)).toBe("Model: hardly any change from 500 tonnes");
    expect(short("Kenya", "buys", 500, 500, { unchanged: true })).toBe("No change yet: 500 tonnes a year");
    for (const { name } of countries) expect(short(name, "buys", 186_199, 172_068).length, name).toBeLessThanOrEqual(42);
  });

  it("has the question in short, what changes first", () => {
    const short = (code: string, unchanged?: boolean) => askedInShort(decode(code, ids).changes, (who) => said(who, naming), unchanged);
    expect(short("KEN.duty.0p-2.5kg.sum.general")).toBe("Tariff of $2.50 a kilo in Kenya");
    expect(short("KEN.duty.35p-0.2kg.max.general")).toBe("Tariff of 35% or $0.20 a kilo in Kenya");
    expect(short("KEN.duty.50p-0kg.sum.CHN")).toBe("Tariff of 50% in Kenya on clothes from China");
    expect(short("KEN.duty.0p-0kg.sum")).toBe("No tariff in Kenya");
    expect(short("KEN.duty.35p-0.2kg.max.general", true)).toBe("The 2023 rules in Kenya");
    expect(short("KEN.ban")).toBe("A ban in Kenya");
    expect(short("GBR.exportBan.GHA")).toBe("No exports from the United Kingdom to Ghana");
    expect(short("USA.supply.1.2x")).toBe("20% more from the United States");
    expect(short("USA.supply.0.9x")).toBe("10% less from the United States");
    expect(short("KEN.ban_UGA.ban")).toBe("2 changes");
  });

  it("puts the range in words", () => {
    expect(rangeInWords({ low: 42_563, high: 111_756 })).toBe("With other plausible numbers: 42,600 to 112,000 tonnes.");
    // A guess makes the range narrower, and nobody knows more than before.
    expect(rangeInWords({ low: 55_010, high: 70_030 }, "reader")).toBe("If your guess is exactly right: 55,000 to 70,000 tonnes.");
    expect(rangeInWords({ low: 42_563, high: 111_756 }, "model")).toBe("With the model’s own guesses: 42,600 to 112,000 tonnes.");
    expect(rangeInWords({ low: 0, high: 0 })).toBe("Other plausible numbers give the same answer.");
    expect(rangeInWords({ low: 162_011, high: 162_049 })).toBe("Other plausible numbers give about the same answer."); // to three digits
    expect(rangeInWords({ low: 162_011, high: 162_049 }, "reader")).toBe("If your guess is exactly right: about the same answer.");
  });

  it("says where the lost tonnes go, for screens too small for the boxes", () => {
    const lost = { elsewhere: 74_212, unshipped: 39_919 };
    expect(lostInWords(lost, "Kenya", "buys")).toBe("Of the 114,000 tonnes Kenya would no longer buy, 74,200 would go to other countries and 39,900 would not be shipped.");
    expect(lostInWords(lost, "the European Union", "ships")).toBe("Of the 114,000 tonnes the European Union would no longer ship, others would ship 74,200 and nobody would ship 39,900.");
    expect(lostInWords({ elsewhere: 34_811, unshipped: 0 }, "Guatemala", "buys")).toBe("The 34,800 tonnes Guatemala would no longer buy would all go to other countries.");
    expect(lostInWords({ elsewhere: 0, unshipped: 0.25 }, "Pitcairn", "buys")).toBe("Nobody would ship the 250 kg Pitcairn would no longer buy.");
    expect(lostInWords({ elsewhere: 900, unshipped: 0 }, "Chile", "ships")).toBe("Others would ship all of the 900 tonnes Chile would no longer ship.");
  });

  it("writes a rule with two parts out", () => {
    expect(ruleInWords({ percent: 0.35, perKg: 0.2, rule: "max" })).toBe("35% of the price or $0.20 a kilo, whichever is higher");
    expect(ruleInWords({ percent: 0.1, perKg: 5.5, rule: "sum" })).toBe("10% of the price plus $5.50 a kilo");
    expect([0.002, 0.95, 0.998, 2.98].map(ofPrice)).toEqual(["Less than 1%", "About 95%", "About 100%", "About 298%"].map((x) => `${x} of the average price at the border.`));
    expect(ruleInWords({ percent: 0.053, perKg: 0, rule: "sum" })).toBe("5.3% of the price");
    expect(ruleInWords({ percent: 0, perKg: 0, rule: "sum" })).toBe("no tariff");
  });
});

describe("the slider for buyers", () => {
  // The page says that under a tariff no other number in the model matters as much. What-ifs only.
  it.each(["KEN.duty.0p-2.5kg.sum.general", "KEN-UGA-TZA-BDI.duty.0p-2.5kg.sum.general", "PAK.duty.30p-0kg.sum", "CHL.duty.25p-0kg.sum"])("is the number that matters most: %s", (code) => {
    const scenario = decode(code, ids);
    const policy = policyFor(base, scenario);
    const buyers = new Set(actorsOf(scenario).buyers);
    const bought = (one: Partial<typeof MIDDLE>) => {
      const params = { ...MIDDLE, ...one };
      return sum(outcomeOf(base, policy, solve(base, policy, params), params).importers.filter((i) => buyers.has(i.id)).map((i) => i.tonnes.after));
    };
    const moves = (name: keyof typeof NUMBERS, low: number, high: number) => Math.abs(bought({ [name]: high }) - bought({ [name]: low }));
    const rest = (Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]).filter((name) => name !== "epsilon");
    expect(rest).toHaveLength(5);
    const most = Math.max(...rest.map((name) => moves(name, NUMBERS[name].low, NUMBERS[name].high)));
    expect(moves("epsilon", BUYERS.low, BUYERS.high)).toBeGreaterThan(most);
  });
});

describe("the numbers under the sentence", () => {
  it("split what a buyer loses into two boxes that add up", () => {
    const { changes, outcome: o } = outcome("KEN.duty.0p-2.5kg.sum.general");
    const subject = subjectOf(changes, o);
    const { elsewhere, unshipped } = lostBy(subject, changes, o)!;
    expect(elsewhere + unshipped).toBeCloseTo(subject.tonnes.before - subject.tonnes.after, 6);
    expect(unshipped).toBeCloseTo(o.worldTonnes.before - o.worldTonnes.after, 6);
    const folds = partnersIn(o, subject, byId);
    expect(sum(folds.map((p) => p.amounts[0]!))).toBeCloseTo(subject.tonnes.before, 6);
    expect(sum(folds.map((p) => p.amounts[1]!))).toBeCloseTo(subject.tonnes.after, 6);

    // Those who buy more and the box "goes to other countries" are the same tonnes, but for a few who buy a little less.
    const moved = movedBy(changes, subject, o, 12);
    expect(moved).toMatchObject({ way: "more", arrows: "elsewhere" });
    expect(moved.routes).toHaveLength(12);
    expect(moved.countries).toHaveLength(8);
    expect((sum(moved.countries.map((c) => c.tonnes)) + moved.others.tonnes) / elsewhere).toBeCloseTo(1, 3);
    expect(moved.countries.some((c) => c.id === "KEN") || moved.routes.some((r) => r.to === "KEN")).toBe(false);
    expect(moved.drawn).toBeLessThan(moved.all);
  });

  it("have no boxes when trade grows, or when both sides change", () => {
    for (const code of ["UGA.duty.0p-0kg.sum", "USA.supply.1.2x", "KEN.ban.USA_USA.supply.1.2x"]) {
      const { changes, outcome: o } = outcome(code);
      expect(lostBy(subjectOf(changes, o), changes, o)).toBeUndefined();
    }
  });

  it("show who pays for a tariff cut, and who gets less when a seller stops", () => {
    const cut = outcome("KEN.duty.0p-0kg.sum");
    expect(movedBy(cut.changes, subjectOf(cut.changes, cut.outcome), cut.outcome, 12)).toMatchObject({ way: "less", arrows: "here" });
    const stop = outcome("USA.exportBan");
    const lost = movedBy(stop.changes, subjectOf(stop.changes, stop.outcome), stop.outcome, 12);
    expect(lost).toMatchObject({ way: "less", arrows: "lost" });
    expect(lost.routes.every((r) => r.from === "USA" && r.tonnes < 0)).toBe(true);
  });

  it("give a cut-off buyer a line of its own", () => {
    const { changes, outcome: o } = outcome("USA-CAN.exportBan.KEN");
    expect(cutOff(changes)).toEqual(["KEN"]);
    const kenya = o.importers.find((c) => c.id === "KEN")!.tonnes;
    const gap = sum(o.routes.filter((r) => r.to === "KEN" && ["USA", "CAN"].includes(r.from)).map((r) => r.tonnes.before));
    expect(cutOffLine("Kenya", kenya, gap)).toMatch(/^Kenya would buy [\d,]+ tonnes a year instead of [\d,]+\. Other sellers would make up \d+% of the [\d,]+ tonnes it would lose\.$/);
    expect(cutOffLine("Kenya", { before: 10, after: 0 }, 10)).toBe("Kenya would buy none, instead of 10 tonnes a year.");
    // The buyer that is cut off is not one of those who gain.
    expect(movedBy(changes, subjectOf(changes, o), o, 12).countries.some((c) => c.id === "KEN")).toBe(false);
  });

  it("take a group's range from the model, never from its members", () => {
    const code = "KEN-UGA.duty.0p-2.5kg.sum.general";
    const { changes, outcome: o } = outcome(code);
    const all = ranges(code);
    const subject = subjectOf(changes, o);
    const { money, rough } = moneyOf(subject, o, all);
    expect(money.find((l) => l.id === "value")!.range!.low).toBe(all.together.buyers.value.low * 1000);
    expect(money.find((l) => l.id === "sellers")!.range!.low).toBe(all.worldSellers.low * 1000); // everyone who sells
    expect([...money, ...rough].some((l) => l.unit === "times")).toBe(false); // prices don't add up
    expect(membersOf("buys", subject.ids, o, all).map((m) => m.id)).toEqual(["KEN", "UGA"]);
    const one = outcome("KEN.duty.0p-2.5kg.sum.general");
    expect(moneyOf(subjectOf(one.changes, one.outcome), one.outcome).money.map((l) => l.id)).toEqual(["value", "revenue", "price", "buyers", "others", "sellers"]);
    // Everybody who buys is on one of the two lines.
    const gains = money.filter((l) => l.id === "buyers" || l.id === "others").map((l) => l.after);
    expect(sum(gains)).toBeCloseTo(1000 * sum(o.importers.map((c) => c.buyers)));
    expect(money.find((l) => l.id === "others")!.range!.low).toBe(all.otherBuyers.low * 1000);
    const ban = outcome("KEN.ban");
    expect(moneyOf(subjectOf(ban.changes, ban.outcome), ban.outcome).money.map((l) => l.id)).not.toContain("price"); // nobody pays one
  });

  it("show who gains and who loses on both sides, also when it is the sellers who change something", () => {
    const answer = (code: string) => {
      const { changes, outcome: o } = outcome(code);
      const { buyers } = countedApart({ changes });
      const { money } = moneyOf(subjectOf(changes, o), o, ranges(code), changes);
      const line = (id: string) => money.find((l) => l.id === id)?.after ?? 0;
      // Everybody is on one of the lines, and each range has its number in it.
      expect(line("sellers") + line("otherSellers")).toBeCloseTo(1000 * sum(o.exporters.map((c) => c.sellers)));
      expect(line("buyers") + line("others") + line("allBuyers")).toBeCloseTo(1000 * sum(o.importers.map((c) => c.buyers)));
      for (const { id, after, range } of money) {
        expect(after, `${code} ${id}`).toBeGreaterThanOrEqual(range!.low);
        expect(after, `${code} ${id}`).toBeLessThanOrEqual(range!.high);
      }
      return { line, o, names: money.map((l) => moneyRow(l, "ships", titled(buyers, naming)).name).slice(-4) };
    };
    const stop = answer("USA.exportBan.GTM");
    expect(stop.names).toEqual(["Sellers’ gain or loss", "Sellers’ gain or loss, elsewhere", "Buyers’ gain or loss, Guatemala", "Buyers’ gain or loss, elsewhere"]);
    expect(stop.line("buyers")).toBe(1000 * stop.o.importers.find((c) => c.id === "GTM")!.buyers);
    // docs/MODEL.md, section 13.
    expect(stop.line("buyers") / stop.line("sellers")).toBeGreaterThan(3);
    expect(answer(CASES.find((c) => c.code.includes("exportBan"))!.code).names).toContain("Buyers’ gain or loss, United Arab Emirates");
    expect(answer("USA.exportBan.KEN-UGA-RWA").names).toContain("Buyers’ gain or loss, Kenya and 2 others");
    expect(answer("USA.supply.1.2x").names).toEqual(["Price at their ports", "Sellers’ gain or loss", "Sellers’ gain or loss, elsewhere", "Buyers’ gain or loss, worldwide"]);
    // In an answer about buyers, only they are apart.
    expect(countedApart({ changes: decode("KEN.ban_USA.exportBan.UGA", ids).changes }).buyers).toEqual(["KEN"]);
    expect(countedApart({ changes: decode("USA.exportBan.UGA_KEN.ban", ids).changes }).buyers).toEqual(["KEN", "UGA"]);
  });

  it("give no price where a ban shuts out some suppliers, because nobody pays the one in the index", () => {
    const lines = (code: string) => {
      const { changes, outcome: o } = outcome(code);
      const { money, rough } = moneyOf(subjectOf(changes, o), o, undefined, changes);
      return { o, prices: [...money, ...rough].filter((l) => l.unit === "times").map((l) => l.id), out: shutsOut(changes, subjectOf(changes, o).ids[0]!, o) };
    };
    const ghana = lines("GHA.ban.GBR");
    expect(ghana).toMatchObject({ prices: [], out: true });
    // docs/MODEL.md, section 13: the index, and what the clothes that still come cost.
    const { borderPrice, value } = ghana.o.importers.find((c) => c.id === "GHA")!;
    expect(Math.round(100 * (borderPrice - 1))).toBe(53);
    expect(value.after / ghana.o.atOldPrices.buys.GHA!.after).toBeGreaterThan(1);
    expect(value.after / ghana.o.atOldPrices.buys.GHA!.after).toBeLessThan(1.01);
    expect(lines("KEN.duty.35p-0kg.sum_USA.exportBan.KEN")).toMatchObject({ prices: [], out: true });
    expect(lines("KEN.duty.0p-2.5kg.sum.general")).toMatchObject({ prices: ["price", "shopPrice"], out: false });
    expect(lines("KEN.duty.35p-0kg.sum_USA.exportBan.UGA")).toMatchObject({ prices: ["price", "shopPrice"], out: false });
    expect(lines("KEN.ban")).toMatchObject({ prices: [], out: false }); // nothing is bought at all
  });

  it("know what a kilo costs at the border", () => {
    const { outcome: o } = outcome("KEN.ban");
    const { value, tonnes } = o.importers.find((c) => c.id === "KEN")!;
    expect(priceOf(["KEN"], o)).toBeCloseTo((value.before / tonnes.before) * 1.1, 9);
    expect(priceOf(["PCN"], o)).toBeUndefined();
  });
});

// From the model's answer to the words on the screen. Everything expected here is read from the model's own result and
// written out again by the few lines below, so that a swapped column, a lost minus or another line's number shows.
describe.each([
  { is: "a loss", code: "KEN.duty.0p-2.5kg.sum.general", start: "At this tariff", way: "down", sign: -1 },
  { is: "a gain", code: "KEN.duty.0p-0kg.sum", start: "Without a tariff", way: "up", sign: 1 },
])("$is, as the lab says it", ({ code, start: opening, way, sign }) => {
  const { changes, outcome: o } = outcome(code);
  const all = ranges(code);
  const subject = subjectOf(changes, o);
  const kenya = o.importers.find((c) => c.id === "KEN")!;
  const spread = all.importers.find((c) => c.id === "KEN")!;
  const growth = (c: { tonnes: { before: number; after: number } }) => c.tonnes.after - c.tonnes.before;

  const three = (x: number) => Number(Math.abs(x).toPrecision(3)).toLocaleString("en-US");
  /** The model counts in thousands of dollars. */
  const dollars = (x: number) => (Math.abs(x) < 0.0005 ? "$0" : `$${three(x / 1000)}m`);
  const plus = (x: number, text: string) => `${x < 0 ? "−" : "+"}${text}`;
  const gain = (x: number) => plus(x, dollars(x));
  const percent = (times: number) => {
    const by = Math.abs(times - 1) * 100;
    return plus(times - 1, `${by < 9.95 ? by.toFixed(1) : three(Math.round(by))}%`);
  };
  const between = ({ low, high }: Range, write: (x: number) => string) => (write(low) === write(high) ? write(low) : `${write(low)} to ${write(high)}`);
  const plain = (text = "") => text.replaceAll("\u00A0", " ");

  it("goes the right way", () => {
    expect(Math.sign(growth(kenya))).toBe(sign);
    expect(Math.sign(kenya.buyers)).toBe(sign); // dearer clothes are a loss to those who buy them
    expect(Math.sign(1 - kenya.shopPrice)).toBe(sign);
  });

  it("has the model's tonnes and range in its sentences", () => {
    const told = { name: "Kenya", side: subject.side, tonnes: subject.tonnes, changes, unchanged: false, still: false };
    const by = Math.round(Math.abs(growth(kenya) / kenya.tonnes.before) * 100);
    const [before, after] = [Math.round(kenya.tonnes.before).toLocaleString("en-US"), three(kenya.tonnes.after)];
    expect(headline(told)).toBe(`${opening}, the model says Kenya would buy ${after} tonnes a year, ${way} ${by}% from ${before}.`);
    expect(inShort(told)).toBe(`Model: Kenya buys ${after} tonnes, ${way} ${by}%`);
    expect(rangeInWords(all.together.buyers.tonnes)).toBe(`With other plausible numbers: ${three(spread.tonnes.low)} to ${three(spread.tonnes.high)} tonnes.`);
  });

  it("has the model's tonnes in its two bales, for each supplier", () => {
    const suppliers = partnersIn(o, subject, byId);
    expect(suppliers.length).toBeGreaterThan(100);
    for (const { country, amounts } of suppliers) {
      const { before, after } = o.routes.find((r) => r.from === country.id && r.to === "KEN")!.tonnes;
      expect(amounts, country.id).toEqual([before, after]);
    }
    const [before, after] = [0, 1].map((k) => sum(rowsOf(subject, o, byId).map((r) => r.amounts[k]!)));
    expect(before! / kenya.tonnes.before).toBeCloseTo(1, 9);
    expect(after! / kenya.tonnes.after).toBeCloseTo(1, 9);
  });

  it("has the model's money in its tables, before and after the right way round", () => {
    const { money, rough } = moneyOf(subject, o, all);
    const table = [...money, ...rough].map((line) => {
      const { name, before, after, range } = moneyRow(line, "buys");
      return [name, before, plain(after), plain(range)];
    });
    const sellers = sum(o.exporters.map((c) => c.sellers));
    const others = sum(o.importers.filter((c) => c.id !== "KEN").map((c) => c.buyers));
    const [some, most] = [spread.newClothes.low, spread.newClothes.high];
    expect(table).toEqual([
      ["Value of imports, before freight", dollars(kenya.value.before), dollars(kenya.value.after), between(spread.value, dollars)],
      ["Tariff collected", dollars(kenya.revenue.before), dollars(kenya.revenue.after), between(spread.revenue, dollars)],
      ["Price at the border, tariff included", "", percent(kenya.borderPrice), between(spread.borderPrice, percent)],
      ["Buyers’ gain or loss", "", gain(kenya.buyers), between(spread.buyers, gain)],
      ["Buyers’ gain or loss, elsewhere", "", gain(others), between(all.otherBuyers, gain)],
      ["Sellers’ gain or loss, worldwide", "", gain(sellers), between(all.worldSellers, gain)],
      // The other way round it could take away more new clothes than a country buys.
      ...(sign < 0 ? [["New clothes bought instead", "", `${three(kenya.newClothes)} t`, `${three(some)} to ${three(most)} t`]] : []),
      ["Price in shops", "", percent(kenya.shopPrice), between(spread.shopPrice, percent)],
    ]);
    // A range is about the same thing as the number beside it, so it has that number in it.
    for (const { id, after, range } of [...money, ...rough]) {
      expect(after, id).toBeGreaterThanOrEqual(range!.low);
      expect(after, id).toBeLessThanOrEqual(range!.high);
    }
  });

  it("names the countries that the model moves most, and draws the routes from seller to buyer", () => {
    const moved = movedBy(changes, subject, o, 12);
    // When Kenya buys less, others buy more, and the other way round.
    const others = o.importers.filter((c) => c.id !== "KEN").sort((a, b) => sign * (growth(a) - growth(b)));
    expect(moved.countries.map((c) => [c.id, plain(shifted(c.tonnes))])).toEqual(others.slice(0, 8).map((c) => [c.id, plus(-sign, `${three(growth(c))} t`)]));
    const growing = o.routes.filter((r) => (r.to === "KEN") === sign > 0 && growth(r) > 0).sort((a, b) => growth(b) - growth(a));
    expect(moved.routes).toEqual(growing.slice(0, 12).map((r) => ({ from: r.from, to: r.to, tonnes: growth(r) })));
  });

  it("is in the file as the model has it, for every country", () => {
    const lines = toLines({ ask: { changes, buyers: 1 }, link: "", outcome: o, ranges: all, careful: [] }, naming);
    const top = lines.findIndex((l) => l[0] === "country");
    expect(lines[top]).toEqual(["country", "code", "as", "before", "after", "low", "high"]);
    const written = new Map(lines.slice(top + 1).map((l) => [`${l[2]} ${l[1]}`, l.slice(3)]));
    expect(written.size).toBe(o.importers.length + o.exporters.length);
    const check = (as: string, list: { id: string; tonnes: { before: number; after: number } }[], spreads: { id: string; tonnes: Range }[]) => {
      for (const { id, tonnes } of list) {
        const { low, high } = spreads.find((r) => r.id === id)!.tonnes;
        expect(written.get(`${as} ${id}`), `${as} ${id}`).toEqual([tonnes.before, tonnes.after, low, high].map((x) => expect.closeTo(x, 2))); // the file goes to the kilo
      }
    };
    check("buyer", o.importers, all.importers);
    check("seller", o.exporters, all.exporters);
  });
});

describe("the tables", () => {
  it("write recorded amounts in full, and the model's with three digits", () => {
    expect(moneyRow({ id: "value", unit: "dollars", before: 168_791_234, after: 64_412_345, range: { low: 38_201_000, high: 102_712_000 } }, "buys")).toEqual({
      id: "value",
      name: "Value of imports, before freight",
      before: "$169m",
      after: "$64.4m",
      range: "$38.2m to $103m",
    });
    expect(moneyRow({ id: "price", unit: "times", after: 2.561, range: { low: 2.532, high: 2.584 } }, "buys")).toMatchObject({ before: "", after: "+156%", range: "+153% to +158%" });
    expect(moneyRow({ id: "price", unit: "times", after: 0.9971 }, "ships")).toMatchObject({ name: "Price at their ports", after: "−0.3%" });
    expect(moneyRow({ id: "buyers", unit: "dollars", after: -236_123_456, range: { low: -301_000_000, high: 2_000 } }, "buys")).toMatchObject({ after: "−$236m", range: "−$301m to +$0.002m" });
  });

  it("say it the other way around when shoppers buy fewer new clothes", () => {
    expect(moneyRow({ id: "newClothes", unit: "tonnes", after: 51_412, range: { low: 20_100, high: 81_400 } }, "buys")).toMatchObject({ name: "New clothes bought instead", after: "51,400\u00A0t", range: "20,100 to 81,400\u00A0t" });
    expect(moneyRow({ id: "newClothes", unit: "tonnes", after: -4_120, range: { low: -8_140, high: -2_010 } }, "buys")).toMatchObject({ name: "New clothes no longer bought", after: "4,120\u00A0t", range: "2,010 to 8,140\u00A0t" });
    expect(moneyRow({ id: "newClothes", unit: "tonnes", after: 410, range: { low: -120, high: 900 } }, "buys").range).toBe("−120\u00A0t to +900\u00A0t"); // it may only wrap after "to"
  });

  it("give a change its direction, unless it is next to nothing", () => {
    const plain = (text: string) => text.replaceAll("\u00A0", " ");
    expect([7_712, -7_712, 0.25, 0.0004, 0].map((x) => plain(shifted(x)))).toEqual(["+7,710 t", "−7,710 t", "+0.3 t", "<0.1 t", "none"]);
    expect(plain(spreadInTable({ low: 41_234, high: 115_678 }))).toBe("41,200 to 116,000 t");
    expect(spreadInTable({ low: 0, high: 0 })).toBe("none");
    expect(plain(spreadInTable({ low: 162_011, high: 162_049 }))).toBe("162,000 t");
  });

  it("name what the globe shows, and how much of it", () => {
    const words = (code: string, name: string, routes = 12) => {
      const { changes, outcome: o } = outcome(code);
      return movedWords(movedBy(changes, subjectOf(changes, o), o, routes), name, changes[0]!);
    };
    expect(words("KEN.ban", "Kenya")).toEqual({
      title: "Where it would go instead",
      head: ["Buys more", "Model adds"],
      filled: "In black: Kenya.",
      under: expect.stringMatching(/^Arrows point to the buyer\. These 12 routes grow most, with \d+% of all the growth\.$/),
    });
    expect(words("USA.supply.1.2x", "the United States").title).toBe("Where the extra would go");
    expect(words("KEN.duty.0p-0kg.sum", "Kenya")).toMatchObject({ title: "Where the extra would come from", head: ["Buys less", "Model takes away"], under: expect.stringContaining("These 12 routes to Kenya grow most") });
    expect(words("USA.exportBan", "the United States", 1)).toMatchObject({ title: "Who would get less", under: expect.stringMatching(/^Arrows point to the buyer\. This route shrinks most, with \d+% of all the loss\.$/) });
  });
});

describe("notes appear only when they apply", () => {
  it("today's tariff: its year if old, its note, its ban on paper, and when it is not known", () => {
    expect(todayNotes(["KEN"], labDuties, naming)).toEqual(["Tariff in 2023: 35% or $0.20 a kilo, whichever is higher. 4 countries have a trade deal and may pay less."]);
    expect(todayNotes(["RWA"], labDuties, naming)).toEqual(["Tariff in 2023: $2.50 a kilo. Used shoes pay $5.00 a kilo. 4 countries have a trade deal and may pay less."]);
    const old = Object.entries(labDuties).find(([, d]) => d.year < 2021)!;
    expect(todayNotes([old[0]], labDuties, naming)[0]).toMatch(new RegExp(`^Tariff in ${old[1].year}: `));
    const banned = Object.entries(labDuties).find(([, d]) => d.ban)!;
    expect(todayNotes([banned[0]], labDuties, naming)[0]).toContain(`On paper: ${onPage(banned[1].ban!)}`);
    const missing = ids.find((id) => !labDuties[id] && base.ids.includes(id))!;
    expect(todayNotes([missing], labDuties, naming)[0]).toMatch(/^We could not find a tariff for .*, so the model starts from zero\.$/);
    // For several countries too it says of when that is: Uganda has raised its tariff since.
    expect(todayNotes(["DEU", "FRA"], labDuties, naming)[0]).toBe("In 2023 they all charged the same: 5.3% of the price.");
    expect(todayNotes(["KEN", "UGA"], labDuties, naming)).toEqual(["In 2023 they charged different tariffs: 35% or $0.20 a kilo in Kenya and 50% in Uganda."]);
    expect(todayNotes(["ZAF", "BWA"], labDuties, naming)[0]).toMatch(/^In 2017 they all charged the same: 60% of the price/);
    expect(todayNotes(["ZAF", "KEN"], labDuties, naming)[0]).toMatch(/^By records from 2017 to 2023, they charged different tariffs: /);
    const none = ids.filter((id) => !labDuties[id] && base.ids.includes(id)).slice(0, 2);
    expect(todayNotes(none, labDuties, naming)).toEqual(["We could not find a tariff for 2 of them, so the model starts from zero there."]);
    expect(todayNotes(["KEN", "UGA", none[0]!], labDuties, naming)).toEqual([
      "In 2023 they charged different tariffs: 35% or $0.20 a kilo in Kenya and 50% in Uganda.",
      "We could not find a tariff for 1 of them, so the model starts from zero there.",
    ]);
    const free = Object.keys(labDuties).find((id) => labDuties[id]!.year === 2023 && !labDuties[id]!.percent && !labDuties[id]!.perKg)!;
    expect(todayNotes([free, none[0]!], labDuties, naming)[0]).toBe("In 2023 those on record all charged the same: no tariff.");
    expect(todayNotes(naming.groups.find((g) => g.name === "Sub-Saharan Africa")!.ids, labDuties, naming)[0]).toBe("By records from 2017 to 2023, they charged different tariffs. The most common was 20% of the price.");
  });

  it("a member of the European Union can't act alone", () => {
    expect(unionNote(["DEU"], "duty", naming)).toBe("EU countries don’t tax each other’s goods. This changes imports from outside the EU. They also share one tariff, so Germany could not change it alone.");
    expect(unionNote(["DEU"], "ban", naming)).not.toContain("alone");
    expect(unionNote(naming.groups.find((g) => g.name === "European Union")!.ids, "duty", naming)).toBeUndefined();
  });

  it("nor can a member of another customs union, unless the rest agree", () => {
    const agree = (code: string) => agreeNotes(decode(code, ids).changes, naming);
    expect(agree("KEN.duty.0p-2.5kg.sum.general")).toEqual(["Kenya shares one tariff with the rest of the East African Community, which has to agree to an exception. It did for Rwanda in 2016."]);
    expect(agree("KEN-UGA-USA.duty.0p-2.5kg.sum.general")[0]).toMatch(/^Kenya and Uganda share one tariff with the rest of the East African Community, /);
    expect(agree("BWA.duty.0p-2.5kg.sum.general")).toEqual(["Botswana shares one tariff with the rest of the Southern African Customs Union, which has to agree to an exception."]);
    // One change can take in members of two unions.
    expect(agree("KEN-ZAF.duty.0p-2.5kg.sum.general")).toEqual([
      "Kenya shares one tariff with the rest of the East African Community, which has to agree to an exception. It did for Rwanda in 2016.",
      "South Africa shares one tariff with the rest of the Southern African Customs Union, which has to agree to an exception.",
    ]);
    const together = naming.groups.find((g) => g.name === "East African Community")!.ids.join("-");
    for (const code of [`${together}.duty.0p-2.5kg.sum.general`, "KEN.ban", "KEN.supply.1.2x", "KEN.exportBan", "USA.duty.0p-2.5kg.sum.general", "DEU.duty.0p-2.5kg.sum.general"]) {
      expect(agree(code), code).toEqual([]);
    }
    expect(unionNote(["KEN"], "duty", naming)).toBeUndefined(); // the form has no room for it
    for (const { ids: theirs, said: name } of UNIONS) for (const id of theirs) expect(naming.byId.has(id), `${id} in ${name}`).toBe(true);
  });

  it("what the guess about new clothes is worth, from Rwanda", () => {
    const { rows } = JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard;
    expect(newClothesNote(rows)!.join(" ")).toBe(
      "For Rwanda’s tariff of 2016 the same sum says 7,300 tonnes more a year. Next to 2015, its trade ministry has about 1,000 more of four kinds of clothes. " +
        "What Rwanda told the United Nations has about 3,900 more of all kinds, but much of that weight is an estimate. So this may be far too high.",
    );
    // The same from the two files, and how much the UN had to estimate.
    const csv = (file: string) => new Map(readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => l.split(",").map(Number)).map(([year, ...cells]) => [year!, cells]));
    const [four, all] = [csv("data/rwanda-new-clothes.csv"), csv("data/rwanda-all-new-clothes.csv")];
    const more = (tonnes: (year: number) => number) => sum([2017, 2018, 2019].map(tonnes)) / 3 - tonnes(2015);
    expect(more((y) => sum(four.get(y)!))).toBeCloseTo(986, -1);
    expect(more((y) => all.get(y)![1]!)).toBeCloseTo(3934, -1);
    for (const year of [2015, 2016, 2017, 2018]) expect(all.get(year)![2]! / all.get(year)![1]!, `${year}`).toBeGreaterThan(0.4);
    expect(newClothesNote(undefined)).toBeUndefined();
  });

  it("when those who would buy more also resell", () => {
    const { outcome: o } = outcome("KEN.duty.0p-2.5kg.sum.general");
    const less = (id: string) => {
      const { before, after } = o.exporters.find((c) => c.id === id)!.tonnes;
      return Number((before - after).toPrecision(3)).toLocaleString("en-US");
    };
    expect(hubsNote(["PAK", "AGO", "ARE"], o, naming)).toBe(
      `Pakistan and the United Arab Emirates also resell. In this answer they sell ${less("PAK")} and ${less("ARE")} tonnes less a year. ` +
        "The model does not see that they would then need less, so don’t count on them buying more.",
    );
    expect(hubsNote(["PAK"], o, naming)).toBe(
      `Pakistan also resells. In this answer it sells ${less("PAK")} tonnes less a year. The model does not see that it would then need less, so don’t count on it buying more.`,
    );
    expect(hubsNote(["AGO", "UGA"], o, naming)).toBeUndefined();
  });

  it("when a change is larger than anything the model was tested on", () => {
    const { rows } = JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard;
    const plain = trackRecord(rows).text;
    expect(trackRecord(rows, { before: 100, after: 39 }).text).toBe(
      `${plain} In those tests the model moves trade by 8% to 22%, and here by 61%. Nothing this large was tested.`,
    );
    for (const after of [100, 110, 85]) expect(trackRecord(rows, { before: 100, after }).text).toBe(plain);
    expect(trackRecord(rows, { before: 0, after: 0 }).text).toBe(plain);
  });

  it("where the model says a tariff brings in more, what Rwanda’s brought in", () => {
    const { rows } = JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard;
    const { model, happened, later } = rows.find((r) => r.collected)!.collected!;
    const less = (x: number) => `${Math.round(100 * (1 - Math.exp(x)))}% less`;
    const note = (code: string, tests?: Row[]) => {
      const { changes, outcome: o } = outcome(code);
      return takenNote(moneyOf(subjectOf(changes, o), o).money, tests);
    };
    const rise = "KEN.duty.0p-2.5kg.sum.general";
    expect(note(rise, rows)).toEqual({
      bold: "Don’t count on the tariff collected.",
      text:
        `The model taxes every bale that still comes in. For Rwanda it says that the tariff brings in ${Math.exp(model).toFixed(1)} times as much as in 2013 to 2015. ` +
        `By the tonnes that Rwanda’s customs cleared to stay there, it brought in ${less(happened)} in 2017 to 2019 than in 2015, and about as much in 2020 and 2021. ` +
        "That count ends in 2021. Far more stayed in 2022 and 2023, and it isn’t known how much tariff was paid on that.",
    });
    const own = JSON.parse(readFileSync("public/data/rwanda.json", "utf8")) as RwandaRecords;
    expect(own.years.filter((y) => clearedIn(own, y) > 0).at(-1)).toBe(2021);
    const [least, most] = [Math.min(...[2022, 2023].map((y) => stayedIn(own, y))), Math.max(...[2017, 2018, 2019, 2020, 2021].map((y) => stayedIn(own, y)))];
    expect(least / most).toBeGreaterThan(1.7); // "far more"
    // Six percent less with a tenth guessed for freight, and six percent more with the price that Rwanda's customs have.
    expect(less(later.happened)).toBe("6% less");
    expect(note(rise)).toBeUndefined(); // the scores did not load
    expect(note("KEN.duty.0p-0kg.sum.general", rows)).toBeUndefined(); // no tariff brings in nothing
    expect(note("KEN.ban", rows)).toBeUndefined();
  });

  it("a country that sent no report of its own in the years the model starts from", () => {
    expect(silentNote(["BGD"], naming)).toMatch(/^World trade records have no report from Bangladesh itself for 20\d\d to 20\d\d, only what its partners reported, so some trade may be missing\.$/);
    expect(silentNote(["KEN", "SSD", "SOM"], naming)).toBe(
      "World trade records have no report from South Sudan and Somalia themselves for some or all of 2021 to 2023, only what their partners reported, so some of their trade may be missing.",
    );
    expect(silentNote(countries.map((c) => c.id), naming)).toMatch(/^World trade records have no report from \d\d of these countries themselves for some or all of 2021 to 2023/);
    expect(silentNote(["KEN", "UGA"], naming)).toBeUndefined();
  });
  it("names the members of a group that its table leaves out", () => {
    const buys = { ids: ["KEN", "MYT", "UGA"], side: "buys" as const };
    expect(noRowNote(buys, ["KEN", "UGA"], naming)).toBe("Mayotte has no row: the records have nothing that it bought from 2021 to 2023.");
    expect(noRowNote({ ...buys, side: "ships" }, ["KEN"], naming)).toBe("Mayotte and Uganda have no row: the records have nothing that they shipped from 2021 to 2023.");
    expect(noRowNote(buys, ["KEN", "MYT", "UGA"], naming)).toBeUndefined();
    // Its warning says that most of what it bought in 2023 is left out.
    expect(silentNote(["RWA"], naming)).toBeUndefined();
  });

  it("what only one side wrote down, and what its own customs counted, in the years the model starts from", () => {
    const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    const flows = LAB_YEARS.map((year) => {
      const file = readFileSync(`public/data/flows/${year}.bin`);
      return decodeFlows(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
    });
    const start = { atlas: { countries, yearly, byId }, years: LAB_YEARS, flows };
    const notes = (side: "buys" | "ships", ...who: string[]) => listsNotes({ side, ids: who }, start, naming);
    const note = (side: "buys" | "ships", ...who: string[]) => {
      expect(notes(side, ...who)).toHaveLength(1);
      return notes(side, ...who)[0];
    };
    expect(note("buys", "UGA")).toBe("The lists of China and the United States for 2021 to 2023 have less than half of what came from them. The rest is only what Uganda wrote down.");
    expect(note("buys", "PAK")).toBe("The United States’ own lists for 2021 to 2023 have less than half of what came from there. The rest is only what Pakistan wrote down.");
    expect(note("ships", "CHN")).toBe("For 25% of this trade, China’s own lists for 2021 to 2023 have less than half, or nothing. The rest is only what the buyers wrote down.");
    expect(note("buys", "KEN", "UGA", "TZA")).toBe("For 31% of this trade, one side’s own lists for 2021 to 2023 are missing or have less than half. The rest is only what the other side wrote down.");
    expect(note("buys", "IND")).toBe("For 26% of this trade, India’s own lists for 2021 to 2023 have less than half, or nothing. The rest is only what the sellers wrote down.");
    // What its own customs counted. The years this has said it of are not in the share under it.
    expect(note("buys", "AGO")).toBe("Angola’s own customs have less than half of what the model starts from in 2022.");
    expect(note("buys", "NGA")).toBe("Nigeria’s own customs have almost none of what the model starts from in 2021 to 2023. The rest is only what the sellers wrote down.");
    expect(note("buys", "BLR")).toBe("Belarus’ own customs have more than twice what the model starts from in 2021.");
    expect(note("buys", "MEX")).toBe("Mexico’s own customs have none of what the model starts from in 2021 to 2023. It is only what the sellers wrote down.");
    expect(notes("buys", "PHL")).toEqual([
      "The Philippines’ own customs have less than half of what the model starts from in 2022. The rest is only what the sellers wrote down.",
      "For 21% of this trade, the Philippines’ own lists for 2021 and 2023 have less than half, or nothing. The rest is only what the sellers wrote down.",
    ]);
    expect(notes("buys", "GHA")).toEqual([]);
    expect(listsNotes({ side: "buys", ids: ["UGA"] }, undefined, naming)).toEqual([]); // on its way, or it did not load
  });

  it("which of the countries that buy more it starts too high or too low", () => {
    const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    const under = (...who: string[]) => startsApart(who, { yearly }, naming);
    // Under the case the lab opens on.
    expect(under("PAK", "AGO", "UGA", "GHA")).toEqual(["Angola’s own customs have less than half of what the model starts from in 2022, so its number may be too large."]);
    expect(under("NGA", "AGO", "BLR")).toEqual([
      "The own customs of Nigeria (2021 to 2023) and Angola (2022) have less than half of what the model starts from, so their numbers may be too large.",
      "Belarus’ own customs have more than twice what the model starts from in 2021, so its number may be too small.",
    ]);
    expect(under("KEN", "PAK")).toEqual([]);
    expect(startsApart(["AGO"], undefined, naming)).toEqual([]);
    // Nobody reads thirty names.
    expect(under(...ids)[0]).toMatch(/^The own customs of \d\d of these countries have less than half of what the model starts from in one or more of its years, so their numbers may be too large\.$/);
  });

  it("what one number for a group hides: a cut for some of them, and bans on paper", () => {
    const under = (code: string) => {
      const { changes, outcome: o } = outcome(code);
      const subject = subjectOf(changes, o);
      return { mine: o.importers.filter((c) => subject.ids.includes(c.id)), mixed: mixedNote(changes, subject, o), paper: onPaperNote(changes, subject, o, naming) };
    };
    const south = naming.groups.find((g) => g.name === "Sub-Saharan Africa")!.ids;
    const { mine, mixed, paper } = under(`${south.join("-")}.duty.35p-0kg.sum`);
    // The eleven it is a cut for buy more, and nobody else does by much.
    const change = (list: typeof mine) => sum(list.map((c) => c.tonnes.after - c.tonnes.before));
    const more = [...mine].sort((a, b) => change([b]) - change([a])).slice(0, 11);
    expect(mixed).toBe("For 11 of these countries this is a cut. The model has them buying 153,000 tonnes more a year, and the others buying 114,000 tonnes less.");
    expect(change(more)).toBeGreaterThan(150_000);
    expect(change(more)).toBeLessThan(157_000);
    expect(paper).toBe(
      "On paper, used clothes are banned or need a permit in Ethiopia, Namibia, Nigeria, South Africa, Sudan and Zimbabwe, so a tariff may decide little there. Without them, the model has the others buying 1% less than before.",
    );
    const others = mine.filter((c) => !["ETH", "NAM", "NGA", "ZAF", "SDN", "ZWE"].includes(c.id));
    expect(change(others) / sum(others.map((c) => c.tonnes.before))).toBeCloseTo(-0.01, 2);
    expect(under("NGA-GHA.duty.35p-0kg.sum")).toMatchObject({
      mixed: undefined, paper: "On paper, used clothes are banned or need a permit in Nigeria, so a tariff may decide little there. Without it, the model has the other buying 11% less than before.",
    });
    expect(under("RWA-GHA.duty.35p-0kg.sum").mixed).toMatch(/^For one of these countries this is a cut\. The model has it buying [\d,]+ tonnes more a year, and the other buying [\d,]+ tonnes less\.$/);
    // With the trade deals kept, some of the trade moves to partners with a deal or comes back from them. That makes no cut and no rise.
    const kept = under(`${south.join("-")}.duty.0p-2kg.sum.general`);
    expect(kept.mixed).toMatch(/^For 2 of these countries this is a cut\. The model has them buying [\d,]+ tonnes more a year, and the others buying [\d,]+ tonnes less\.$/);
    expect(under("RWA-GHA.duty.0p-2kg.sum.general").mixed).toMatch(/^For one of these countries this is a cut\. The model has it buying [\d,]+ tonnes more a year, and the other buying/);
    // A small cut is a cut too: the European Union's 5.3% would fall to 3%, although most of its trade pays nothing.
    const europe = naming.groups.find((g) => g.name === "Europe and Central Asia")!.ids;
    expect(under(`${europe.join("-")}.duty.3p-0kg.sum.general`).mixed).toMatch(/^For 44 of these countries this is a cut\. /);
    const east = naming.groups.find((g) => g.name === "East Asia and the Pacific")!.ids;
    expect(under(`${east.join("-")}.duty.0p-4kg.sum.general`).mixed).toBeUndefined();
    // A cut for countries that buy next to nothing is not worth a note.
    const union = decode("EU.duty.0p-0.2kg.sum".replace("EU", naming.groups.find((g) => g.name === "European Union")!.ids.join("-")), ids);
    expect(union.changes).toHaveLength(1);
    expect(under(encode(union)).mixed).toBeUndefined();
    // Argentina's ban ended in 2022.
    expect(under("ARG-CHL.duty.50p-0kg.sum.general").paper).toBeUndefined();
    expect(under(`${ids.join("-")}.duty.35p-0kg.sum`).paper).toMatch(/ banned or need a permit in \d\d of these countries, so /);
    // One country has its own note, a ban needs none, and Kenya and Ghana both charge less than this now and ban nothing.
    for (const code of ["NGA.duty.35p-0kg.sum", "NGA-GHA.ban", "KEN-GHA.duty.90p-0kg.sum"]) expect(under(code), code).toMatchObject({ mixed: undefined, paper: undefined });
  });

  it("what the start rests on: weights from the price, and years that stand out", () => {
    const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    const notes = (side: "buys" | "ships", who: string[]) => startNotes({ side, ids: who }, { countries, yearly, byId }, naming);
    const weighed = (side: "buys" | "ships", id: string) => {
      const [tonnes, shares] = side === "buys" ? [yearly.usedInTonnes, yearly.estimated.usedIn] : [yearly.usedOutTonnes, yearly.estimated.usedOut];
      const of = LAB_YEARS.map((year) => ({ all: tonnes[id]![yearly.years.indexOf(year)]!, part: shares[id]?.[year] ?? 0 }));
      return Math.round((100 * sum(of.map(({ all, part }) => all * part))) / sum(of.map(({ all }) => all)));
    };
    expect(notes("buys", ["PAK"])).toEqual([`For at least ${weighed("buys", "PAK")}% of the tonnes that the model starts from here, the weight is an estimate from the price.`]);
    expect(notes("ships", ["USA"])).toEqual([`For at least ${weighed("ships", "USA")}% of the tonnes that the model starts from here, the weight is an estimate from the price.`]);
    expect(notes("buys", ["KEN", "TJK"])).toEqual([
      "The model starts from the average of 2021 to 2023, and what Tajikistan bought in 2022 is 6.8 times the year before’s total and 26 times the year after’s. It may be a mistake in the records.",
    ]);
    for (const { ids: who } of CASES.map(({ code }) => outcome(code)).map((o) => subjectOf(o.changes, o.outcome)).filter((s) => s.ids.length === 1 && !["PAK", "USA"].includes(s.ids[0]!))) expect(notes("buys", who)).toEqual([]);
    expect(startNotes({ side: "buys", ids: ["PAK"] }, undefined, naming)).toEqual([]); // on its way
    expect(startNotes({ side: "buys", ids: ["PAK"] }, undefined, naming, true)).toEqual([
      "The records of each year did not load, so this page can’t say whether the years that the model starts from can be trusted. Reload it to see.",
    ]);
  });

  it("a tariff that works like a ban, on some suppliers or on all", () => {
    const some = outcome("KEN.duty.0p-2.5kg.sum.general").outcome;
    const { closed, of } = closedTo("KEN", some);
    expect(closed).toBeGreaterThan(0);
    expect(closed).toBeLessThan(of);
    expect(closedNotes(some, ["KEN"], naming)).toEqual([`At this tariff, used clothes from ${closed} of its ${of} suppliers would cost more than new ones. The model treats those routes as closed.`]);
    expect(closedNotes(outcome("KEN.duty.0p-900kg.sum").outcome, ["KEN"], naming)).toEqual(["At this tariff, used clothes would cost more than new ones. The model treats the border as closed."]);
    expect(closedNotes(outcome("UGA.duty.65p-0kg.sum.general").outcome, ["UGA"], naming)).toEqual([]);
  });

  it("places that also resell, and trade inside a group", () => {
    const { changes, outcome: o } = outcome("ARE.duty.50p-0kg.sum.general");
    const eu = outcome(CASES.find((c) => c.code.includes("exportBan"))!.code);
    const [alone, ...more] = resellNotes(o, ["ARE"], [], naming);
    expect(alone).toMatch(/^The United Arab Emirates also resells: it bought [\d,]+ tonnes a year and shipped [\d,]+ tonnes\. The model does not know that a place can buy to sell\. It treats everything bought as worn there\.$/);
    expect(more).toEqual([]);
    expect(resellNotes(o, ["KEN"], [], naming)).toEqual([]);
    // When sellers stop shipping to a place that sells on, a part of what it loses is its customers'.
    const union = subjectOf(eu.changes, eu.outcome).ids;
    expect(resellNotes(eu.outcome, union, cutOff(eu.changes), naming)).toEqual([
      expect.stringMatching(/^The United Arab Emirates also resells: .+ worn there, so a part of its loss may fall on the countries that it sells to\.$/),
      "Belgium, the Netherlands and Poland also resell.",
    ]);
    expect(resellNotes(o, ["USA"], ["PAK", "ARE", "KEN"], naming)).toEqual([expect.stringMatching(/^Pakistan and the United Arab Emirates also resell\. .+, so a part of their loss may fall on the countries that they sell to\.$/)]);
    expect(resellNotes(o, ["USA"], ["KEN"], naming)).toEqual([]);
    expect(insideNote(subjectOf(changes, o), o)).toBeUndefined();
    expect(insideNote(subjectOf(eu.changes, eu.outcome), eu.outcome)).toMatch(/^Before, \d+% of this was trade between them\.$/);
  });

  it("a ban, which the model takes at its word", () => {
    const { changes } = decode("KEN.ban", ids);
    expect(banNote(changes)).toMatch(/^The model takes a ban at its word: nothing gets through\./);
    expect(banNote(decode("KEN.duty.60p-0kg.sum_USA.exportBan.KEN", ids).changes)).toBe(banNote(changes));
    expect(banNote(decode("KEN.duty.60p-0kg.sum", ids).changes)).toBeUndefined();
    // Its second sentence: countries with a ban on paper are still sold used clothes.
    const { importers } = outcome("KEN.ban").outcome;
    const banned = Object.keys(labDuties).filter((id) => labDuties[id]!.ban);
    expect(banned.filter((id) => (importers.find((c) => c.id === id)?.tonnes.before ?? 0) > 100).length).toBeGreaterThan(5);
  });

  it("the others gaining more tonnes than one country loses", () => {
    const note = (code: string) => {
      const { changes, outcome: o } = outcome(code);
      return heavierNote(subjectOf(changes, o), o, naming);
    };
    expect(note("GTM.ban")).toMatch(/^Other countries gain more tonnes than Guatemala loses\. The model balances dollars, not tonnes,/);
    expect(note("KEN.ban")).toBeUndefined();
    expect(note("UGA.duty.0p-0kg.sum")).toBeUndefined();
    // With more from the United States, the others gain more for that reason too.
    expect(note("KEN.ban_USA.supply.1.2x")).toBeUndefined();
  });

  it("tonnes that go up although the model has less being shipped or bought", () => {
    const see = (code: string) => {
      const { changes, outcome: o } = outcome(code);
      const { side, ids: who, tonnes } = subjectOf(changes, o);
      const { before, after } = o.atOldPrices[side][who[0]!]!;
      return { tonnes: tonnes.after / tonnes.before - 1, worth: after / before - 1, note: weightNote({ side, ids: who, tonnes }, o, naming) };
    };
    const [stop, ban] = [see("USA.exportBan.GTM"), see("CHL.ban.CHN")];
    expect([stop.tonnes, stop.worth].map((x) => Math.round(100 * x))).toEqual([2, -4]);
    expect(stop.note).toBe(
      "The model balances dollars, not tonnes. In dollars at the old prices, the United States would ship 4% less than before. Its tonnes rise because a larger part would be bales that cost less a kilo.",
    );
    expect([ban.tonnes, ban.worth].map((x) => Math.round(100 * x))).toEqual([10, -10]); // docs/MODEL.md, section 11
    expect(ban.note).toBe(
      "The model balances dollars, not tonnes. In dollars at the old prices, Chile would buy 10% less than before. Its tonnes rise because a larger part would be bales that cost less a kilo.",
    );
    // The last one: "about as much as before" needs no reason.
    for (const code of ["KEN.ban", "USA.exportBan", "USA.exportBan.KEN", "UGA.duty.0p-0kg.sum", "USA.supply.1.2x", "KEN-PAK.duty.10p-0kg.sum.general"]) expect(see(code).note, code).toBeUndefined();
  });

  it("Rwanda, above its answer", () => {
    const records = JSON.parse(readFileSync(new URL("../public/data/rwanda.json", import.meta.url), "utf8"));
    const note = (code: string, known = true) => {
      const { changes, outcome: o } = outcome(code);
      return rwandaNote(subjectOf(changes, o), o, known ? records : undefined);
    };
    expect(note("KEN.ban")).toBeUndefined();
    expect(note("RWA.duty.0p-1kg.sum.general")).toMatchObject({
      bold: "Don’t trust this answer.",
      whole: true,
      aside: false,
      text: expect.stringMatching(/^By Rwanda’s own records, 66% of the used clothes it brought in from 2021 to 2023 went on to DR Congo/),
    });
    expect(note("RWA.ban", false)!.text).toContain("most of the used clothes"); // before its records arrive
    expect(note("BDI-KEN-RWA-TZA-UGA.ban")).toMatchObject({ bold: "Don’t trust Rwanda’s part of this answer.", whole: false, aside: false });
    expect(note(`${naming.groups.find((g) => g.name === "Sub-Saharan Africa")!.ids.join("-")}.ban`)).toMatchObject({ aside: true });
    expect(note("RWA.exportBan")!.text).toContain("miss most of what Rwanda sends on");
  });
});

describe("how far to trust an answer", () => {
  const row = (happened: number, more: Partial<Row> = {}) => ({ model: -0.2, low: -0.3, high: -0.1, normal: 0.5, clear: Math.abs(happened) > 0.5, inRange: false, ban: false, seen: false, happened, ...more }) as Row;
  const [unclear, wrong, right] = [row(0.1), row(1), row(-0.25, { clear: true, inRange: true })];
  it("counts what the tests could tell, and never calls the model proven", () => {
    const said = (...rows: Row[]) => {
      const { bold, text } = trackRecord(rows);
      expect(bold).toBe("The model has not been shown to work.");
      return text.replace("It was tested on ", "");
    };
    expect(said(unclear, unclear, wrong, wrong)).toBe("4 real tariff changes. 2 of them can’t be judged, because trade often moves that much by itself, and it was wrong about the other 2.");
    expect(said(unclear, wrong)).toBe("2 real tariff changes. 1 of them can’t be judged, because trade often moves that much by itself, and it was wrong about the other one.");
    expect(said(unclear, right, wrong)).toBe("3 real tariff changes. 1 of them can’t be judged, because trade often moves that much by itself, and it was in range for 1 of the other 2.");
    expect(said(unclear, right)).toBe("2 real tariff changes. 1 of them can’t be judged, because trade often moves that much by itself, and it was in range for the other one.");
    expect(said(unclear, unclear)).toBe("2 real tariff changes. None of them can be judged, because trade often moves that much by itself.");
    expect(said(wrong, wrong, row(9, { ban: true }), row(9, { seen: true }))).toBe("2 real tariff changes, and it was wrong about them.");
    expect(trackRecord(undefined)).toEqual({ bold: "The model has not been shown to work.", text: "" }); // the scores did not load
  });
  it("says what happened in Rwanda beside a tariff like Rwanda's, and beside no other", () => {
    const { rows } = JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard;
    const note = (code: string) => asInRwanda(decode(code, ids).changes, rows);
    /** How much less, from the scorecard's own rows. Every one of the three is a fall. */
    const less = (id: string, which: "model" | "happened") => `${Math.round(100 * (1 - Math.exp(rows.find((r) => r.id === id)![which])))}% less`;
    expect(note(CASES[0]!.code)!.bold).toBe("Rwanda has charged this since 2016.");
    expect(note(CASES[0]!.code)!.text).toBe(
      `For Rwanda the model says ${less("eac-2016-rwanda", "model")}. Next to similar countries, ${less("eac-2016-rwanda", "happened")} came in there ` +
        `and ${less("eac-2016-rwanda-kept", "happened")} stayed, because by its own records most of what came in went on to DR Congo. The model can’t say whether traders would do the same here.`,
    );
    expect(note(CASES[1]!.code)).toEqual(note(CASES[0]!.code));
    expect(asInRwanda(decode(CASES[0]!.code, ids).changes, undefined)).toBeUndefined();
    for (const code of ["KEN.ban", "KEN.duty.0p-1kg.sum.general", "RWA.duty.0p-2.5kg.sum.general"]) expect(note(code), code).toBeUndefined();
  });
});

describe("the CSV file", () => {
  it("is named after whoever it is about", () => {
    expect(["Kenya", "Kenya and 3 others", "Türkiye", "Côte d’Ivoire"].map(fileFor)).toEqual(["bale-lab-kenya.csv", "bale-lab-kenya-and-3-others.csv", "bale-lab-turkiye.csv", "bale-lab-cote-divoire.csv"]);
  });

  it("holds the question, the link, the settings, and every country in both roles", () => {
    const code = "KEN.ban";
    const { changes, outcome: o } = outcome(code);
    const all = ranges(code, 5);
    const careful = ["The model has not been shown to work.", "Don’t trust this answer."];
    const lines = toLines({ ask: { changes, buyers: 1 }, link: "https://example.org/lab/?v=1&do=KEN.ban", outcome: o, ranges: all, careful }, naming);
    // The file gets passed on without the page, so what to be careful about comes first.
    expect(lines.slice(1, 3)).toEqual(careful.map((text) => ["Careful", text]));
    expect(lines[3]).toEqual(["What was asked", "Kenya bans used clothes from every country."]);
    expect(lines[4]![1]).toMatch(/do=KEN\.ban$/);
    expect(lines.find((l) => l[0] === "Rules it starts from")![1]).toBe("the tariffs and trade deals of 2023, or of the closest year on record");
    const top = lines.findIndex((l) => l[0] === "country");
    const rows = lines.slice(top + 1);
    expect(rows).toHaveLength(o.importers.length + o.exporters.length);
    expect(rows.every((r) => r.length === lines[top]!.length && typeof r[3] === "number" && typeof r[6] === "number")).toBe(true);
    expect(rows.find((r) => r[1] === "KEN" && r[2] === "buyer")!.slice(4)).toEqual([0, 0, 0]);
    const early = toLines({ ask: { changes, buyers: 1.4 }, link: "", outcome: o, careful: [] }, naming);
    expect(early.find((l) => l[0] === "Low and high")![1]).toContain("not worked out yet");
    expect(early.find((l) => String(l[0]).includes("epsilon"))![2]).toContain("set by the reader");
  });
});
