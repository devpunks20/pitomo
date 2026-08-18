export type Locale = "ru" | "en" | "kk" | "zh";
export type Theme = "light" | "dark";

export type User = {
  id: number;
  tg_id: string;
  username: string;
  first_name: string;
  last_name: string;
  photo_url: string;
  email?: string;
  birth_date?: string | null;
  locale?: Locale;
};

export type Vaccination = {
  id?: string;
  vaccine_name: string;
  product: string;
  batch: string;
  date: string;
  dose: string;
  vet: string;
};

export type Treatment = {
  id?: string;
  product: string;
  substance: string;
  dose: string;
  date: string;
  type: string;
};

export type Surgery = {
  id?: string;
  name: string;
  date: string;
  vet: string;
  notes: string;
};

export type Pet = {
  id: number;
  user_id: number;
  name: string;
  species: string;
  breed: string;
  birth_date: string | null;
  microchip: string;
  notes: string;
  sex: string;
  color: string;
  weight: string;
  photo_url: string;
  tattoo: string;
  passport_number: string;
  vaccinations: Vaccination[];
  treatments: Treatment[];
  surgeries: Surgery[];
  created_at: string;
  updated_at: string;
};

export type PetPayload = Omit<Pet, "id" | "user_id" | "created_at" | "updated_at">;

export type ProfileUpdate = {
  first_name?: string;
  last_name?: string;
  email?: string;
  birth_date?: string | null;
  locale?: Locale;
};

export type ReminderType =
  | "vaccination"
  | "deworming"
  | "ectoparasite"
  | "vet"
  | "food"
  | "grooming"
  | "medication"
  | "custom";

export type ReminderIntervalUnit = "minute" | "hour" | "day" | "month";
export type ReminderLeadUnit = "minute" | "hour" | "day";
export type ReminderStatus = "active" | "completed";

export type Reminder = {
  id: number;
  user_id: number;
  pet_id: number | null;
  all_pets: boolean;
  pet_name?: string;
  pet_names?: string[];
  type: ReminderType;
  title: string;
  notes: string;
  remind_at: string;
  remind_at_msk: string;
  once: boolean;
  interval_value: number | null;
  interval_unit: ReminderIntervalUnit | null;
  notify_before_value: number | null;
  notify_before_unit: ReminderLeadUnit | null;
  status: ReminderStatus;
  last_notified_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ReminderPayload = {
  pet_id?: number | null;
  all_pets: boolean;
  type: ReminderType;
  title: string;
  notes: string;
  remind_at?: string;
  date?: string;
  time?: string;
  once: boolean;
  interval_value: number | null;
  interval_unit: ReminderIntervalUnit | null;
  notify_before_value: number | null;
  notify_before_unit: ReminderLeadUnit | null;
};

export type ReminderSuggestion = {
  type: ReminderType;
  pet_id: number | null;
  pet_name?: string;
  title: string;
  source: string;
  source_date?: string;
};

export type ReminderNotificationStatus = "unread" | "read" | "all";

export type ReminderNotification = {
  id: number;
  reminder_id: number | null;
  kind: string;
  title: string;
  body: string;
  pet_id: number | null;
  all_pets: boolean;
  pet_name?: string;
  pet_names?: string[];
  fired_at: string;
  read_at: string | null;
  created_at: string;
};
