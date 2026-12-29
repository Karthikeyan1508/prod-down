// API codes are Sarvam's. HTML uses the standard or-IN for Odia.
export const locales = {
  'en-IN': { name: 'English', label: 'English', script: /\p{Script=Latin}/u },
  'hi-IN': { name: 'Hindi', label: 'हिन्दी', script: /\p{Script=Devanagari}/u },
  'bn-IN': { name: 'Bengali', label: 'বাংলা', script: /\p{Script=Bengali}/u },
  'ta-IN': { name: 'Tamil', label: 'தமிழ்', script: /\p{Script=Tamil}/u },
  'te-IN': { name: 'Telugu', label: 'తెలుగు', script: /\p{Script=Telugu}/u },
  'kn-IN': { name: 'Kannada', label: 'ಕನ್ನಡ', script: /\p{Script=Kannada}/u },
  'ml-IN': { name: 'Malayalam', label: 'മലയാളം', script: /\p{Script=Malayalam}/u },
  'mr-IN': { name: 'Marathi', label: 'मराठी', script: /\p{Script=Devanagari}/u },
  'gu-IN': { name: 'Gujarati', label: 'ગુજરાતી', script: /\p{Script=Gujarati}/u },
  'pa-IN': { name: 'Punjabi', label: 'ਪੰਜਾਬੀ', script: /\p{Script=Gurmukhi}/u },
  'od-IN': { name: 'Odia', label: 'ଓଡ଼ିଆ', script: /\p{Script=Oriya}/u },
}

export const supportedLanguage = (code) => typeof code === 'string' && Object.hasOwn(locales, code)
export const htmlLanguage = (code) => (code === 'od-IN' ? 'or-IN' : code)
