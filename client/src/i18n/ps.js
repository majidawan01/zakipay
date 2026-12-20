// Pashto UI text for the app shell and the pages (not the printed receipt, whose labels live in
// components/ReceiptSheet.jsx and must not change). Existing labels are kept word for word.
// Lines marked NEW were added with the redesign: please have a native speaker check them.

export const ps = {
  app: { name: 'ZakiPay' },

  nav: {
    newReceipt: 'نوی رسید',
    history: 'تاریخچه',
    users: 'کارونکي',
    receipt: 'رسید', // NEW
    menuOpen: 'مینو پرانیستل', // NEW (screen readers)
    menuClose: 'مینو بندول', // NEW (screen readers)
    mainNav: 'اصلي مینو', // NEW (screen readers)
  },

  theme: {
    dark: 'تیاره بڼه', // NEW (toggle label: dark look)
    light: 'روښانه بڼه', // NEW (toggle label: light look)
  },

  user: {
    logout: 'وتل',
    roles: { admin: 'اډمین', operator: 'آپریټر' },
  },

  pages: {
    newReceipt: { title: 'نوی رسید', description: 'د رسید معلومات ولیکئ، بیا یې وګورئ او خوندي یې کړئ.' }, // description NEW
    reissue: { title: 'بیا صادرول', description: 'د باطل شوي رسید پر ځای سم رسید جوړ کړئ.' }, // description NEW
    review: { title: 'بیاکتنه', description: 'مهرباني وکړئ معلومات وڅیړئ' },
    reviewParts: { preview: 'د رسید مخکتنه', summary: 'لنډیز' }, // NEW (receipt preview / summary headings)
    receipt: { title: 'رسید', description: 'رسید وګورئ، چاپ یې کړئ یا یې باطل او بیا صادر کړئ.' }, // NEW
    history: { title: 'تاریخچه', description: 'رسیدونه ولټوئ او د هرو اسعارو مجموعه وګورئ.' }, // description NEW
    users: { title: 'کارونکي', description: 'کارونکي جوړ کړئ، فعال یا غیر فعال یې کړئ او پټنوم یې بدل کړئ.' }, // description NEW
    login: { title: 'ننوتل', description: 'خپل د کارونکي نوم او پټنوم ولیکئ.' }, // description NEW
  },

  common: {
    loading: 'لوډ کیږي...',
    wait: 'صبر وکړئ...',
    save: 'خوندي کړئ',
    cancel: 'لغوه',
    close: 'بندول', // NEW
    error: 'تېروتنه وشوه',
    networkError: 'د شبکې تېروتنه، بیا هڅه وکړئ',
    all: 'ټول',
  },

  status: { issued: 'صادر', voided: 'باطل' },

  date: {
    format: 'YYYY-MM-DD',
    invalid: 'نېټه باید په YYYY-MM-DD بڼه وي', // NEW
    openCalendar: 'کلیز پرانیستل', // NEW (screen readers)
  },

  login: {
    username: 'د کارونکي نوم',
    password: 'پټنوم',
    submit: 'ننوتل',
    showPassword: 'پټنوم ښکاره کړئ', // NEW (button label)
    hidePassword: 'پټنوم پټ کړئ', // NEW (button label)
    capsLock: 'Caps Lock روښانه دی: پټنوم کېدای شي په لویو تورو ولیکل شي.', // NEW
    signedIn: 'ننوتلئ', // NEW (shown for a moment after a successful login)
    tagline: 'د حوالو رسیدونه، روښانه او منظم', // NEW (brand panel)
    taglineEn: 'Hawala receipts, clear and organised.', // English line under the tagline
  },

  history: {
    filters: 'فلټرونه', // NEW
    search: 'لټون',
    searchPlaceholder: 'نوم، تلیفون، د رسید شمېره...',
    from: 'له نېټې',
    to: 'تر نېټې',
    currency: 'اسعار',
    status: 'حالت',
    user: 'کارونکی',
    currencies: { AFN: 'افغانی', USD: 'ډالر', PKR: 'روپۍ' },
    statuses: { issued: 'صادر شوی', voided: 'باطل شوی' },
    count: 'تعداد:',
    totalAmount: 'مجموعه مقدار:',
    totalCommission: 'مجموعه کمیشن:',
    validTotal: 'د سمو (نه باطل شویو) رسیدونو مجموعه', // NEW: card caption "total of valid (not voided) receipts"
    voidedExcluded: 'باطل شوي رسیدونه په دې مجموعو کې نه شمېرل کیږي.', // NEW: "voided receipts are not counted in these totals"
    onlyVoidedShown: 'اوس یوازې باطل شوي رسیدونه ښودل کیږي، نو د سمو رسیدونو مجموعه صفر ده.', // NEW: when the status filter is "voided"
    totalsLabel: 'د هرو اسعارو مجموعه', // NEW (screen readers): "totals per currency"
    colNo: 'شمېره',
    colDate: 'نېټه',
    colSender: 'لیږونکی',
    colReceiver: 'اخیستونکی',
    colAmount: 'مقدار',
    colStatus: 'حالت',
    colActions: 'عملیات',
    view: 'کتل', // NEW: row action "view" (opens the receipt)
    empty: 'هیڅ رسید ونه موندل شو',
    networkError: 'د شبکې تېروتنه',
    prev: 'مخکینی',
    next: 'راتلونکی',
  },

  users: {
    addTitle: 'نوی کارونکی', // from "+ نوی کارونکی"
    add: '+ نوی کارونکی',
    name: 'نوم',
    username: 'د کارونکي نوم',
    password: 'پټنوم',
    code: 'کوډ',
    role: 'رول',
    status: 'حالت',
    actions: 'عملیات',
    active: 'فعال',
    inactive: 'غیر فعال',
    resetPassword: 'پټنوم بدلول',
    newPassword: 'نوی پټنوم',
    cannotDisableSelf: 'تاسو نشئ کولی خپل حساب غیر فعال کړئ',
    you: 'تاسو', // NEW
  },

  receipt: {
    print: 'چاپ',
    newReceipt: 'نوی رسید',
    void: 'باطلول',
    reissue: 'بیا صادرول',
    review: 'بیاکتنه',
    backToEdit: 'بېرته سمون ته',
    saveReceipt: 'خوندي کول',
    saving: 'خوندي کیږي...',
    numberPending: 'د خوندي کولو وروسته ورکول کیږي',
  },

  toast: {
    receiptSaved: 'رسید خوندي شو', // NEW
    receiptReissued: 'نوی رسید د باطل شوي رسید پر ځای خوندي شو', // NEW
    receiptVoided: 'رسید باطل شو', // NEW
    userCreated: 'کارونکی جوړ شو', // NEW
    userEnabled: 'کارونکی فعال شو', // NEW
    userDisabled: 'کارونکی غیر فعال شو', // NEW
    passwordReset: 'پټنوم بدل شو', // NEW
  },
};

export default ps;
