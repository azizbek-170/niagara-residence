// Majmua haqidagi ochiq ma'lumotlar (manba: urbo.uz, 2026-yil dekabr holatiga).
// Telefon va ijtimoiy tarmoqlar tasdiqlanmagani uchun bo'sh qoldirilgan — sayt ularni
// ko'rsatmaydi. Qiymat qo'shilsa, sarlavha, footer va aloqa qismi o'zi to'ldiriladi.

export const SITE = {
  name: "Niagara Residence",
  phone: "",
  address:
    "Toshkent viloyati, Yuqori Chirchiq tumani, Yangibozor shaharchasi, Sohil bo‘yi ko‘chasi, 8-uy",
  hours: "Har kuni 09:00–19:00",
  mapEmbedUrl: "https://www.google.com/maps?q=41.311723,69.523449&hl=uz&z=16&output=embed",
  socials: [] as { label: string; url: string }[],
  // Bo'sh/bron/sotilgan holati. Savdo bo'limidan haqiqiy ro'yxat CRM'ga kiritilmaguncha
  // false: hozirgi holatlar o'ylab chiqarilgan, mehmonga ko'rsatilmaydi.
  showAvailability: false,
  // Narxlar endi haqiqiy reja narxlari, shuning uchun "namuna narx" yozuvi olib tashlandi.
  demoPrices: false,
  // Kadastr olinguncha 8 oygacha muddatli to'lov; boshlang'ich to'lov kelishuv bo'yicha,
  // ustama e'lon qilinmagan, shuning uchun 0.
  installment: { official: true, minDownPercent: 0, markupPercent: 0, months: [3, 6, 8] },
  // Masofalar manbada metrda berilgan; piyoda vaqt 5 km/soat tezlikda hisoblangan.
  nearby: [
    { uz: "Bolalar va o‘smirlar sport maktabi", ru: "Детско-юношеская спортшкола", minutes: 2 },
    { uz: "Xalq banki", ru: "Халк банки", minutes: 3 },
    { uz: "Tuman hokimligi", ru: "Хокимият района", minutes: 3 },
    { uz: "Yangibozor dehqon bozori", ru: "Дехканский рынок Янгибазар", minutes: 4 },
    { uz: "Abu Hanifa masjidi", ru: "Мечеть Абу Ханифа", minutes: 6 },
    { uz: "Musiqa maktabi", ru: "Музыкальная школа", minutes: 8 },
    { uz: "7-umumta’lim maktabi", ru: "Школа № 7", minutes: 9 },
    { uz: "Mustaqillik maydoni", ru: "Площадь Мустакиллик", minutes: 12 },
  ] as { uz: string; ru: string; minutes: number }[],
};

// Quruvchining loyiha renderlari (aparto.uz/en/new-buildings/niagara-residence-334 dan olingan).
// Saytni ommaga chiqarishdan oldin ulardan foydalanishga ruxsat kerak.
export const PHOTOS = {
  corner: "/niagara/burchak.webp",
  aerial: "/niagara/tepadan.webp",
  playground: "/niagara/maydoncha.webp",
  courtyardAerial: "/niagara/hovli-tepadan.webp",
  gazebos: "/niagara/shiyponlar.webp",
  facade: "/niagara/fasad.webp",
};
