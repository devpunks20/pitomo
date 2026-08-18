/** Phone layout ends at 719px. Use with `min-width: 720px` / `max-width: 719px`. */
export const PHONE_MAX_PX = 719;

/** Optional tablet band: 720–959px. Desktop chrome from 960px. */
export const TABLET_MAX_PX = 959;

export const PHONE_MEDIA = `(max-width: ${PHONE_MAX_PX}px)`;
export const TABLET_MEDIA = `(min-width: 720px) and (max-width: ${TABLET_MAX_PX}px)`;
