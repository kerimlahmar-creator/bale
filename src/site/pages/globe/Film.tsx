// The film on the front page. Only its first picture is fetched before someone plays it.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Play } from "../../parts/icons.tsx";
import { arrive } from "../../parts/keep.ts";
import { LEFT_OUT, WHO } from "./beside.ts";

export type Player = { play: () => void };

export function Film({ ref }: { ref: Ref<Player> }) {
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
  useEffect(() => arrive(section.current), []);

  // Back leads to the top of the page. The voice must not go on from where nothing can stop it.
  useEffect(() => {
    const film = video.current!;
    let seen = false;
    const watch = new IntersectionObserver(([now]) => {
      if (now!.isIntersecting) seen = true;
      else if (seen && document.pictureInPictureElement !== film) film.pause();
    });
    watch.observe(film);
    return () => watch.disconnect();
  }, []);

  function start() {
    setStarted(true);
    video.current!.controls = true; // without them it can't have the focus
    video.current!.play().catch(() => {}); // the player says what is wrong
    // Not at once: the button is about to go, and following a link to #film takes the focus away.
    setTimeout(() => video.current?.focus({ preventScroll: true }));
  }
  useImperativeHandle(ref, () => ({ play: start }), []);

  return (
    <section id="film" className="frame" ref={section} aria-labelledby="film-name">
      <div className="film">
        <div>
          <h2 id="film-name" className="heading">
            Bale in 41 seconds
          </h2>
          <p>{WHO}</p>
          <p className="note">It has sound.</p>
          <button type="button" className="button" onClick={() => (video.current!.textTracks[0]!.mode = captions ? "disabled" : "showing")}>
            {captions ? "Hide captions" : "Show captions"}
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
        <div className="film-rest">
          <h3>What the film leaves out</h3>
          <ul>
            {LEFT_OUT.map(({ bold, text, link, to }) => (
              <li key={bold}>
                <b>{bold}</b> {text} <a href={to}>{link}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
