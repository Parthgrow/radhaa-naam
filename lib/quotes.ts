/**
 * Quotes for the share card. Hindi only.
 *
 * `source` is shown under the quote. Lines from a known text keep their
 * source; Sanskrit verses are given as a Hindi meaning and marked (भावार्थ).
 * Lines written for this app have no source and show none.
 * A "\n" is a line break on the card (dohas break at their natural pause).
 */
export type Quote = { text: string; source?: string };

export const QUOTES: Quote[] = [
  // From known texts and poets
  { text: "मेरी भव बाधा हरौ,\nराधा नागरि सोय।\nजा तन की झाँईं परै,\nस्यामु हरित दुति होय॥", source: "बिहारी सतसई" },
  { text: "कलियुग केवल नाम अधारा।\nसुमिरि सुमिरि नर उतरहिं पारा॥", source: "श्रीरामचरितमानस, उत्तरकाण्ड" },
  { text: "भायँ कुभायँ अनख आलसहूँ।\nनाम जपत मंगल दिसि दसहूँ॥", source: "श्रीरामचरितमानस, बालकाण्ड" },
  { text: "सब यज्ञों में मैं जप-यज्ञ हूँ।", source: "श्रीमद्भगवद्गीता १०.२५ (भावार्थ)" },
  { text: "हरि-नाम का संकीर्तन सब पापों का नाश कर देता है।", source: "श्रीमद्भागवत १२.१३.२३ (भावार्थ)" },
  { text: "भक्ति ईश्वर के प्रति परम प्रेम-रूपा है।", source: "नारद भक्ति सूत्र २ (भावार्थ)" },
  {
    text: "तिनके से भी नम्र होकर, वृक्ष-सा सहनशील बनकर, स्वयं मान न चाहकर और सबको मान देकर — सदा हरि-नाम लो।",
    source: "श्री चैतन्य महाप्रभु, शिक्षाष्टकम् (भावार्थ)",
  },
  { text: "बूझत स्याम कौन तू गोरी।\nकहाँ रहति काकी है बेटी,\nदेखी नहीं कहूँ ब्रज खोरी॥", source: "सूरदास" },
  { text: "मानुष हौं तो वही रसखान,\nबसौं ब्रज गोकुल गाँव के ग्वारन।", source: "रसखान" },
  { text: "या लकुटी अरु कामरिया पर,\nराज तिहूँ पुर को तजि डारौं।", source: "रसखान" },
  { text: "मेरे तो गिरधर गोपाल,\nदूसरो न कोई।", source: "मीराबाई" },

  // Popular sayings and bhajan lines
  { text: "राधे राधे जपो,\nचले आएँगे बिहारी।", source: "ब्रज भजन" },
  { text: "राधा बिना श्याम आधे।", source: "ब्रज लोकोक्ति" },

  // Written for the app
  { text: "जहाँ राधा, वहाँ श्याम।" },
  { text: "राधा नाम में ही\nसारा वृंदावन बसता है।" },
  { text: "हर मनका एक प्रणाम है,\nश्री राधा के चरणों में।" },
  { text: "जो राधा नाम जपे,\nउसका मन ही बरसाना बन जाए।" },
  { text: "मन भटके तो भटकने दो,\nजीभ पर राधा नाम रहने दो।" },
  { text: "किशोरी जी की कृपा माँगी नहीं जाती,\nजपते-जपते बरस जाती है।" },
  { text: "राधा नाम —\nसबसे छोटा, सबसे मीठा मंत्र।" },
  { text: "एक माला रोज़,\nएक कदम बरसाने की ओर।" },
  { text: "जब कहने को कुछ न बचे,\nतब बस ‘राधे’ कह देना।" },
  { text: "राधा नाम के लिए न कोई समय चाहिए, न कोई नियम —\nबस प्रेम चाहिए।" },
  { text: "श्री राधा प्रेम हैं,\nऔर प्रेम ही भक्ति का सार है।" },
  { text: "हर साँस में राधे,\nहर धड़कन में श्याम।" },
  { text: "जिस घर में राधा नाम गूँजे,\nवहाँ कृपा अपने आप आती है।" },
  { text: "जप गिनती के लिए नहीं,\nपर गिनती जप की याद दिलाती है।" },
  { text: "ब्रज की रज और राधा का नाम —\nइससे बड़ा कोई धन नहीं।" },
  { text: "नाम जपना हमारा काम,\nकृपा करना किशोरी जी का।" },
  { text: "बरसाने की गलियों जैसा मीठा है\nश्री राधा का नाम।" },
];

/** The same quote for everyone on a given day (YYYY-MM-DD), cycling through the list. */
export function quoteIndexForDay(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 86_400_000) || 0;
  return ((day % QUOTES.length) + QUOTES.length) % QUOTES.length;
}
