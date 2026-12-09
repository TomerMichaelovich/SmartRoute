import type { UserLifecycleStatus } from "@smartroute/core/application/analytics/user-insights";

/**
 * The ready-made title and body the admin notification form starts with for
 * each segment - the admin can send them as-is or edit them first. Keep within
 * NOTIFICATION_TITLE_MAX / NOTIFICATION_BODY_MAX (admin-notification-limits.ts).
 */
export const NOTIFICATION_PRESETS: Record<UserLifecycleStatus, { title: string; body: string }> = {
  new: {
    title: "מוכנים לקנייה הראשונה? 🛒",
    body: "הכינו רשימה ב-NAVIO, בחרו סניף, והאפליקציה תוביל אתכם בין המדפים לפי הסדר. נסו כבר בקנייה הבאה!",
  },
  not_activated: {
    title: "הרשימה שלכם מחכה לכם",
    body: "עוד לא יצאתם לקנייה עם NAVIO? בפעם הבאה בסופר פתחו את הרשימה, ותנו לאפליקציה להוביל אתכם מדף למדף.",
  },
  active: {
    title: "קונים ביחד? שתפו את הרשימה 💙",
    body: "אפשר לשתף את הרשימה עם בני הבית: כולם מוסיפים פריטים לאותה רשימה, והיא מתעדכנת אצל כולם מיד.",
  },
  at_risk: {
    title: "מתגעגעים אליכם 🛒",
    body: "הקנייה הבאה מתקרבת? פתחו את NAVIO, עדכנו את הרשימה, והאפליקציה תוביל אתכם בסניף במסלול מסודר.",
  },
  dormant: {
    title: "הרבה זמן לא התראינו",
    body: "NAVIO השתפרה מאז הביקור האחרון שלכם. פתחו את האפליקציה לפני הקנייה הבאה ונסו אותה שוב.",
  },
};
