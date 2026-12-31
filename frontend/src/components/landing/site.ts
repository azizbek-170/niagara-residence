// Saytdagi aloqa ma’lumotlari va shartlar shu yerda o‘zgartiriladi.
// Bo‘sh qoldirilgan maydon saytda "kiritilmagan" deb ko‘rinadi.
export const SITE = {
  name: "Niagara Residence",
  phone: "", // masalan: "+998901234567"
  address: "",
  hours: "",
  mapEmbedUrl: "", // Google/Yandex xaritaning "embed" havolasi
  socials: [] as { label: string; url: string }[],
  // Narxlar hali namuna bo‘lsa true.
  demoPrices: true,
  // Bo‘lib to‘lash. official=false bo‘lsa sayt buni "taxminiy hisob" deb yozadi.
  installment: { official: false, minDownPercent: 0, markupPercent: 0, months: [6, 12, 24, 36] },
  // Yaqin atrofdagi joylar; ro‘yxat bo‘sh bo‘lsa "Atrofda" bo‘limi ko‘rinmaydi.
  // Masalan: { uz: "Maktab", ru: "Школа", minutes: 5 }
  nearby: [] as { uz: string; ru: string; minutes: number }[],
};

export const RENDER = "/image_61af8ec2.jpg";
