// Loads the map file and turns it into shapes, away from the page.
import { toLand, type Land } from "./land.ts";

export type LandReply = { land: Land } | { failed: string };

onmessage = async ({ data: address }: MessageEvent<string>) => {
  try {
    const reply = await fetch(address);
    if (!reply.ok) throw new Error(`The map did not load (${reply.status})`);
    const land = toLand(await reply.json());
    const buffers = [land.points, land.faces, land.borders, ...land.lines, ...land.shapes.flatMap((s) => s.rings)].map((a) => a.buffer as ArrayBuffer);
    postMessage({ land } satisfies LandReply, { transfer: buffers });
  } catch (error) {
    postMessage({ failed: String(error) } satisfies LandReply);
  }
  close();
};
