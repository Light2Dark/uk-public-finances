import { useEffect, useState } from "react";

const poster = "/video/data-calculation-poster.jpg";
const video = "/video/data-calculation.mp4";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CalculationVideo() {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <figure className="my-8">
      {reduced ? (
        <img
          src={poster}
          alt="Title card for the animated walkthrough: how a spending figure is calculated, checked and published."
          className="w-full rounded-xl border border-slate-200"
          width={1920}
          height={1080}
        />
      ) : (
        <video
          className="w-full rounded-xl border border-slate-200"
          controls
          muted
          playsInline
          preload="metadata"
          poster={poster}
          width={1920}
          height={1080}
          aria-label="Animated walkthrough of how the 2025–26 State Pension spending figure is calculated, checked and published"
        >
          <source src={video} type="video/mp4" />
          Your browser does not support HTML video. The written steps are below.
        </video>
      )}
    </figure>
  );
}
