import { motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PetKind, PetPose, PetSvg } from "./PetSvg";

type PetState = {
  id: number;
  kind: PetKind;
  pose: PetPose;
  startX: number;
  duration: number;
  delay: number;
  size: number;
};

const poses: PetPose[] = ["sit", "paw", "jump"];

function useMobile() {
  const [mobile, setMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 768px)").matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return mobile;
}

export function WalkingPets() {
  const reducedMotion = useReducedMotion();
  const mobile = useMobile();

  const initialPets = useMemo<PetState[]>(
    () =>
      mobile
        ? [
            { id: 1, kind: "dog", pose: "walk", startX: -10, duration: 28, delay: 0, size: 52 },
            { id: 2, kind: "cat", pose: "walk", startX: 40, duration: 34, delay: 4, size: 46 },
          ]
        : [
            { id: 1, kind: "dog", pose: "walk", startX: -12, duration: 26, delay: 0, size: 56 },
            { id: 2, kind: "cat", pose: "walk", startX: 20, duration: 32, delay: 3, size: 48 },
            { id: 3, kind: "dog", pose: "walk", startX: 55, duration: 38, delay: 7, size: 44 },
          ],
    [mobile],
  );

  const [pets, setPets] = useState(initialPets);

  useEffect(() => {
    setPets(initialPets);
  }, [initialPets]);

  const handlePetClick = useCallback((id: number) => {
    setPets((prev) =>
      prev.map((pet) =>
        pet.id === id
          ? { ...pet, pose: poses[Math.floor(Math.random() * poses.length)] }
          : pet,
      ),
    );

    window.setTimeout(() => {
      setPets((prev) => prev.map((pet) => (pet.id === id ? { ...pet, pose: "walk" } : pet)));
    }, 1800);
  }, []);

  return (
    <div className="pet-layer" aria-hidden="true">
      {pets.map((pet) => (
        <motion.button
          key={pet.id}
          type="button"
          className="pet-layer__pet"
          style={{ width: pet.size, height: pet.size * 0.75 }}
          initial={{ left: `${pet.startX}%`, bottom: 0 }}
          animate={
            reducedMotion
              ? { left: `${pet.startX}%`, y: 0, rotate: 0 }
              : {
                  left: ["-12%", "112%"],
                  y: pet.pose === "jump" ? [0, -18, 0, -10, 0] : pet.pose === "paw" ? [0, -6, 0] : 0,
                  rotate: pet.pose === "walk" ? [0, -2, 0, 2, 0] : 0,
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  left: {
                    duration: pet.duration,
                    repeat: Infinity,
                    ease: "linear",
                    delay: pet.delay,
                  },
                  y: { duration: 0.6, ease: "easeOut" },
                  rotate: { duration: 1.2, repeat: Infinity, ease: "easeInOut" },
                }
          }
          whileHover={reducedMotion ? undefined : { scale: 1.08 }}
          whileTap={reducedMotion ? undefined : { scale: 0.95 }}
          onClick={() => handlePetClick(pet.id)}
          aria-label={`Интерактивный ${pet.kind === "dog" ? "пёс" : "кот"}`}
        >
          <PetSvg kind={pet.kind} pose={pet.pose} />
        </motion.button>
      ))}
    </div>
  );
}
