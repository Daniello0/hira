/** The part of a browser voice the choice reads. */
export interface VoiceInfo {
  name: string;
  lang: string;
  localService: boolean;
}

/**
 * Women's voices shipped with macOS, iOS, Windows, and Chrome for the five call languages.
 * Browsers do not report a voice's gender, so the name is the only sign.
 */
const FEMALE = [
  'milena', 'katya', 'irina', 'svetlana', 'dariya', 'русский',
  'samantha', 'ava', 'allison', 'susan', 'victoria', 'karen', 'moira', 'tessa', 'serena', 'zoe', 'nicky', 'zira', 'aria', 'jenny', 'female',
  'monica', 'mónica', 'paulina', 'marisol', 'helena', 'sabina', 'elvira', 'laura',
  'anna', 'petra', 'hedda', 'katja', 'marlene', 'vicki',
  'amélie', 'amelie', 'audrey', 'aurélie', 'marie', 'hortense', 'julie', 'denise',
];
const MALE = [
  'yuri', 'pavel', 'dmitry', 'alex', 'daniel', 'fred', 'tom', 'aaron', 'arthur', 'oliver', 'rishi', 'guy', 'david', 'mark',
  'jorge', 'diego', 'juan', 'pablo', 'raul', 'thomas', 'markus', 'yannick', 'stefan', 'nicolas', 'paul', 'male',
];

/** macOS sound effects and the robotic Eloquence voices: never Hira's voice while another one exists. */
const NOVELTY = [
  'albert', 'bad', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'wobble', 'good', 'jester', 'junior', 'organ',
  'superstar', 'ralph', 'trinoids', 'whisper', 'zarvox', 'kathy', 'fred', 'hysterical', 'deranged', 'princess',
];
const ELOQUENCE = ['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley'];

/**
 * The voice for `lang`: a woman's voice of that language, the best quality the system has (Premium, then
 * Enhanced), and one that runs on the device. Null when the system has no voice of that language.
 */
export function pickVoice<T extends VoiceInfo>(voices: readonly T[], lang: string): T | null {
  const base = lang.slice(0, 2).toLowerCase();
  const same = voices.filter((voice) => voice.lang.replace('_', '-').toLowerCase().startsWith(base));
  let best: T | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const voice of same) {
    const score = voiceScore(voice, lang);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

function voiceScore(voice: VoiceInfo, lang: string): number {
  const name = voice.name.toLowerCase();
  const words = name.split(/[^\p{L}]+/u);
  let score = 0;
  if (FEMALE.some((female) => words.includes(female))) score += 8;
  if (MALE.some((male) => words.includes(male))) score -= 8;
  if (NOVELTY.includes(words[0] ?? '')) score -= 30;
  if (ELOQUENCE.includes(words[0] ?? '')) score -= 12;
  if (name.includes('premium')) score += 4;
  else if (name.includes('enhanced') || name.includes('natural')) score += 3;
  if (voice.localService) score += 2;
  if (voice.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) score += 1;
  return score;
}
