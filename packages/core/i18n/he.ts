export const he = {
  common: {
    appName: "NAVIO",
    back: "חזרה",
    continue: "המשך",
    loading: "טוען...",
    error: "משהו השתבש. נסו שוב.",
  },
  // Android notification channel for messages the team sends from the admin panel.
  announcements: {
    channelName: "עדכונים מ-NAVIO",
  },
  appUpdate: {
    title: "יש גרסה חדשה של NAVIO",
    body: "הגרסה שמותקנת אצלכם כבר לא נתמכת. עדכנו את האפליקציה כדי להמשיך.",
    button: "לעדכון האפליקציה",
  },
  home: {
    heroSubtitle: "תכננו את מסלול הקנייה שלכם מראש, חסכו זמן והליכה מיותרת",
    tagline: "קונים חכם. הולכים פחות. קונים מה שתכננתם.",
    startShopping: "התחילו לקנות",
    createList: "צרו רשימה",
    register: "הרשמה",
    login: "התחברות לחשבון קיים",
    continueAsGuest: "המשך כאורח",
    loggedInAs(name: string): string {
      return `מחוברים כ${name}`;
    },
    myAccount: "החשבון שלי",
    greeting(name: string): string {
      return `שלום, ${name}`;
    },
    myLists: "הרשימות שלי",
    goShopping: "יוצאים לקנות",
    emptyTitle: "עוד אין לכם רשימת קניות",
    emptyBody: "רשמו מה צריך לקנות, ו־NAVIO יבנה לכם מסלול קצר בסניף.",
    emptyCta: "צרו רשימת קניות",
    guestSaveHint: "הירשמו כדי לשמור כמה רשימות ולגשת אליהן מכל מכשיר",
    guestLimits: {
      title: "שימו לב: כניסה כאורח",
      intro: "כאורחים לא תוכלו:",
      items: [
        "לשמור יותר מרשימת קניות אחת",
        "לגשת לרשימה מטלפון אחר - היא שמורה רק במכשיר הזה, ותאבד אם האפליקציה תימחק",
        "לשתף רשימה עם בני הבית ולערוך אותה יחד, כשהשינויים מתעדכנים אצל כולם",
        "לשמור היסטוריית קניות ולחזור על קנייה קודמת בלחיצה",
        "להעלות רשימת קניות מתמונה - כתב יד או צילום מסך",
      ],
      footer: "ההרשמה בחינם ולוקחת פחות מדקה.",
      register: "הרשמה בחינם",
      continueAnyway: "המשך כאורח בכל זאת",
    },
  },
  landing: {
    googlePlay: "הורדה מ־Google Play",
    googlePlaySoon: "בקרוב ב־Google Play",
    appStore: "הורדה מ־App Store",
    openInApp: "פתיחה באפליקציה",
    manualCode(code: string): string {
      return `כבר יש לכם את האפליקציה? אפשר להזין בה את הקוד ${code}`;
    },
    invite: {
      title: "הוזמנתם לרשימת קניות משותפת ב־NAVIO",
      body: "פתחו את הקישור באפליקציה, התחברו או הירשמו, וההצטרפות תמשיך אוטומטית.",
    },
    sharedList: {
      title: "שיתפו איתכם רשימת קניות ב־NAVIO",
      body: "פתחו את הרשימה באפליקציה כדי לצפות ולערוך אותה.",
    },
  },
  auth: {
    register: {
      title: "הרשמה ל־NAVIO",
      subtitle: "חשבון מאפשר לשמור רשימות, לגשת אליהן מכל מכשיר ולשתף עם בני הבית",
      nameLabel: "שם",
      namePlaceholder: "איך לקרוא לך?",
      emailLabel: "אימייל",
      passwordLabel: "סיסמה",
      passwordHint: "לפחות 8 תווים",
      submit: "יצירת חשבון",
      haveAccount: "כבר יש לכם חשבון?",
      goToLogin: "התחברו",
    },
    login: {
      title: "התחברות",
      subtitle: "התחברו כדי לגשת לרשימות ולהיסטוריית הקניות שלכם",
      emailLabel: "אימייל",
      passwordLabel: "סיסמה",
      submit: "התחברות",
      noAccount: "אין לכם חשבון עדיין?",
      goToRegister: "הרשמו",
      forgotPassword: "שכחתם סיסמה?",
      forgotPasswordHelp:
        "שחזור סיסמה עצמאי עדיין לא זמין בגרסת הפיילוט. אם נרשמתם עם Google, התחברו דרך Google. אחרת, פנו אלינו.",
    },
    google: {
      continueWith: "המשך עם Google",
      or: "או",
    },
    errors: {
      emailRequired: "יש להזין אימייל",
      emailInvalid: "כתובת אימייל לא תקינה",
      emailTaken: "כבר קיים חשבון עם האימייל הזה",
      nameRequired: "יש להזין שם",
      passwordRequired: "יש להזין סיסמה",
      passwordTooShort: "הסיסמה חייבת לכלול לפחות 8 תווים",
      invalidCredentials: "אימייל או סיסמה שגויים",
      googleFailed: "ההתחברות עם Google נכשלה. נסו שוב.",
      termsRequired: "כדי להירשם יש לאשר את תנאי השימוש ואת מדיניות הפרטיות",
    },
    terms: {
      // Sign-up checkbox: "{agreePrefix}{termsLink}{and}{privacyLink}"
      agreePrefix: "קראתי ואני מסכים/ה ל",
      termsLink: "תנאי השימוש",
      and: " ול",
      privacyLink: "מדיניות הפרטיות",
      // Under the Google button: "{googlePrefix}{termsLink}{and}{privacyLink}"
      googlePrefix: "המשך עם Google מהווה הסכמה ל",
      // Blocking prompt for signed-in users who haven't agreed to the current terms.
      prompt: {
        title: "תנאי השימוש ומדיניות הפרטיות",
        body: "כדי להמשיך להשתמש ב־NAVIO, נשמח שתעברו על תנאי השימוש ומדיניות הפרטיות ותאשרו אותם.",
        accept: "אישור והמשך",
        accepting: "שומר...",
        logout: "התנתקות",
        failed: "השמירה נכשלה. בדקו את החיבור ונסו שוב.",
      },
    },
  },
  account: {
    title: "החשבון שלי",
    emailLabel: "אימייל",
    nameLabel: "שם",
    logout: "התנתקות",
    loggingOut: "מתנתק...",
    legalHeading: "מידע משפטי",
    terms: "תנאי השימוש",
    privacy: "מדיניות הפרטיות",
    delete: {
      button: "מחיקת החשבון",
      deleting: "מוחק את החשבון...",
      confirmTitle: "למחוק את החשבון?",
      confirmBody:
        "החשבון יימחק לצמיתות, יחד עם הרשימות שלכם והיסטוריית הקניות.\n\nרשימות ששיתפתם יימחקו גם אצל מי ששיתפתם איתו, ומרשימות ששותפו איתכם תוסרו.\n\nאי אפשר לבטל את הפעולה.",
      confirm: "מחיקה לצמיתות",
      cancel: "ביטול",
      failed: "מחיקת החשבון נכשלה. נסו שוב.",
      doneTitle: "החשבון נמחק",
      doneBody: "החשבון וכל המידע שלו נמחקו.",
    },
  },
  household: {
    title: "הבית שלי",
    subtitle: "בית משותף מאפשר לכל בני הבית לערוך יחד רשימת קניות אחת",
    none: {
      title: "עדיין אין לך בית משותף",
      body: "צור בית והזמן אליו את בני המשפחה, או הצטרף לבית קיים דרך קישור הזמנה.",
      createLabel: "שם הבית",
      createPlaceholder: "לדוגמה: משפחת כהן",
      createButton: "יצירת בית",
    },
    pending: {
      title: "הבקשה שלך ממתינה לאישור",
      body(name: string): string {
        return `ביקשת להצטרף ל"${name}". חבר קיים בבית צריך לאשר את הבקשה.`;
      },
      cancel: "ביטול הבקשה",
    },
    members: {
      heading: "חברי הבית",
      you: "את/ה",
      owner: "מנהל/ת",
      pendingBadge: "ממתין לאישור",
      approve: "אישור",
      remove: "הסרה",
      removeConfirm: "להסיר את החבר מהבית? הגישה שלו לרשימה המשותפת תיפסק מיד.",
    },
    invite: {
      heading: "הזמנת בני בית",
      generate: "צור קישור הזמנה",
      linkLabel: "שלח את הקישור הזה למי שתרצה לצרף:",
      copy: "העתקת קישור",
      copied: "הועתק!",
      revoke: "ביטול קישור",
      expiresNote: "הקישור תקף ל־7 ימים. מי שנכנס דרכו ימתין לאישורך.",
    },
    leave: "יציאה מהבית",
    leaveConfirm: "לצאת מהבית המשותף?",
    ownerCantLeave: "בתור מנהל/ת, עליך להסיר תחילה את שאר החברים או להעביר ניהול.",
    // Invite links now join one shared list (the /household/join path is kept
    // so existing App Links and already-sent links keep working).
    join: {
      title: "הצטרפות לרשימה משותפת",
      prompt(name: string): string {
        return `הוזמנתם לרשימה "${name}". אחרי שמנהל/ת הרשימה יאשר/תאשר, היא תופיע במסך הבית שלכם.`;
      },
      confirm: "בקשו להצטרף",
      invalid: "קישור ההזמנה אינו תקין או שפג תוקפו.",
      alreadyMember: "הרשימה הזו כבר מופיעה אצלכם במסך הבית.",
      pending: "כבר ביקשתם להצטרף לרשימה הזו. היא תופיע במסך הבית אחרי האישור.",
      requested: "הבקשה נשלחה! הרשימה תופיע במסך הבית שלכם אחרי שמנהל/ת הרשימה יאשר/תאשר.",
      backHome: "חזרה למסך הבית",
    },
    sharedList: {
      badge: "רשימת הבית",
      heading: "רשימת הבית המשותפת",
      subtitle: "כל בני הבית עורכים את הרשימה הזו יחד. שינויים של אחרים מתעדכנים אוטומטית.",
      createButton: "צור רשימת בית משותפת",
      createHint: "בחר סניף לרשימה המשותפת של הבית",
      openButton: "פתח את רשימת הבית",
      addPlaceholder: "הוסיפו פריטים, אחד בכל שורה",
      addButton: "הוספה לרשימה",
      empty: "הרשימה ריקה. הוסיפו את הפריט הראשון.",
      remove: "הסרה",
      collected(n: number, total: number): string {
        return `${n} מתוך ${total} נאספו`;
      },
      collectedBy(name: string): string {
        return `נאסף ע"י ${name}`;
      },
      syncing: "מסתנכרן...",
      updatedByOthers: "הרשימה עודכנה",
    },
  },
  history: {
    title: "היסטוריית קניות",
    subtitle: "כל קנייה שסיימת נשמרת כאן, בדיוק כפי שהייתה",
    empty: "עדיין לא סיימת אף קנייה",
    open: "פרטי הקנייה",
    collectedCount(collected: number, total: number): string {
      return `${collected} מתוך ${total} נאספו`;
    },
    detailTitle: "פרטי הקנייה",
    dateLabel: "תאריך",
    storeLabel: "סניף",
    /** Stands in for the branch name on trips shopped as a plain list (no branch picked). */
    listModeTrip: "קנייה לפי רשימה",
    itemsHeading: "פריטים ברשימה",
    collected: "נאסף",
    notCollected: "לא נאסף",
    notFound: "לא נמצא בסניף",
    repeat: "רשימה חדשה מקנייה זו",
    repeatCreating: "יוצר רשימה...",
    notMine: "הקנייה הזו לא שייכת לחשבון שלך",
    loadFailed: "לא הצלחנו לטעון את היסטוריית הקניות. נסו שוב.",
    retry: "נסו שוב",
  },
  myList: {
    widgetTitle: "הרשימה שלי",
    openList: "פתחו את הרשימה",
    haveCode: "יש לכם קוד שיתוף?",
    defaultName(storeName?: string): string {
      return storeName ? `רשימה – ${storeName}` : "רשימת קניות";
    },
    untitled: "רשימה ללא שם",
    widget: {
      addProduct: "הוסף מוצר",
      micComingSoon: "בקרוב",
      micAccessibilityLabel: "הוספת מוצרים בדיבור (בקרוב)",
      cameraAccessibilityLabel: "הוספת מוצרים מתמונה של רשימה",
      showLess: "הצג פחות",
      addProductPlaceholder: "הוסיפו מוצר…",
      // Buttons under the field while typing ("קולה": בקבוק, פחית, שישייה). Optional.
      kindsHint: "איזה?",
      menuAccessibilityLabel: "אפשרויות הרשימה",
      emptyListHint: "הוסיפו מוצרים כדי לצאת לקנות",
      noActiveList: "אין רשימה פעילה",
      noActiveListHint: "הקישו כדי ליצור רשימת קניות חדשה",
      productCount(n: number): string {
        if (n === 1) return "מוצר אחד";
        if (n === 2) return "שני מוצרים";
        return `${n} מוצרים`;
      },
      moreCount(n: number): string {
        if (n === 1) return "עוד מוצר אחד";
        if (n === 2) return "עוד שני מוצרים";
        return `עוד ${n} מוצרים`;
      },
      // Live progress while someone shops a shared list (their ticks on the route / list screen).
      shoppingNow(names: string[]): string {
        if (names.length === 0) return "בקנייה עכשיו";
        const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} ו${names[names.length - 1]}`;
        return `${who} בקנייה עכשיו`;
      },
      takenProgress(taken: number, total: number): string {
        return `נלקחו ${taken} מתוך ${total}`;
      },
      notFoundCount(n: number): string {
        return n === 1 ? "מוצר אחד לא נמצא" : `${n} לא נמצאו`;
      },
      takenBy(name: string | undefined): string {
        return name ? `נלקח · ${name}` : "נלקח";
      },
      notFoundMark: "לא נמצא",
    },
    manage: {
      title: "הרשימות שלי",
      subtitle: "הרשימות שלכם נשמרות בחשבון וזמינות מכל מכשיר",
      empty: "עדיין אין לכם רשימות שמורות",
      active: "פעילה",
      makeActive: "הפוך לפעילה",
      rename: "שינוי שם",
      pin: "נעיצה במסך הבית",
      unpin: "ביטול נעיצה",
      pinShort: "נעיצה",
      pinned: "נעוצה",
      pinTitle: "רשימה נעוצה",
      pinExplain:
        "רשימה נעוצה נשארת במסך הבית גם אחרי שמסיימים לקנות, משותפת עם כל המשתתפים - בלי לשלוח קישור מחדש. בסיום קנייה יוסרו ממנה רק הפריטים שנקנו.",
      renamePrompt: "שם חדש לרשימה",
      save: "שמירה",
      cancel: "ביטול",
      delete: "מחיקה",
      deleteConfirm: "למחוק את הרשימה? אפשר יהיה לשחזר רק דרך פנייה אלינו.",
      newList: "רשימה חדשה",
      reorderHint: "לחיצה ארוכה וגרירה משנות את סדר הרשימות",
      open: "פתיחה",
      itemCount(n: number): string {
        if (n === 0) return "רשימה ריקה";
        if (n === 1) return "פריט אחד";
        if (n === 2) return "שני פריטים";
        return `${n} פריטים`;
      },
    },
    sharing: {
      title: "שיתוף הרשימה",
      subtitle(name: string): string {
        return `כל המשתתפים ב"${name}" יכולים להוסיף ולערוך מוצרים, והשינויים מתעדכנים אצל כולם.`;
      },
      buttonLabel: "משתתפים ושיתוף",
      inviteShort: "שתפו את הרשימה",
      manage: "ניהול",
      pendingShort(n: number): string {
        return n === 1 ? "בקשה ממתינה" : `${n} בקשות ממתינות`;
      },
      membersHeading: "משתתפים",
      you: "את/ה",
      owner: "מנהל/ת הרשימה",
      pendingBadge: "ממתין/ה לאישור",
      approve: "אישור",
      remove: "הסרה",
      decline: "דחייה",
      removeConfirm: "להסיר את המשתתף/ת? הגישה לרשימה תיפסק מיד.",
      invite: "הזמנת חברים לרשימה",
      inviteHint: "שלחו קישור למי שתרצו לצרף. הקישור תקף ל־7 ימים, ומי שנכנס דרכו ימתין לאישורכם.",
      inviteMessage(inviterName: string, listName: string, url: string): string {
        return `${inviterName} הזמין/ה אותך להצטרף לרשימת הקניות "${listName}" ב־NAVIO:\n${url}`;
      },
      leave: "עזיבת הרשימה",
      leaveConfirm: "לעזוב את הרשימה? היא תוסר ממסך הבית שלכם.",
      pendingCount(n: number): string {
        return n === 1 ? "בקשת הצטרפות אחת ממתינה" : `${n} בקשות הצטרפות ממתינות`;
      },
      memberCount(n: number): string {
        return n === 1 ? "רק אתם" : `${n} משתתפים`;
      },
      // Phone notification the list's owner gets when someone asks to join.
      joinRequestPush: {
        title: "בקשת הצטרפות לרשימה",
        body(requesterName: string, listName: string): string {
          return `${requesterName} רוצה להצטרף ל"${listName}". הקישו כדי לאשר.`;
        },
        channelName: "הצטרפות לרשימות",
      },
      // Phone notification the requester gets once the owner approves them.
      joinApprovedPush: {
        title: "הבקשה שלך אושרה",
        body(listName: string): string {
          return `הצטרפת לרשימה "${listName}". הקישו כדי לפתוח אותה.`;
        },
      },
    },
    claim: {
      claimedTitle: "הרשימה נשמרה לחשבון שלך",
      claimedBody: "הרשימה שיצרת כאורח מחוברת עכשיו לחשבון וזמינה מכל מכשיר.",
      conflictTitle: "כבר יש רשימה בחשבון שלך",
      conflictBody:
        "יצרת רשימה כאורח, ובחשבון שאליו התחברת כבר קיימת רשימה. מה לעשות?",
      keepExisting: "המשך עם הרשימה הקיימת",
      keepExistingHint: "רשימת האורח לא תיווסף לחשבון (עדיין אפשר לפתוח אותה עם קוד השיתוף).",
      newEmpty: "התחל רשימה חדשה וריקה",
      newEmptyHint: "הרשימה הקיימת נשמרת, ורשימת האורח לא תיווסף.",
      dismiss: "הבנתי",
    },
    codePlaceholder: "הקלידו קוד",
    openByCode: "פתחו",
    codeNotFound: "לא מצאנו רשימה עם הקוד הזה",
    itemCount(n: number): string {
      if (n === 0) return "אין פריטים ברשימה";
      if (n === 1) return "פריט אחד";
      if (n === 2) return "שני פריטים";
      return `${n} פריטים`;
    },
    share: {
      button: "שתפו עם בני הבית",
      copied: "הקישור הועתק!",
      codeLabel(code: string): string {
        return `קוד לשיתוף: ${code}`;
      },
    },
    editor: {
      title: "הרשימה שלי",
      subtitle: "אפשר לערוך את הרשימה בכל שלב, גם כמה ימים לפני שיוצאים לקניות",
      addItemsPlaceholder: "הוסיפו פריטים, אחד בכל שורה",
      addItems: "הוסיפו לרשימה",
      removeItem: "הסירו פריט",
      save: "שמרו שינויים",
      saved: "נשמר",
      staleTitle: "הרשימה עודכנה בינתיים על ידי מישהו אחר",
      loadLatest: "טענו את הגרסה העדכנית",
      saveAnyway: "שמרו בכל זאת",
    },
    notFound: {
      title: "קוד לא תקין",
      subtitle: "הקישור שגוי או שהרשימה כבר לא קיימת",
      backHome: "חזרה למסך הבית",
    },
  },
  branches: {
    title: "בחרו סניף",
    subtitle: "לאיזה סניף אתם הולכים היום?",
    selectBranch: "בחרו סניף זה",
    noBranches: "אין כרגע סניפים זמינים",
    loadFailed: "לא הצלחנו לטעון את הסניפים. בדקו את החיבור לאינטרנט ונסו שוב.",
    retry: "נסו שוב",
    useAsList: "השתמשו כרשימה",
  },
  /** Before routing at a mapped store that carries several products for one item. */
  placeChoice: {
    title(rawText: string): string {
      return `איזה ״${rawText}״ לקחת?`;
    },
    any: "לא משנה לי – מה שבדרך",
    anyForRest: "מה שבדרך לכל השאר",
  },
  cheapest: {
    entry: "הסל הזול ביותר",
    entrySubtitle: "השוו את מחיר הרשימה בסניפים בעיר שלכם",
    title: "הסל הזול ביותר",
    locating: "מאתרים את העיר שלכם…",
    preparing: "בודקים את הפריטים ברשימה…",
    comparing: "משווים מחירים בסניפים…",
    pickCityTitle: "באיזו עיר אתם קונים?",
    pickCityLocationOff: "בלי הרשאת מיקום — בחרו עיר מהרשימה.",
    cityNotCovered(city: string): string {
      return `השוואת מחירים עדיין לא זמינה ב${city}. אפשר לבחור עיר זמינה:`;
    },
    cityUnknown: "לא זיהינו את העיר שלכם. בחרו עיר מהרשימה:",
    resultsTitle(city: string): string {
      return `הסניפים הזולים ב${city}`;
    },
    comparedBranches(n: number): string {
      return `השוואה בין ${n} סניפים`;
    },
    changeCity: "החלפת עיר",
    estimated: "~ כולל מחיר משוער לפירות וירקות במשקל",
    pricesAt(date: string): string {
      return `מחירים מ־${date}`;
    },
    missingShort(n: number): string {
      return n === 1 ? "חסר פריט אחד" : `חסרים ${n} פריטים`;
    },
    missingEstimated: "הפריטים החסרים מחושבים לפי מחירם הטיפוסי בעיר",
    allItemsHere: "כל הפריטים",
    /** Items no branch could be priced for (no linked products): not "all items here". */
    unpricedShort(n: number): string {
      return n === 1 ? "פריט אחד בלי מחיר" : `${n} פריטים בלי מחיר`;
    },
    noPrice: "אין מחיר במאגר",
    nothingPriced: "לא מצאנו מחירים לאף פריט ברשימה, ולכן אין מה להשוות.",
    breakdown: "פירוט מחירים",
    hideBreakdown: "הסתרת הפירוט",
    buyHere: "קונים כאן",
    notSoldHere: "לא נמכר כאן",
    similar: "דומה",
    perUnit(packPrice: string): string {
      return `אריזה אחרת ב־${packPrice}, מחושב לפי יחידה`;
    },
    /** A chain promotion the line is priced with: "מבצע 2 ב־₪20.00" / "מבצע ₪11.90". */
    deal(minQty: number, price: string): string {
      return minQty > 1 ? `מבצע ${minQty} ב־${price}` : `מבצע ${price}`;
    },
    showMore(n: number): string {
      return n === 1 ? "הצגת סניף נוסף" : `הצגת עוד ${n} סניפים`;
    },
    showLess: "הצגת 3 הזולים בלבד",
    branchSummary(rank: number, chain: string, branch: string, price: string, missing: number): string {
      const missingText = missing === 0 ? "כל הפריטים נמכרים" : missing === 1 ? "חסר פריט אחד" : `חסרים ${missing} פריטים`;
      return `מקום ${rank}: ${chain} ${branch}, ${price}, ${missingText}`;
    },
    unpriced(items: string): string {
      return `לא הצלחנו לתמחר: ${items}`;
    },
    noBranches: "לא נמצאו סניפים עם מחירים עדכניים בעיר.",
    disclaimer: "מחירי מדף לפי פרסומי הרשתות (חוק שקיפות המחירים), לפני מבצעים. המחיר בקופה עשוי להשתנות.",
    loadFailed: "לא הצלחנו להשוות מחירים. בדקו את החיבור ונסו שוב.",
    retry: "נסו שוב",
    variant: {
      title(rawText: string): string {
        return `למה התכוונתם ב״${rawText}״?`;
      },
      progress(index: number, total: number): string {
        return `${index} מתוך ${total}`;
      },
      any: "לא משנה לי – הכי זול",
      anyForRest: "הכי זול לכל השאר",
      search: "חיפוש מוצר, למשל בריסטה",
      branchCount(n: number): string {
        return n === 1 ? "בסניף אחד" : `ב־${n} סניפים`;
      },
    },
  },
  listMode: {
    otherDepartment: "שונות",
    empty: "הרשימה ריקה",
    shoppingAt(branch: string): string {
      return `קונים ב${branch}`;
    },
  },
  list: {
    title: "רשימת קניות",
    subtitle: "הדביקו או הקלידו את רשימת הקניות שלכם, פריט בכל שורה",
    nameLabel: "שם הרשימה (לא חובה)",
    namePlaceholder: "לדוגמה: קניות שבועיות, ערב עם חברים",
    placeholder: "לדוגמה:\nחלב\nלחם\nעגבניות",
    continueToReview: "המשך לבדיקת הפריטים",
    nextLine: "סיום פריט, מעבר לשורה הבאה",
    itemCount(n: number): string {
      if (n === 0) return "אין פריטים ברשימה";
      if (n === 1) return "פריט אחד ברשימה";
      if (n === 2) return "שני פריטים ברשימה";
      return `${n} פריטים ברשימה`;
    },
    // A line that's already on the list is added only if the shopper insists (duplicate-line.ts).
    duplicate: {
      title: "שימו לב",
      // Split around the names, which are shown bold.
      body(names: string[]): { before: string; names: string; after: string } {
        return names.length === 1
          ? { before: "כבר יש לכם ", names: names[0], after: " ברשימה" }
          : { before: "כבר יש לכם ברשימה: ", names: names.join(", "), after: "" };
      },
      ok: "הבנתי",
      addAnyway: "הוסף בכל זאת",
    },
    chooseMethod: {
      title: "איך תעלו את רשימת הקניות?",
      subtitle: "בחרו את הדרך הנוחה לכם",
      manualTitle: "רשימה ידנית",
      manualDescription: "הקלידו או הדביקו את הרשימה",
      photoTitle: "צילום רשימה",
      photoDescription: "צלמו או העלו תמונה של הרשימה",
      photoComingSoonBadge: "בקרוב",
    },
    photo: {
      title: "צילום רשימת קניות",
      subtitle: "צלמו את הרשימה או העלו תמונה קיימת, ואנחנו ננסה לזהות את הפריטים",
      pickImage: "בחרו תמונה",
      retake: "בחרו תמונה אחרת",
      recognizeButton: "זהו טקסט מהתמונה",
      recognizing: "מזהים טקסט בתמונה...",
      recognizeError: "לא הצלחנו לזהות טקסט בתמונה. נסו תמונה ברורה יותר או עברו לרשימה ידנית.",
      reviewHint: "בדקו ותקנו את הפריטים שזיהינו לפני שממשיכים",
      loginRequired: "העלאת רשימה מתמונה זמינה למשתמשים רשומים. הירשמו בחינם או התחברו כדי להשתמש בה.",
      dailyLimit(limit: number): string {
        return `הגעתם למכסה של ${limit} תמונות ביממה. אפשר לנסות שוב מחר, או להקליד את הפריטים.`;
      },
      takePhoto: "צילום",
      fromGallery: "בחירה מהגלריה",
      addToList(n: number): string {
        if (n === 1) return "הוספת פריט אחד לרשימה";
        return `הוספת ${n} פריטים לרשימה`;
      },
    },
  },
  review: {
    title: "בדיקת הפריטים",
    subtitle: "בדקו שזיהינו נכון את הפריטים שלכם, ותקנו אם צריך",
    notFound: "לא נמצא",
    outOfStock: "לא במלאי בסניף זה",
    checkThis: "כדאי לבדוק",
    chooseProduct: "בחרו מוצר",
    suggestionsLabel: "האם התכוונתם ל...",
    showFullList: "בחירה מרשימה מלאה",
    noMatch: "— לא נבחר —",
    continueToRoute: "המשך למסלול הקנייה",
    missingEntranceOrCheckout:
      "לא ניתן לבנות מסלול: לסניף הזה חסרה נקודת כניסה ו/או קופה במפה. פנו למנהל הסניף להשלמת ההגדרה.",
    disconnectedGraph:
      "לא ניתן לבנות מסלול: חסרים קשרים (קשתות) במפת הסניף בין חלק מהנקודות. פנו למנהל הסניף להשלמת ההגדרה.",
    unresolvedWarning(n: number): string {
      return n === 1
        ? "פריט אחד לא זוהה ולא ייכלל במסלול"
        : `${n} פריטים לא זוהו ולא ייכללו במסלול`;
    },
  },
  route: {
    expandMap: "הגדלת המפה",
    shrinkMap: "הקטנת המפה",
    progress(checked: number, total: number): string {
      if (total === 0) return "אין פריטים למסלול הזה";
      return `${checked} מתוך ${total} פריטים נאספו`;
    },
    unresolvedNotice(n: number): string {
      // Covers two different reasons (not identified, or identified but out of stock at
      // this store) - kept generic since the count alone can't distinguish which applied.
      return n === 1
        ? "פריט אחד לא נכלל במסלול"
        : `${n} פריטים לא נכללו במסלול`;
    },
    // Under the route's checklist: the list items it couldn't place, by department.
    unresolvedTitle: "פריטים שלא נמצאו במפת הסניף",
    // On the map: another area that carries what the shopper is heading to.
    alsoHere: "גם כאן",
    // The same area, named by what sets it apart from the stop ("שישיות כאן").
    placeHere(label: string): string {
      return `${label} כאן`;
    },
    // Under the map, one thin line: "קולה גם ב:" and a button per place.
    otherPlacesLead(name: string): string {
      return `${name} גם ב:`;
    },
    otherPlaceButton(label: string | undefined, location: string): string {
      return label ? `${label} · ${location}` : location;
    },
    takeMeTo(place: string): string {
      return `קח אותי ל${place}`;
    },
    finishShopping: "סיימתי לקנות",
    // Mobile's finish alert. finishedSavedBody only when /api/trips actually
    // wrote a history entry (logged-in owner) - guests get the plain body.
    finishedTitle: "כל הכבוד!",
    finishedBody: "סיימתם את הקנייה.",
    finishedSavedBody: "סיימתם את הקנייה. היא נשמרה בהיסטוריית הקניות שלכם.",
    finishedOk: "חזרה למסך הבית",
    finishedViewHistory: "להיסטוריית הקניות",
    notFoundButton: "לא מצאתי",
    notFoundMarked: "דיווחתם שלא נמצא",
    // A shared-list participant added items while this shopper is mid-route.
    sharedUpdate: {
      title: "שימו לב",
      someone: "משתתף/ת ברשימה",
      body(name: string, count: number): string {
        return `${name} עדכן/ה את הרשימה והוסיף/ה ${count === 1 ? "פריט" : `${count} פריטים`}:`;
      },
      removedBody(name: string, count: number): string {
        return `${name} הסיר/ה מהרשימה ${count === 1 ? "פריט" : `${count} פריטים`}:`;
      },
      alreadyCollected: "כבר אספתם - אפשר להחזיר למדף",
      chooseHint: "בחרו איזה מוצר לקנות בסניף הזה",
      notCarried: "לא נמכר בסניף הזה",
      skip: "לא לקנות",
      confirm: "עדכון המסלול",
      later: "לא עכשיו",
      gotIt: "הבנתי",
    },
  },
  promotions: {
    sponsored: "ממומן",
    takeIt: "לקחתי",
    taken: "✓ נלקח",
  },
  summary: {
    title: "סיכום הקנייה",
    subtitle: "כל הכבוד! סיימתם לקנות",
    duration: "משך הקנייה",
    distance: "מרחק הליכה",
    backtracks: "חזרות אחורה במסלול",
    satisfactionQuestion: "איך הייתה חוויית הקנייה?",
    satisfactionThanks: "תודה על המשוב!",
    startNewRoute: "קנייה חדשה",
    minutesShort(n: number): string {
      return `${n} דק׳`;
    },
    secondsShort(n: number): string {
      return `${n} שנ׳`;
    },
  },
} as const;
