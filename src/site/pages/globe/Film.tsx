// The film on the front page. Only its first picture is fetched before someone plays it.
import { useEffect, useRef, useState } from "react";
import { Play } from "../../parts/icons.tsx";

export function Film() {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  // Off at first. The player has a menu for them too, so the button asks the film whether they are on.
  const [captions, setCaptions] = useState(false);
  useEffect(() => {
    const tracks = video.current!.textTracks;
    const look = () => setCaptions(tracks[0]?.mode === "showing");
    tracks.addEventListener("change", look);
    return () => tracks.removeEventListener("change", look);
  }, []);

  // A link can end in #film. The page is drawn after its data has come, too late for the browser to go there itself.
  useEffect(() => {
    if (location.hash === "#film") section.current!.scrollIntoView();
  }, []);

  function start() {
    setStarted(true);
    video.current!.controls = true; // without them it can't have the focus, which the button is about to lose
    video.current!.focus({ preventScroll: true });
    video.current!.play().catch(() => {}); // the player says what is wrong
  }

  return (
    <section id="film" className="frame" ref={section} aria-labelledby="film-name">
      <div className="film">
        <div>
          <h2 id="film-name" className="heading">
            Bale in 41 seconds
          </h2>
          <p>Kerim, who made Bale, explains what happened in Rwanda and what the model says about Kenya.</p>
          <p className="note">It has sound.</p>
          <button type="button" className="button" onClick={() => (video.current!.textTracks[0]!.mode = captions ? "disabled" : "showing")}>
            {captions ? "Hide the captions" : "Show captions"}
          </button>
        </div>
        <div className="film-box">
          <video ref={video} controls={started} playsInline preload="none" poster="./film/poster.webp" width={1920} height={1080}>
            <source src="./film/bale.mp4" type="video/mp4" />
            <track kind="captions" srcLang="en" label="English" src="./film/bale.vtt" />
          </video>
          {!started && (
            <button type="button" className="film-play" onClick={start}>
              <span className="button">
                <Play /> Play
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
