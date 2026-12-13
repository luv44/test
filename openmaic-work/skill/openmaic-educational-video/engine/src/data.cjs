/* Lesson data: Hindi script, timing model, quiz.  Pure data + a tiny timing solver.
   Timing model: every caption step stays on screen for
       max(MIN, BASE + PER_CHAR * visibleChars) + extra     seconds
   so beginners always get enough time to read. Visuals are keyed to step marks, so
   changing a sentence automatically re-times the whole lesson. */
(function (g) {
  const BASE = 1.6, PER_CHAR = 0.062, MIN = 2.6, EXTRA_SCALE = 0.55;
  const strip = (s) => s.replace(/<[^>]+>/g, '');
  const D = 'd', T = 't', V = 'v', S = 's'; // colour keys used in caption markup

  const raw = [
    { id: 'intro', no: 1, title: 'गाड़ी की स्पीड', sub: 'Introduction', steps: [
      { id: 'hello', text: 'नमस्ते दोस्तों! आज हम <b class="v">कैलकुलस</b> सीखेंगे — बिल्कुल शुरू से, आसान हिंदी में।' },
      { id: 'watch', text: 'देखिए, यह गाड़ी धीरे-धीरे अपनी <b class="v">स्पीड</b> बढ़ा रही है। साथ में <b class="t">टाइम</b> और <b class="d">डिस्टेंस</b> के काउंटर भी चल रहे हैं।', extra: 4 },
      { id: 'ask', text: 'गाड़ी की स्पीड हर पल बदल रही है। लेकिन किसी एक पल की सही स्पीड कैसे निकालें?', extra: 3.5 },
    ]},
    { id: 'dist', no: 2, title: 'डिस्टेंस और टाइम', sub: 'Distance & time', steps: [
      { id: 'one', text: 'अब गाड़ी को हर सेकंड पर देखते हैं। <b class="t">1 सेकंड</b> में गाड़ी <b class="d">1 मीटर</b> चली।', extra: 2.5 },
      { id: 'two', text: '<b class="t">2 सेकंड</b> में गाड़ी <b class="d">4 मीटर</b> चली।', extra: 2.5 },
      { id: 'three', text: '<b class="t">3 सेकंड</b> में गाड़ी <b class="d">9 मीटर</b> चली।', extra: 2.5 },
      { id: 'four', text: '<b class="t">4 सेकंड</b> में गाड़ी <b class="d">16 मीटर</b> चली।', extra: 2.5 },
      { id: 'graph', text: 'हर बिंदु ग्राफ़ पर टाइम और डिस्टेंस का जोड़ा है। बिंदुओं को जोड़ने पर एक मुड़ी हुई रेखा बनती है।', extra: 1 },
      { id: 'formula', text: 'इस पैटर्न का फ़ॉर्मूला है: <b class="d">s(t) = t²</b>', extra: 2 },
      { id: 'meaning', text: '<b class="d">s</b> = डिस्टेंस (दूरी), <b class="t">t</b> = टाइम (समय), और <b>t²</b> का मतलब t × t। जैसे 3² = 3 × 3 = 9।', extra: 2 },
    ]},
    { id: 'question', no: 3, title: 'असली सवाल', sub: 'The real question', steps: [
      { id: 'q', text: 'ठीक <b class="t">तीन सेकंड</b> पर गाड़ी की स्पीड कितनी होगी?', extra: 3 },
      { id: 'avg1', text: '<b class="v">एवरेज स्पीड</b> = कुल डिस्टेंस ÷ कुल टाइम। 0 से 3 सेकंड में गाड़ी 9 मीटर चली, तो एवरेज स्पीड = 9 ÷ 3 = <b class="v">3 m/s</b>।', extra: 2 },
      { id: 'avg2', text: 'पर 3 से 4 सेकंड में गाड़ी 7 मीटर चली — यानी एवरेज स्पीड <b class="v">7 m/s</b>। स्पीड तो लगातार बढ़ रही है!', extra: 2 },
      { id: 'moment', text: 'हमें चाहिए ठीक <b class="t">उसी पल</b> की स्पीड — जो स्पीडोमीटर पर दिखती है। एवरेज स्पीड और उस पल की स्पीड अलग चीज़ें हैं।', extra: 2.5 },
    ]},
    { id: 'diff', no: 4, title: 'डिफरेंशिएशन क्यों काम करता है', sub: 'Why differentiation works', steps: [
      { id: 'idea', text: 'एक पल में गाड़ी चलती ही नहीं, इसलिए सीधे भाग नहीं दे सकते। चालाकी: 3 सेकंड से <b class="t">थोड़ा आगे</b>, 3.1 सेकंड तक देखते हैं।', extra: 3 },
      { id: 'd9', text: '3 सेकंड पर डिस्टेंस = 3² = <b class="d">9 मीटर</b>। 3.1 सेकंड पर डिस्टेंस = 3.1 × 3.1 = <b class="d">9.61 मीटर</b>।', extra: 2 },
      { id: 'dd', text: 'चली हुई दूरी = 9.61 − 9 = <b class="d">0.61 मीटर</b>। टाइम का अंतर = <b class="t">0.1 सेकंड</b>।', extra: 2 },
      { id: 'avg', text: 'एवरेज स्पीड = 0.61 ÷ 0.1 = <b class="v">6.1 m/s</b>। यह 3 सेकंड की स्पीड के काफ़ी पास है!', extra: 2 },
      { id: 'shrink', text: 'अब टाइम का अंतर और छोटा करते हैं। देखिए स्पीड कहाँ पहुँचती है।', extra: 0.5 },
      { id: 'g1', text: '<b class="t">1 सेकंड</b> का अंतर → <b class="v">7 m/s</b>', extra: 1.2 },
      { id: 'g2', text: '<b class="t">0.1 सेकंड</b> का अंतर → <b class="v">6.1 m/s</b>', extra: 1.2 },
      { id: 'g3', text: '<b class="t">0.01 सेकंड</b> का अंतर → <b class="v">6.01 m/s</b>', extra: 1.2 },
      { id: 'g4', text: '<b class="t">0.001 सेकंड</b> का अंतर → <b class="v">6.001 m/s</b>', extra: 1.2 },
      { id: 'tan', text: 'ग्राफ़ पर दोनों बिंदु पास आते जा रहे हैं, और उन्हें जोड़ने वाली रेखा एक <b class="v">टैंजेंट (स्पर्श रेखा)</b> बनती जा रही है।', extra: 2 },
      { id: 'six', text: 'जैसे-जैसे समय का अंतर छोटा होता जाता है, स्पीड <b class="v">छह</b> के करीब पहुँचती जाती है।', extra: 2 },
      { id: 'name', text: 'इसलिए ठीक 3 सेकंड पर स्पीड = <b class="v">6 m/s</b>। इस तरीके को ही <b class="v">डिफरेंशिएशन</b> कहते हैं।', extra: 2.5 },
    ]},
    { id: 'power', no: 5, title: 'पावर रूल क्यों काम करता है', sub: 'Why the power rule works', steps: [
      { id: 'why', text: 'लेकिन 6 कहाँ से आया? सिर्फ़ रटने से काम नहीं चलेगा — देखिए कि <b class="d">t²</b> से <b class="v">2t</b> क्यों बनता है।', extra: 2.5 },
      { id: 'sq', text: 'यह एक वर्ग है जिसकी भुजा <b class="t">t</b> है। इसका क्षेत्रफल = t × t = <b class="d">t²</b>।', extra: 2 },
      { id: 'grow', text: 'अब भुजा को थोड़ा-सा बढ़ाकर <b class="t">t + h</b> कर देते हैं। h एक बहुत छोटा बदलाव है — जैसे 0.1।', extra: 3 },
      { id: 'parts', text: 'बढ़े हुए हिस्से को देखिए: यह <b class="v">दो आयत</b> और <b class="h">एक छोटा वर्ग</b> में बँट जाता है।', extra: 2 },
      { id: 'areas', text: 'हर आयत की लंबाई t और चौड़ाई h है, तो क्षेत्रफल = <b class="v">t × h</b>। छोटे वर्ग का क्षेत्रफल = h × h = <b class="h">h²</b>।', extra: 2 },
      { id: 'eq', text: 'नया क्षेत्रफल − पुराना क्षेत्रफल = बढ़ा हुआ क्षेत्रफल:<br><b class="d">(t + h)² − t² = 2th + h²</b>', extra: 3 },
      { id: 'div', text: 'स्पीड = बदलाव ÷ टाइम का अंतर। टाइम का अंतर h है, इसलिए h से भाग देते हैं: <b class="v">(2th + h²) ÷ h = 2t + h</b>', extra: 3 },
      { id: 'zero', text: 'अब h को छोटा करते जाइए। छोटा वर्ग h² तो इतना पतला हो जाता है कि लगभग गायब हो जाता है।', extra: 4 },
      { id: 'two', text: 'h शून्य के पास पहुँचा, तो <b class="v">2t + h</b> बन गया <b class="v">2t</b>। यानी स्पीड <b class="v">v(t) = 2t</b>।', extra: 2.5 },
      { id: 'v3', text: '3 सेकंड पर: v(3) = 2 × 3 = <b class="v">6 m/s</b>। बिल्कुल वही जवाब, जो हमें पिछले सीन में मिला था!', extra: 3 },
    ]},
    { id: 'integ', no: 6, title: 'इंटीग्रेशन क्यों काम करता है', sub: 'Why integration works', steps: [
      { id: 'rev', text: 'अब उल्टा सवाल: अगर हर पल की <b class="v">स्पीड</b> पता हो, तो कुल <b class="d">डिस्टेंस</b> कैसे निकालें? यह स्पीड-टाइम ग्राफ़ है: v(t) = 2t।', extra: 2.5 },
      { id: 'rect', text: 'थोड़े-से टाइम में स्पीड लगभग एक जैसी रहती है। तब <b class="v">स्पीड × टाइम = डिस्टेंस</b> — यानी एक पतले आयत का क्षेत्रफल।', extra: 2.5 },
      { id: 'n3', text: 'ग्राफ़ के नीचे के हिस्से को सिर्फ़ <b>3 आयतों</b> में बाँटें, तो जोड़ = 0 + 2 + 4 = <b class="d">6 मीटर</b>। यह कम है, क्योंकि कुछ हिस्सा छूट गया।', extra: 3 },
      { id: 'more', text: 'आयत बढ़ाते जाइए और उनकी चौड़ाई घटाते जाइए। छूटा हुआ हिस्सा कम होता जाता है।', extra: 1 },
      { id: 'r6', text: '<b>6 आयत</b> → <b class="d">7.5 मीटर</b>', extra: 1.5 },
      { id: 'r12', text: '<b>12 आयत</b> → <b class="d">8.25 मीटर</b>', extra: 1.5 },
      { id: 'r30', text: '<b>30 आयत</b> → <b class="d">8.7 मीटर</b>', extra: 1.5 },
      { id: 'r150', text: '<b>150 आयत</b> → <b class="d">8.94 मीटर</b>', extra: 1.5 },
      { id: 'sum', text: 'छोटे-छोटे टुकड़ों का जोड़ <b class="d">9 मीटर</b> के बिल्कुल करीब पहुँच जाता है। यही <b class="v">इंटीग्रेशन</b> है।', extra: 2.5 },
      { id: 'calc', text: '0 से 3 तक 2t का इंटीग्रल:<br><b class="d">= 3² − 0² = 9 − 0 = 9 मीटर</b>', extra: 3 },
      { id: 'whyint', text: 'ऐसा इसलिए, क्योंकि t² का डिफरेंशिएशन 2t है। तो 2t को जोड़ने पर t² वापस मिलता है — और गाड़ी सचमुच 9 मीटर चली थी!', extra: 3 },
    ]},
    { id: 'final', no: 7, title: 'आख़िरी तुलना', sub: 'Final comparison', steps: [
      { id: 'side', text: 'अब दोनों विचारों को साथ-साथ देखते हैं।', extra: 1.5 },
      { id: 'dif', text: '<b class="v">डिफरेंशिएशन</b> से पता चलता है कि कोई चीज़ कितनी तेज़ी से बदल रही है।', extra: 2.5 },
      { id: 'int', text: '<b class="d">इंटीग्रेशन</b> छोटे-छोटे बदलावों को जोड़कर कुल हिसाब बताता है।', extra: 2.5 },
      { id: 'inv', text: 'डिस्टेंस t² से स्पीड 2t मिली, और स्पीड 2t से वापस डिस्टेंस t² मिला। दोनों एक-दूसरे के <b class="t">उल्टे</b> हैं।', extra: 2.5 },
      { id: 'sum', text: 'याद रखिए: <b class="t">छोटा बदलाव लो</b> → <b class="v">भाग दो</b> → <b class="d">शून्य के पास ले जाओ</b>। बधाई हो! आपने कैलकुलस की पहली सीढ़ी चढ़ ली।', extra: 4 },
    ]},
  ];

  // ---- timing solver ----
  const len = (s) => Array.from(strip(s).replace(/\s+/g, '')).length;
  let cursor = 0;
  const TRANSITION = 0.9; // lead-in of every scene (wipe), steps start after it
  const scenes = raw.map((sc) => {
    const start = cursor;
    let c = start + TRANSITION;
    const marks = {}, durs = {};
    const steps = sc.steps.map((st, i) => {
      const dur = Math.max(MIN, BASE + PER_CHAR * len(st.text)) + (st.extra || 0) * EXTRA_SCALE;
      const out = { ...st, index: i, at: c, dur, end: c + dur, chars: len(st.text) };
      marks[st.id] = c; durs[st.id] = dur; c += dur;
      return out;
    });
    const tail = 0.7;
    const end = c + tail;
    cursor = end;
    return { ...sc, start, end, dur: end - start, steps, marks, durs, lead: TRANSITION };
  });

  const quiz = [
    { q: 's(t) = t² हो, तो t = 5 सेकंड पर डिस्टेंस कितनी होगी?', opts: ['10 मीटर', '25 मीटर', '7 मीटर', '5 मीटर'], a: 1,
      sol: ['फ़ॉर्मूला: s(t) = t²', 't की जगह 5 रखिए: s(5) = 5²', '5² का मतलब 5 × 5 = 25', 'उत्तर: 25 मीटर'] },
    { q: '2 सेकंड पर डिस्टेंस 4 मीटर और 3 सेकंड पर 9 मीटर है। 2 से 3 सेकंड के बीच एवरेज स्पीड क्या है?', opts: ['4 m/s', '9 m/s', '5 m/s', '6 m/s'], a: 2,
      sol: ['चली हुई दूरी = 9 − 4 = 5 मीटर', 'टाइम का अंतर = 3 − 2 = 1 सेकंड', 'एवरेज स्पीड = दूरी ÷ टाइम = 5 ÷ 1 = 5', 'उत्तर: 5 m/s'] },
    { q: 'दूरी s(t) = t² के लिए (t + h)² − t² = 2th + h² है। h से भाग देकर h को शून्य के पास ले जाएँ, तो t = 4 पर स्पीड क्या होगी?', opts: ['4 m/s', '16 m/s', '8 m/s', '2 m/s'], a: 2,
      sol: ['(2th + h²) ÷ h = 2t + h', 'h → 0 पर 2t + h बनता है 2t', 'v(t) = 2t, तो v(4) = 2 × 4 = 8', 'उत्तर: 8 m/s'] },
    { q: 'स्पीड-टाइम ग्राफ़ में हर पतला आयत (स्पीड × थोड़ा टाइम) क्या बताता है?', opts: ['थोड़ी-सी दूरी (डिस्टेंस)', 'थोड़ा-सा टाइम', 'गाड़ी का वज़न', 'सड़क की चौड़ाई'], a: 0,
      sol: ['स्पीड × टाइम = डिस्टेंस', 'पतले आयत में टाइम बहुत थोड़ा है', 'इसलिए आयत का क्षेत्रफल = थोड़ी-सी दूरी', 'सारे आयत जोड़ने पर कुल दूरी मिलती है'] },
    { q: 'v(t) = 2t का 0 से 4 सेकंड तक इंटीग्रल (कुल दूरी) कितना होगा?', opts: ['8 मीटर', '4 मीटर', '16 मीटर', '2 मीटर'], a: 2,
      sol: ['2t का इंटीग्रल t² है (क्योंकि t² का डिफरेंशिएशन 2t है)', 'ऊपरी सीमा 4 और निचली सीमा 0 रखिए', '4² − 0² = 16 − 0 = 16', 'उत्तर: 16 मीटर (टेबल में s(4) = 16 भी था!)'] },
  ];

  g.LessonData = { scenes, quiz, totalDuration: cursor, constants: { BASE, PER_CHAR, MIN, EXTRA_SCALE, TRANSITION } };
  if (typeof module !== 'undefined') module.exports = g.LessonData;
})(typeof window !== 'undefined' ? window : globalThis);
