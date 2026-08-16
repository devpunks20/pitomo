export type PetKind = "dog" | "cat";
export type PetPose = "walk" | "sit" | "paw" | "jump";

type PetSvgProps = {
  kind: PetKind;
  pose?: PetPose;
  className?: string;
};

const dogPaths: Record<PetPose, string> = {
  walk: "M8 28c2-6 8-10 14-10s12 4 14 10l-2 8H10l-2-8zm6-2c-1.5-3-4-5-7-5-2 0-4 1-5 3l2 4c1-1 2.5-1.5 4-1.5 2.5 0 4.5 1.5 6 3.5zm22-1c-1-2-3-3-5-3-3 0-5.5 2-7 5 1.5-2 3.5-3.5 6-3.5 1.5 0 3 .5 4 1.5l2-4zm-16 2c0-3 2.5-5 5-5s5 2 5 5-2.5 5-5 5-5-2-5-5zm-1 8v4h2v-4h-2zm8 0v4h2v-4h-2z",
  sit: "M10 30c3-8 10-12 18-12s15 4 18 12l-1 6H11l-1-6zm8-4c0-2.5 2-4.5 4.5-4.5S27 23.5 27 26s-2 4.5-4.5 4.5S18 28.5 18 26zm-4 10h20v2H14v-2z",
  paw: "M10 28c3-7 10-11 18-11s15 4 18 11l-2 8H12l-2-8zm6-6l4-8 3 6 5-10 3 8 4-6 2 10H16zm10 2c0-2.5 2-4.5 4.5-4.5S35 21.5 35 24s-2 4.5-4.5 4.5S26 26.5 26 24z",
  jump: "M8 26c4-10 12-14 22-14s18 4 22 14l-3 10H11l-3-10zm12-4c0-3 2.5-5 5-5s5 2 5 5-2.5 5-5 5-5-2-5-5zm-8 12l4-6h16l4 6H22z",
};

const catPaths: Record<PetPose, string> = {
  walk: "M10 28c2-7 9-12 16-12 4 0 8 2 10 5l-1 9H11l-1-9zm2-8l-3-6 4 2 2-4 2 4 4-2-3 6c-2-1-4-1.5-6-1.5s-4 .5-6 1.5zm12 0c0-2.5 2-4.5 4.5-4.5S33 17.5 33 20s-2 4.5-4.5 4.5S24 22.5 24 20zm-2 10v3h2v-3h-2zm6 0v3h2v-3h-2z",
  sit: "M12 30c2-8 8-13 16-13s14 5 16 13l-1 6H13l-1-6zm4-10l-2-5 3 1 2-3 2 3 3-1-2 5c-1.5-.5-3-.5-4.5-.5s-3 0-4.5.5zm8 2c0-2 1.5-3.5 3.5-3.5S31 20 31 22s-1.5 3.5-3.5 3.5S24 24 24 22zm-6 10h16v2H18v-2z",
  paw: "M11 28c2-7 8-12 15-12 5 0 9 3 11 7l-2 9H13l-2-9zm3-7l3-7 2 5 4-8 2 6 3-4 1 8H14zm11 1c0-2 1.5-3.5 3.5-3.5S32 20 32 22s-1.5 3.5-3.5 3.5S25 24 25 22z",
  jump: "M9 26c3-9 10-14 19-14s16 5 19 14l-2 10H11L9 26zm10-4l-2-6 3 2 2-4 2 4 3-2-2 6c-2-.5-4-.5-6 0zm6 0c0-2.5 2-4.5 4.5-4.5S34 19.5 34 22s-2 4.5-4.5 4.5S25 24.5 25 22zm-7 12l3-5h14l3 5H28z",
};

export function PetSvg({ kind, pose = "walk", className = "" }: PetSvgProps) {
  const d = kind === "dog" ? dogPaths[pose] : catPaths[pose];

  return (
    <svg
      viewBox="0 0 48 36"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <path d={d} />
    </svg>
  );
}
