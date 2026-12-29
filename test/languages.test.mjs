import { test } from 'node:test'
import assert from 'node:assert/strict'
import { locales, supportedLanguage, htmlLanguage } from '../src/languages.mjs'
import { speakers } from '../src/speakers.mjs'
import { rolesAtWork, routeRequest } from '../src/crew.mjs'

const checks = {
  'en-IN': [
    'Ananya, run the tests',
    'Arjun, inspect the logs',
    'Priya, check complaints',
    'Meera, assess the impact',
    'Ananya, do not run tests',
  ],
  'hi-IN': [
    'अनन्या, टेस्ट करो',
    'अर्जुन, लॉग देखो',
    'प्रिया, शिकायतें देखो',
    'मीरा, असर देखो',
    'अनन्या, टेस्ट मत करो',
  ],
  'kn-IN': [
    'ಅನನ್ಯಾ, ಟೆಸ್ಟ್ ಮಾಡಿ',
    'ಅರ್ಜುನ್, ಲಾಗ್ ಪರಿಶೀಲಿಸಿ',
    'ಪ್ರಿಯಾ, ದೂರುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ',
    'ಮೀರಾ, ಪರಿಣಾಮ ಪರಿಶೀಲಿಸಿ',
    'ಅನನ್ಯಾ, ಟೆಸ್ಟ್ ಮಾಡಬೇಡಿ',
  ],
  'ta-IN': [
    'அனன்யா, சோதனை செய்',
    'அர்ஜுன், பதிவுகளை பார்',
    'பிரியா, புகார்களை பார்',
    'மீரா, பாதிப்பை பார்',
    'அனன்யா, சோதனை செய்ய வேண்டாம்',
  ],
  'bn-IN': [
    'অনন্যা, টেস্ট চালাও',
    'অর্জুন, লগ দেখো',
    'প্রিয়া, অভিযোগগুলো দেখো',
    'মীরা, প্রভাব পরীক্ষা করো',
    'অনন্যা, টেস্ট চালাবেন না',
  ],
  'te-IN': [
    'అనన్య, పరీక్షలు నడపండి',
    'అర్జున్, లాగ్‌లు చూడండి',
    'ప్రియా, ఫిర్యాదులను పరిశీలించండి',
    'మీరా, ప్రభావం చూడండి',
    'అనన్య, టెస్ట్ చేయకండి',
  ],
  'ml-IN': [
    'അനന്യ, ടെസ്റ്റ് നടത്തൂ',
    'അർജുൻ, ലോഗുകൾ പരിശോധിക്കൂ',
    'പ്രിയ, പരാതികൾ പരിശോധിക്കൂ',
    'മീര, ആഘാതം പരിശോധിക്കൂ',
    'അനന്യ, ടെസ്റ്റ് നടത്തരുത്',
  ],
  'mr-IN': [
    'अनन्या, चाचण्या चालवा',
    'अर्जुन, लॉग तपासा',
    'प्रिया, तक्रारी तपासा',
    'मीरा, परिणाम तपासा',
    'अनन्या, चाचण्या चालवू नका',
  ],
  'gu-IN': [
    'અનન્યા, ટેસ્ટ ચલાવો',
    'અર્જુન, લોગ તપાસો',
    'પ્રિયા, ફરિયાદો તપાસો',
    'મીરા, અસર તપાસો',
    'અનન્યા, ટેસ્ટ ન ચલાવો',
  ],
  'pa-IN': ['ਅਨਨਿਆ, ਟੈਸਟ ਚਲਾਓ', 'ਅਰਜੁਨ, ਲੌਗ ਦੇਖੋ', 'ਪ੍ਰਿਆ, ਸ਼ਿਕਾਇਤਾਂ ਦੇਖੋ', 'ਮੀਰਾ, ਅਸਰ ਦੇਖੋ', 'ਅਨਨਿਆ, ਟੈਸਟ ਨਾ ਚਲਾਓ'],
  'od-IN': [
    'ଅନନ୍ୟା, ପରୀକ୍ଷା କରନ୍ତୁ',
    'ଅର୍ଜୁନ, ଲଗ୍ ଦେଖନ୍ତୁ',
    'ପ୍ରିୟା, ଅଭିଯୋଗ ଯାଞ୍ଚ କରନ୍ତୁ',
    'ମୀରା, ପ୍ରଭାବ ଦେଖନ୍ତୁ',
    'ଅନନ୍ୟା, ପରୀକ୍ଷା କରନ୍ତୁ ନାହିଁ',
  ],
}
test('Language coverage is shared across UI, sync and speech', () => {
  const codes = Object.keys(locales).sort()
  assert.equal(codes.length, 11)
  assert.deepEqual(codes, Object.keys(checks).sort())
  assert.deepEqual(codes, Object.keys(speakers).sort())
  assert.equal(htmlLanguage('od-IN'), 'or-IN')
  for (const invalid of [null, {}, ['te-IN'], 'toString', '__proto__', 'or-IN', 'unknown'])
    assert.equal(supportedLanguage(invalid), false)
})
for (const [code, lines] of Object.entries(checks)) {
  test(code + ' supports every role and respects negative commands', () => {
    assert.ok(supportedLanguage(code))
    assert.match(locales[code].label, locales[code].script)
    assert.deepEqual(Object.keys(speakers[code]).sort(), Object.keys(rolesAtWork).sort())
    assert.equal(new Set(Object.values(speakers[code])).size, 4)
    for (const [i, by] of ['Ananya', 'Arjun', 'Priya', 'Meera', 'Ananya'].entries()) {
      assert.deepEqual(
        routeRequest(lines[i], by === 'Priya' ? 'Meera' : 'Priya'),
        { by, assign: i < 4 },
        lines[i],
      )
    }
  })
}
test('Code-mixed questions remain conversations, only checks can be delegated', () => {
  assert.deepEqual(routeRequest('অর্জুন, can you check the logs?', 'Priya'), { by: 'Arjun', assign: true })
  assert.deepEqual(routeRequest('ప్రియా, how many complaints?', 'Arjun'), { by: 'Priya', assign: false })
  assert.equal(routeRequest('ਮੀਰਾ, deploy this now', 'Meera').assign, false)
})
