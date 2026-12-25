export type FoodItem = {
  name: string;
  amount: string;
  cal: number;
  p: number;
  c: number;
  f: number;
};

export type FoodSource = 'common' | 'packaged' | 'manual' | 'recent' | 'meal' | 'claude';

export type FoodEntry = {
  id: string;
  text: string;
  time: string;
  ts: number;
  items: FoodItem[];
  note?: string;
  source?: FoodSource;
};

export type WorkoutKind = 'strength' | 'cardio' | 'bodyweight' | 'other';

/** One logged exercise. Which fields matter depends on the kind:
 *  strength: weight (lb), sets, reps.  bodyweight: sets, reps (optional extra lb).
 *  cardio: minutes, distance (mi), speed (mph), incline (%).  other: minutes, note. */
export type Workout = {
  id: string;
  kind: WorkoutKind;
  name: string;
  weight?: number;
  sets?: number;
  reps?: number;
  minutes?: number;
  distance?: number;
  speed?: number;
  incline?: number;
  note?: string;
  ts: number;
};

export type Day = {
  date: string;
  foods: FoodEntry[];
  workouts: Workout[];
  weight: number | null;
  /** Cups of water (8 oz each). */
  water?: number;
};

export type Goals = { cal?: number; p?: number; c?: number; f?: number; water?: number };

export type Theme = 'system' | 'light' | 'dark';

/** restSeconds: rest timer length after logging a set; 0 turns it off. */
/** share: what accepted friends can see besides PRs (off by default). */
/** cloudBackup: when signed in, keep a private copy of everything in your account. */
export type Settings = {
  goals: Goals;
  theme: Theme;
  restSeconds: number;
  share: { goals: boolean; lifts: boolean; streak: boolean; week: boolean };
  cloudBackup: boolean;
};

export type Totals = {
  cal: number;
  p: number;
  c: number;
  f: number;
  lift: number;
  minutes: number;
  miles: number;
  workouts: number;
};

/** A food the person can pick, with nutrition per 100 g and named portions. */
export type FoodChoice = {
  key: string;
  name: string;
  detail?: string;
  per100: { cal: number; p: number; c: number; f: number };
  portions: { label: string; g: number }[];
  source: FoodSource;
};

/** A usual meal or shake saved to add again in one tap. */
export type Meal = { id: string; name: string; items: FoodItem[] };

/** A saved routine like "Push day": the exercises, in order. Numbers come from last time. */
export type TemplateStep = { kind: WorkoutKind; name: string };
export type Template = { id: string; name: string; steps: TemplateStep[] };
