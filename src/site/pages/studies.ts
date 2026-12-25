// Two studies that more than one page goes by.
import type { Source } from "../../data/scorecard.ts";

/** Rwanda's customs count of clothes coming in, used ones and new ones, is on page 51 of the PDF. */
export const MINISTRY: Source = { title: "Rwanda’s trade ministry, December 2022", url: "https://www.minicom.gov.rw/fileadmin/user_upload/Minicom/Publications/Policies/Rwanda_Strategy_for_Textile_Apparel_and_Leather_Strategy__December_2022.pdf" };
/** From its pages 28 and 32, the border is 26% to 35% of the shop price in Ghana, Kenya and Mozambique. */
export const SHOPS: Source = {
  title: "Oxford Economics, for the used-clothing industry",
  url: "https://circulareconomy.europa.eu/platform/sites/default/files/2025-02/OE_SHC-Socioeconomic-Impact-Study.pdf",
};
