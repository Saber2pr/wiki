import { useEffect } from 'react'
import { origin } from '../config'

export const useIsMobile = (
  onIsMobileOnce?: Function,
  onIsPCOnce?: Function,
  clientWidth = origin.isWiki ? 741 : 760
) => {
  const isMobile = () => document.documentElement.clientWidth < clientWidth;
  let lock_mob = isMobile();
  let lock_pc = !lock_mob;

  let before = Date.now();

  useEffect(() => {
    // Wiki uses the same breakpoint as its CSS. MatchMedia handles the first
    // boundary crossing even during a rapid resize, without throttling it away.
    if (origin.isWiki) {
      const media = window.matchMedia(`(max-width: ${clientWidth - 1}px)`)
      const change = () => media.matches ? onIsMobileOnce?.() : onIsPCOnce?.()
      media.addEventListener('change', change)
      return () => media.removeEventListener('change', change)
    }

    const onresize = () => {
      if (Date.now() - before < 500) {
        return;
      }
      before = Date.now();

      if (isMobile()) {
        lock_pc = true;

        if (lock_mob) {
          onIsMobileOnce && onIsMobileOnce();
          lock_mob = false;
        }
      } else {
        lock_mob = true;

        if (lock_pc) {
          onIsPCOnce && onIsPCOnce();
          lock_pc = false;
        }
      }
    };

    window.addEventListener("resize", onresize);
    return () => window.removeEventListener("resize", onresize);
  }, [before]);

  return isMobile;
};
