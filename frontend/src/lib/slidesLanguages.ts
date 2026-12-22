/** Languages the presentation is available in. `name` is what ?lang= accepts. */
export const LANGUAGES = [
  { name: "English", native: "English", code: "en" },
  { name: "Hindi", native: "हिन्दी", code: "hi" },
  { name: "Gujarati", native: "ગુજરાતી", code: "gu" },
  { name: "Marathi", native: "मराठी", code: "mr" },
  { name: "Tamil", native: "தமிழ்", code: "ta" },
  { name: "Telugu", native: "తెలుగు", code: "te" },
  { name: "Bengali", native: "বাংলা", code: "bn" },
  { name: "Kannada", native: "ಕನ್ನಡ", code: "kn" },
  { name: "Malayalam", native: "മലയാളം", code: "ml" },
  { name: "Punjabi", native: "ਪੰਜਾਬੀ", code: "pa" },
  { name: "Urdu", native: "اردو", code: "ur" },
] as const;

export const isRtl = (name: string) => name === "Urdu";
