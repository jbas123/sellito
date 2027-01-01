// Texts about rewards that appear on the wallet card.
// Shared by Google Wallet, Apple Wallet and (later) the panel form.

// Max length of a reward name ("Medialuna gratis", "Corte gratis").
// The database enforces the same limit (programs_reward_name_length),
// and the settings form in the panel must use this constant as maxLength.
export const REWARD_NAME_MAX_LENGTH = 20;

// Max length of the birthday product. The database enforces the same
// limit (panel_set_birthday).
export const BIRTHDAY_NAME_MAX_LENGTH = 30;

type BirthdayGift = { birthday_reward_name: string | null; birthday_surprise: boolean };

// The birthday gift as the customer reads it, on the signup page and on
// the back of the card. Null = no gift: it isn't mentioned anywhere.
export function birthdayText(p: BirthdayGift): string | null {
  if (p.birthday_surprise) return "En tu cumple te llevás una sorpresa.";
  if (!p.birthday_reward_name) return null;
  // "Una medialuna" → "una medialuna", but "IPA de la casa" stays.
  const product = p.birthday_reward_name.replace(/^\p{Lu}(?!\p{Lu})/u, (c) => c.toLowerCase()).replace(/\.+$/, "");
  return `En tu cumple te regalamos: ${product}.`;
}

// "Te falta 1" / "Te faltan 2"
export function missingText(missing: number): string {
  return missing === 1 ? "Te falta 1" : `Te faltan ${missing}`;
}

type ProgramRewards = {
  stamps_required: number;
  reward_name: string;
  middle_reward_at: number | null;
  middle_reward_name: string | null;
};

// The "next reward" field on the card: the label is the reward name
// exactly as the shop wrote it, the value is how many stamps are missing.
export function nextRewardField(
  program: ProgramRewards,
  stamps: number,
  middleRedeemed: boolean,
): { label: string; value: string } {
  const middleAt = program.middle_reward_at;
  if (middleAt !== null && program.middle_reward_name && !middleRedeemed) {
    if (stamps < middleAt) {
      return { label: program.middle_reward_name, value: missingText(middleAt - stamps) };
    }
    return { label: program.middle_reward_name, value: "¡Ya podés canjear!" };
  }
  if (stamps < program.stamps_required) {
    return { label: program.reward_name, value: missingText(program.stamps_required - stamps) };
  }
  return { label: program.reward_name, value: "¡Ya podés canjear!" };
}
