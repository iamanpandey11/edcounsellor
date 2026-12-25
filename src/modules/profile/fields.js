export const profileFields = [
  { name: "stage", label: "Where are you in your journey?", options: ["Studying in Class 10", "Completed Class 10", "Exploring for a student"] },
  { name: "board", label: "Education board", placeholder: "e.g. CBSE, ICSE, or your state board", max: 80 },
  { name: "region", label: "State or region", placeholder: "e.g. Maharashtra", max: 80 },
  { name: "subjects", label: "Subjects you enjoy", placeholder: "e.g. Biology, history, mathematics", max: 200 },
  { name: "interests", label: "What interests you?", placeholder: "Things you enjoy in or outside school", max: 400, multiline: true },
  { name: "paths", label: "Paths you are considering", placeholder: "Science, Commerce, Humanities, a diploma, or not sure yet", max: 200 },
  { name: "performance", label: "How are your studies going?", placeholder: "A broad description or marks, if you want to share", max: 200 },
  { name: "goals", label: "What would you like help with?", placeholder: "Your questions, hopes, or things you want to explore", max: 600, multiline: true },
  { name: "constraints", label: "Anything else to keep in mind?", placeholder: "Optional budget, location, or learning preferences", max: 400, multiline: true },
];

export const emptyProfile = Object.fromEntries(profileFields.map((field) => [field.name, ""]));
