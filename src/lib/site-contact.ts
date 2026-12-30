// رقم يلا نخرج الرسمي — كل تواصل بخصوص الاشتراكات والإعلان بيتم عليه.
export const SITE_PHONE_DISPLAY = '01553500996';
export const SITE_PHONE_TEL = 'tel:01553500996';
export const SITE_WHATSAPP = (text?: string) =>
  `https://wa.me/201553500996${text ? `?text=${encodeURIComponent(text)}` : ''}`;
