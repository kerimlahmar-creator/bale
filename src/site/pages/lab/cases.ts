// Real changes and what-ifs that fill in the form. Each is a scenario code from src/model/scenario.ts.
import { members } from "../../../model/eu.ts";
import { decode } from "../../../model/scenario.ts";
import { BUYERS, sameAsk, type Ask } from "./form.ts";

export type Case = {
  /** In the menu. */
  name: string;
  code: string;
  /** What is real about it, in a sentence or two. */
  about: string;
  sources?: { title: string; url: string }[];
};

/** Kenya was left out of the review because it was already going back. */
const AMERICAN_REVIEW = {
  title: "US trade office, June 2017",
  url: "https://www.federalregister.gov/documents/full_text/text/2017/06/20/2017-12784.txt",
};

const EU = [...members(2023)].sort().join("-");

/** The lab opens on the first one. */
export const CASES: Case[] = [
  {
    name: "Kenya does what Rwanda did",
    code: "KEN.duty.0p-2.5kg.sum.general",
    about:
      "Kenya, East Africa’s largest buyer, charges 35% or $0.20 a kilo, whichever is higher. It had raised the $0.20 to $0.40 in 2016, " +
      "and went back a year later, when the United States threatened to end its duty-free access. The model leaves such answers out.",
    sources: [
      {
        title: "East African Community tariff notice, June 2026",
        url: "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf",
      },
      AMERICAN_REVIEW,
    ],
  },
  {
    name: "Four more countries do it too",
    code: "KEN-UGA-TZA-BDI.duty.0p-2.5kg.sum.general",
    about:
      "In March 2016 East Africa’s leaders talked about phasing out used clothes within three years. The United States then threatened to end " +
      "their duty-free access, and only Rwanda went ahead with a tariff this high. The model leaves such answers out.",
    sources: [
      { title: "ODI, March 2016", url: "https://odi.org/en/insights/banning-used-clothes-imports-into-east-africa-will-not-help-its-manufacturing-sector/" },
      AMERICAN_REVIEW,
    ],
  },
  {
    name: "Uganda’s new levy",
    code: "UGA.duty.65p-0kg.sum.general",
    about: "On July 1, 2026 Uganda raised its environmental levy on used clothes from 15% to 30%, on top of a 35% tariff. It really happened, so time will test this answer.",
    sources: [{ title: "Uganda Revenue Authority", url: "https://ura.go.ug/en/download/tax-amendments-fy-2026-2027/" }],
  },
  {
    name: "Kenya bans used clothes",
    code: "KEN.ban",
    about: "Kenya did ban them for four and a half months in 2020, because of the pandemic. The model asks what a ban that lasts would do.",
    sources: [{ title: "Library of Congress, 2024", url: "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf" }],
  },
  {
    name: "The EU stops shipping to the UAE",
    code: `${EU}.exportBan.ARE`,
    about: "From May 21, 2027 the EU bans waste shipments to countries that are not on its list, and the United Arab Emirates isn’t on it. Sorted clothes may still go. This is the extreme case, where nothing does.",
    sources: [{ title: "European Commission, December 2026", url: "https://ec.europa.eu/commission/presscorner/detail/en/ip_26_2848" }],
  },
  {
    name: "Americans give away 20% more",
    code: "USA.supply.1.2x",
    about: "A what-if. The extra clothes have to find buyers, so prices fall for everyone who sells.",
  },
  {
    name: "Guatemala raises its tariff to 40%",
    code: "GTM.duty.40p-0kg.sum.general",
    about: "A what-if. Nearly all of its used clothes come from the United States, duty-free under a trade deal. Try it with trade deals ended too.",
  },
];

/** What a case asks. `ids` are the countries the model knows. */
export const askOf = (c: Case, ids: string[]): Ask => ({ changes: decode(c.code, ids).changes, buyers: BUYERS.middle });
/** The case that asks exactly this, however the reader got there. One other number, and it is no longer that case. */
export const caseOf = (ask: Ask, ids: string[]): Case | undefined => CASES.find((c) => sameAsk(askOf(c, ids), ask));
