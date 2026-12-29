// The text language is selected independently of the Bulbul voice persona.
// Where fewer than four suitable native personas exist, use a multilingual voice.
function voices(Meera, Arjun, Priya, Ananya) {
  return { Meera, Arjun, Priya, Ananya }
}
export const speakers = {
  'en-IN': voices(
    'aparna_en_edtech',
    'rohan_en_recovery',
    'simran_en_customer',
    'sanchita_en_companion',
  ),
  'hi-IN': voices(
    'kavya_hi_conversational',
    'amit_hi_conversational',
    'ritu_hi_customer',
    'sanchita_hi_edtech',
  ),
  'bn-IN': voices(
    'roopa_bn_conversational',
    'arnab_bn_conversation',
    'simran_en_customer',
    'sanchita_en_companion',
  ),
  'ta-IN': voices(
    'meenakshi_ta_narration',
    'vijay_ta_narration',
    'nila_ta_customer',
    'thenmozhi_ta_customer',
  ),
  'te-IN': voices(
    'kavitha_te_conversation',
    'charan_te_companion',
    'bindu_te_customer',
    'sravani_te_companion',
  ),
  'kn-IN': voices(
    'chaitra_kn_conversation',
    'chetan_kn_conversation',
    'sahana_kn_customer',
    'spoorthi_kn_customer',
  ),
  'ml-IN': voices(
    'anagha_ml_companion',
    'midhun_ml_companion',
    'nimisha_ml_companion',
    'sanchita_en_companion',
  ),
  'mr-IN': voices(
    'ishita_mr_conversational',
    'nilesh_mr_conversation',
    'ritu_mr_insurance',
    'neha_mr_narration',
  ),
  'gu-IN': voices(
    'pooja_gu_conversational',
    'bhavik_gu_conversation',
    'pooja_gu_customer',
    'sanchita_en_companion',
  ),
  'pa-IN': voices(
    'harpreet_pa_narration',
    'anand_pa_conversation',
    'simran_en_customer',
    'sanchita_en_companion',
  ),
  'od-IN': voices(
    'rashmita_or_companion',
    'niranjan_or_companion',
    'ipsita_or_customer',
    'jyotirmayee_or_edtech',
  ),
}

// Use multilingual personas where the expressive voice catalog differs.
// The target language still comes from the team's language selection.
export const expressiveSpeakers = {
  ...speakers,
  'ta-IN': voices(
    'aparna_en_edtech',
    'vijay_ta_narration',
    'simran_en_customer',
    'sanchita_en_companion',
  ),
  'te-IN': voices(
    'kavitha_te_conversation',
    'tarun_te_narration',
    'pooja_te_conversation',
    'sanchita_en_companion',
  ),
  'kn-IN': voices(
    'chaitra_kn_conversation',
    'chetan_kn_conversation',
    'suchitra_kn_narration',
    'sanchita_en_companion',
  ),
  'ml-IN': speakers['en-IN'],
  'od-IN': speakers['en-IN'],
}
