// Plain-text question previews. Shared by the app and scripts/catalog, so both always agree.
// No DOM and no imports: it runs in the browser and in Node.

const LATIN = ('nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest '
  + 'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig '
  + 'agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml').split(' ');
const GREEK = 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho . Sigma Tau Upsilon Phi Chi Psi Omega'.split(' ');
const OTHER = {
  amp: 38, lt: 60, gt: 62, quot: 34, apos: 39, OElig: 338, oelig: 339, Scaron: 352, scaron: 353, Yuml: 376, fnof: 402, circ: 710, tilde: 732, ensp: 8194, emsp: 8195, thinsp: 8201, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207,
  ndash: 8211, mdash: 8212, lsquo: 8216, rsquo: 8217, sbquo: 8218, ldquo: 8220, rdquo: 8221, bdquo: 8222, dagger: 8224, Dagger: 8225, bull: 8226, hellip: 8230, permil: 8240, prime: 8242, Prime: 8243, lsaquo: 8249, rsaquo: 8250, oline: 8254, frasl: 8260,
  euro: 8364, trade: 8482, larr: 8592, uarr: 8593, rarr: 8594, darr: 8595, harr: 8596, rArr: 8658, forall: 8704, part: 8706, exist: 8707, empty: 8709, isin: 8712, ni: 8715, prod: 8719, sum: 8721, minus: 8722, lowast: 8727, radic: 8730, prop: 8733, infin: 8734, ang: 8736,
  and: 8743, or: 8744, cap: 8745, cup: 8746, int: 8747, there4: 8756, sim: 8764, cong: 8773, asymp: 8776, ne: 8800, equiv: 8801, le: 8804, ge: 8805, sub: 8834, sup: 8835, perp: 8869, sdot: 8901, loz: 9674, sigmaf: 962, piv: 982,
};
const ENTITIES = new Map(Object.entries(OTHER));
LATIN.forEach((name, index) => ENTITIES.set(name, 160 + index));
GREEK.forEach((name, index) => { if (name !== '.') { ENTITIES.set(name, 913 + index); ENTITIES.set(name.toLowerCase(), 945 + index); } });

export function decodeHtmlEntities(raw) {
  return String(raw ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, entity) => {
    const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : entity[0] === '#' ? parseInt(entity.slice(1), 10) : ENTITIES.get(entity);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : match;
  });
}

const group = text => /[\s+\-−×=]/.test(text.trim()) ? `(${text.trim()})` : text.trim();

/** "StartFraction x Over 2 EndFraction equals 5" becomes "x/2 = 5". */
export function humanizeMathAlttext(alt) {
  let text = ` ${String(alt ?? '').replace(/\s+/g, ' ').trim()} `
    .replace(/StartStartFraction/g, 'StartFraction').replace(/OverOver/g, 'Over').replace(/EndEndFraction/g, 'EndFraction')
    .replace(/\bupper ([A-Z])\b/g, '$1').replace(/ (left|right) parenthesis\b/g, (_, side) => side === 'left' ? ' (' : ' )')
    .replace(/ StartRoot /g, ' √( ').replace(/ EndRoot\b/g, ' )').replace(/ (Start|End)AbsoluteValue\b/g, ' |')
    .replace(/ dollar sign /g, ' $').replace(/ percent sign/g, '%').replace(/ degrees?( sign)?\b/g, '°').replace(/ squared\b/g, '²').replace(/ cubed\b/g, '³')
    .replace(/ is less than or equal to /g, ' ≤ ').replace(/ is greater than or equal to /g, ' ≥ ').replace(/ less than or equals? (to )?/g, ' ≤ ').replace(/ greater than or equals? (to )?/g, ' ≥ ')
    .replace(/ less than /g, ' < ').replace(/ greater than /g, ' > ').replace(/ not equals /g, ' ≠ ').replace(/ equals /g, ' = ').replace(/ plus /g, ' + ').replace(/ minus /g, ' − ').replace(/ times /g, ' × ')
    .replace(/ negative /g, ' −').replace(/ comma\b/g, ',').replace(/ pi\b/g, ' π').replace(/ Superscript (.*?) Baseline\b/g, (_, power) => `^${group(power)}`).replace(/ Superscript /g, '^').replace(/ Baseline\b/g, '');
  for (let previous = ''; previous !== text;) {
    previous = text;
    text = text.replace(/StartFraction ((?:(?!StartFraction).)*?) Over ((?:(?!StartFraction).)*?) EndFraction/g, (_, top, bottom) => `${group(top)}/${group(bottom)}`);
  }
  return text.replace(/\( /g, '(').replace(/ \)/g, ')').replace(/ ,/g, ',').replace(/\b([a-z]) \(/g, '$1(').replace(/\b(\d+) ([a-z])(?![a-z])/g, '$1$2').replace(/\s+/g, ' ').trim();
}

/** Question HTML as one line of text, with maths written out and figures left out. */
export function htmlToPreviewText(raw) {
  return decodeHtmlEntities(String(raw ?? '')
    .replace(/<(style|script|svg|figure)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(div|span|p)\b[^>]*\bsr-only\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<math\b[^>]*?\balttext="([^"]*)"[\s\S]*?<\/math>/gi, (_, alt) => ` ${humanizeMathAlttext(decodeHtmlEntities(alt)).replace(/</g, '&lt;')} `)
    .replace(/<math\b[\s\S]*?<\/math>/gi, ' ')
    .replace(/<\/?(?:em|i|b|strong|u|sup|sub|span)\b[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[\u00ad\u200b]/g, '').replace(/(_{3,})\s*blank\b/gi, '$1').replace(/\s+/g, ' ').replace(/ ([,.;:?!%])/g, '$1').trim();
}

/** Cleans text that was stored before entities and blanks were handled. */
export function cleanPreviewText(raw) {
  return htmlToPreviewText(decodeHtmlEntities(raw).replace(/<(?![a-z/])/gi, '&lt;'));
}

const NOTES_INTRO = /^While researching a topic, a student has taken the following notes:\s*/i;

export function shorten(text, max = 160) {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(' ', max - 1);
  return `${text.slice(0, cut > max / 2 ? cut : max - 1).replace(/[\s,;:]+$/, '')}…`;
}

/** The start of the passage for Reading & Writing, and of the question for Math. */
export function computePreviewText(passage, question, section) {
  const isMath = /math/i.test(String(section ?? ''));
  const passageText = htmlToPreviewText(passage).replace(NOTES_INTRO, ''), questionText = htmlToPreviewText(question).replace(NOTES_INTRO, '');
  return shorten(isMath ? questionText || passageText : passageText || questionText);
}
