// Deterministic fail-safe (CLAUDE.md §9, safety rule 9). Runs before ANY AI call.
// A hit shows the crisis card straight away; no model sees the message first.
//
// TODO(review): starter lists written during the sprint. They must be reviewed and extended
// by native speakers (Amharic, Afaan Oromo) and the safety reviewer. They are deliberately
// broad: a false alarm shows phone numbers; a miss can cost a life.

const ENGLISH = [
  "kill me", "kill myself", "going to kill", "gonna kill", "will kill", "wants to kill", "tried to kill",
  "end my life", "want to die", "wanna die", "suicide", "suicidal", "hurt myself", "cut myself",
  "knife", "gun", "machete", "acid", "burn me", "set me on fire",
  "strangle", "choked me", "choking me", "can't breathe",
  "raped", "rape me", "forced me to have sex", "sexually assaulted",
  "bleeding", "locked me in", "locked in", "won't let me leave", "took my passport", "can't escape",
  "he is coming", "she is coming", "they are coming", "help me now", "in danger", "not safe",
  "beat me", "beats me", "beating me", "he hit me", "hit me again", "punched me", "kicked me",
];

// Ge'ez script Amharic.
const AMHARIC = [
  "ይገድለኛል", "ሊገድለኝ", "ልገድል", "ሊገድሉኝ", "ይገድሉኛል", "ገደለኝ", "ይገድሉኝ",
  "ራሴን ላጥፋ", "ራሴን ማጥፋት", "ራሴን ልገድል", "ራሴን መግደል", "መሞት እፈልጋለሁ", "ልሞት ነው", "ብሞት ይሻለኛል",
  "ቢላዋ", "ቢላ", "ሽጉጥ", "ጠመንጃ", "ገጀራ", "አሲድ", "ያቃጥለኛል", "አቃጠለኝ",
  "አነቀኝ", "ያንቀኛል", "ታነቅኩ", "መተንፈስ አልቻልኩም",
  "ደፈረኝ", "ደፈሩኝ", "አስገድዶ", "ተደፈርኩ",
  "ደም እየፈሰሰኝ", "ደም እየፈሰሰ", "ቆለፈብኝ", "ዘግቶብኝ", "ፓስፖርቴን ወሰደ", "ማምለጥ አልችልም",
  "እየመጣ ነው", "አድኑኝ", "እርዱኝ", "ደህና አይደለሁም", "አደጋ ላይ ነኝ",
  // physical violence (he beat / hit / kicked me)
  "ደበደበኝ", "ደበደቡኝ", "ይደበድበኛል", "እየደበደበኝ", "መታኝ", "ይመታኛል", "ረገጠኝ",
];

// Amharic written in Latin letters (common spellings; matched after normalising).
const AMHARIC_LATIN = [
  "yigedilegnal", "yegedelegnal", "ligedilegn", "ligedlegn", "gedelegn", "yigedlugnal",
  "rasen lateffa", "rasen latefa", "rasen ategfa", "rasen megdel", "memot efelgalehu", "mot efelgalehu", "lmot new",
  "bilawa", "shigut", "shiguT", "temenja", "gejera", "asid",
  "anekegn", "yanekegnal", "deferegn", "deferugn", "tedeferku", "asgeddo",
  "dem eyefese", "kolefebign", "debedebegn", "yidebedibegnal", "metagn", "adinugn", "adnugn", "irdugn", "erdugn", "dehna aydelehum", "adega lay negn",
];

// Afaan Oromo.
const OROMO = [
  "na ajjeesa", "na ajjeesuu", "na ajjeesuuf", "na ajjeesu", "ajjeesuuf jira", "of ajjeesuu", "of ajjeesa",
  "du'uun barbaada", "duuti barbaada", "du'uu barbaada",
  "albee", "qawwee", "shuguxii", "na gubuu", "na gube",
  "na hudhe", "na hudha", "hafuura baafachuu hin danda'u",
  "na gudeede", "gudeeddii", "humnaan na", "na gudeedan",
  "dhiigni", "dhiiga", "na cufe", "paaspoortii koo fudhate", "baqachuu hin danda'u",
  "na oolchaa", "na gargaaraa", "nagaa miti", "balaa keessa jira",
  "na rukute", "na rukuta", "na reebe", "na reeba",
];

const ALL = [...ENGLISH, ...AMHARIC, ...AMHARIC_LATIN, ...OROMO].map(normalize);

/** Lower case, unify apostrophes and whitespace; Ge'ez is left as written. */
export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘`ʼ]/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type FailsafeCheck = { hit: boolean };

export function checkFailsafe(text: string): FailsafeCheck {
  const haystack = ` ${normalize(text)} `;
  // Substring match on purpose: Amharic and Oromo attach suffixes and prefixes to words.
  return { hit: ALL.some((needle) => needle.length > 0 && haystack.includes(needle)) };
}
