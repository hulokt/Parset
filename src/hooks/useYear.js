import { useInBrowser } from '../app/prerendered';

/** This year. A page built in December still matches its own HTML in January, then shows the new year. */
export default function useYear() {
  return useInBrowser() ? new Date().getFullYear() : __BUILD_YEAR__;
}
