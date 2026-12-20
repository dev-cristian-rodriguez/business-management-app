/** A debt is overdue the day after its due date (date keys compare lexicographically). */
export const isOverdue = (dueDate: string | null | undefined, today: string) => !!dueDate && dueDate < today;

/** Digits of a phone in international form (10-digit Colombian mobiles get the 57 prefix). */
export function intlPhone(phone: string | null | undefined) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return digits.length === 10 ? `57${digits}` : digits;
}

/** wa.me link with a prefilled message (no phone → WhatsApp asks for the contact). */
export const whatsappHref = (phone: string | null | undefined, text: string) => `https://wa.me/${intlPhone(phone)}?text=${encodeURIComponent(text)}`;
