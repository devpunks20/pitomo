import { useEffect, useState } from "react";
import { authedFetch } from "../../auth";

type AuthedImgProps = {
  src: string;
  alt?: string;
  className?: string;
};

function needsAuth(src: string): boolean {
  if (src.startsWith("blob:") || src.startsWith("data:")) return false;
  return src.includes("/pets/") && /\/photo(?:\?|$)/.test(src);
}

/** Load private API images (JWT) as a blob URL. Public http(s)/blob/data src is used as-is. */
export function AuthedImg({ src, alt = "", className }: AuthedImgProps) {
  const [blobSrc, setBlobSrc] = useState(needsAuth(src) ? "" : src);

  useEffect(() => {
    if (!src) {
      setBlobSrc("");
      return;
    }
    if (!needsAuth(src)) {
      setBlobSrc(src);
      return;
    }

    let objectUrl = "";
    let cancelled = false;
    authedFetch(src)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const blob = await res.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setBlobSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setBlobSrc("");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  if (!blobSrc) return null;
  const cls = className ? `authed-img ${className}` : "authed-img";
  return <img src={blobSrc} alt={alt} className={cls} />;
}
