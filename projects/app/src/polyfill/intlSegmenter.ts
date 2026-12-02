import { shouldPolyfill } from "@formatjs/intl-segmenter/should-polyfill.js";

export function installIntlSegmenter() {
  if (shouldPolyfill()) {
    require(`@formatjs/intl-segmenter/polyfill-force.js`);
  }
}
