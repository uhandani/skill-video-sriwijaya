import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { FPS, VO_LEAD, buildCaptions, sceneTimings } from "../storyboard/timeline";
import type { Storyboard } from "../storyboard/types";
import { AdeganAlur, AdeganLayar, AdeganPenutup, AdeganSumber } from "./adegan";
import { Bab, BentukLatar, CaptionBauhaus, Handle, Kertas, Maskot, Mosaik } from "./komponen";
import type { BauhausScene, BauhausStoryboard } from "./types";

export const AdeganBauhaus: React.FC<{ sc: BauhausScene }> = ({ sc }) => (
  <AbsoluteFill>
    {sc.bentuk ? <BentukLatar bentuk={sc.bentuk} /> : null}
    {sc.maskot ? <Maskot {...sc.maskot} /> : null}
    {sc.type === "layar" ? <AdeganLayar sc={sc} /> : sc.type === "alur" ? <AdeganAlur sc={sc} /> : sc.type === "penutup" ? <AdeganPenutup sc={sc} /> : <AdeganSumber sc={sc} />}
    {sc.bab ? <Bab no={sc.bab.no} teks={sc.bab.teks} /> : null}
  </AbsoluteFill>
);

/** Video bergaya Bauhaus (teaser UDcation): kertas, bentuk geometris, kartu berbayangan, maskot pixel. */
export const BauhausVideo: React.FC<{ storyboard: BauhausStoryboard }> = ({ storyboard: sb }) => {
  // timeline & subtitle memakai mesin yang sama dengan video Nusantara Emas (transisi "none")
  const asSb = sb as unknown as Storyboard;
  const timings = useMemo(() => sceneTimings(asSb), [asSb]);
  const captions = useMemo(() => buildCaptions(asSb), [asSb]);
  return (
    <AbsoluteFill>
      <Kertas />
      {sb.scenes.map((sc, i) => (
        <Sequence key={sc.id} name={sc.id} from={timings[i].start} durationInFrames={timings[i].dur}>
          <AdeganBauhaus sc={sc} />
        </Sequence>
      ))}
      {sb.handle ? <Handle teks={sb.handle} /> : null}
      <CaptionBauhaus chunks={captions} />
      <Mosaik batas={timings.slice(1).map((t) => t.start)} />
      {sb.scenes.map((sc, i) =>
        sc.vo ? (
          <Sequence key={`vo-${sc.id}`} from={timings[i].start + VO_LEAD} durationInFrames={Math.ceil(sc.vo.durasi * FPS) + 2}>
            <Audio src={staticFile(sc.vo.file)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};
