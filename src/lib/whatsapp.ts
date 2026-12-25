import type { Job } from '../types';

const STATUS_TEXT: Record<string, { en: string; ml: string }> = {
  received: { en: 'Received at our service center', ml: 'സർവീസ് സെന്ററിൽ സ്വീകരിച്ചു' },
  diagnosing: { en: 'Being checked by our technician', ml: 'ടെക്നീഷ്യൻ പരിശോധിക്കുന്നു' },
  waiting_parts: { en: 'Waiting for spare parts', ml: 'സ്പെയർ പാർട്സിനായി കാത്തിരിക്കുന്നു' },
  in_repair: { en: 'Repair in progress', ml: 'റിപ്പയർ നടന്നുകൊണ്ടിരിക്കുന്നു' },
  testing: { en: 'Final testing', ml: 'അവസാന ടെസ്റ്റിംഗ്' },
  ready: { en: 'READY for pickup ✅', ml: 'കൊണ്ടുപോകാൻ റെഡി ✅' },
  delivered: { en: 'Delivered. Thank you!', ml: 'ഡെലിവർ ചെയ്തു. നന്ദി!' },
  cancelled: { en: 'Cancelled', ml: 'റദ്ദാക്കി' },
};

export const statusText = (status: string) => STATUS_TEXT[status] || { en: status.replace(/_/g, ' '), ml: status };

/** WhatsApp needs the country code. A 10-digit Indian number gets 91 in front. */
export const waNumber = (phone: string) => {
  let d = (phone || '').replace(/\D/g, '');
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d;
};

/** One-tap tracking link: opens the live status page directly for this customer. */
export const trackingLink = (job: Pick<Job, 'jobNumber' | 'customerPhone'>) => {
  const last4 = (job.customerPhone || '').replace(/\D/g, '').slice(-4);
  return `${window.location.origin}/track?job=${encodeURIComponent(job.jobNumber)}&p=${last4}`;
};

/** Link that opens the tracking page straight at the review box. */
export const reviewLink = (job: Pick<Job, 'jobNumber' | 'customerPhone'>) => `${trackingLink(job)}&review=1`;

export const buildReviewRequest = (job: Pick<Job, 'jobNumber' | 'customerPhone' | 'customerName' | 'deviceBrand' | 'deviceModel'>, shopName: string) =>
  [
    `Hello ${job.customerName} 👋`,
    `Thank you for choosing *${shopName}* for your ${job.deviceBrand} ${job.deviceModel}.`,
    ``,
    `How was our service? It takes 10 seconds ⭐⭐⭐⭐⭐`,
    `ഞങ്ങളുടെ സർവീസ് എങ്ങനെ ഉണ്ടായിരുന്നു? ഒന്ന് റേറ്റ് ചെയ്യാമോ? 🙏`,
    reviewLink(job),
  ].join('\n');

export const buildStatusMessage = (job: Job, shopName: string, shopPhone?: string) => {
  const s = statusText(job.status);
  const balance = Math.max(0, (job.estimatedCost || 0) - (job.advancePaid || 0));
  const lines = [
    `Hello ${job.customerName} 👋`,
    `*${shopName}* — Repair update`,
    ``,
    `📱 ${job.deviceBrand} ${job.deviceModel}`,
    `🧾 Job No: *${job.jobNumber}*`,
    `🔧 Status: *${s.en}*`,
    `      (${s.ml})`,
  ];
  if (balance > 0 && job.status !== 'delivered' && job.status !== 'cancelled') lines.push(`💰 Balance: ₹${balance}`);
  if (job.status === 'delivered' || job.status === 'ready') {
    lines.push(``, `⭐ Rate our service / ഞങ്ങളുടെ സർവീസ് റേറ്റ് ചെയ്യാം:`, reviewLink(job));
  } else {
    lines.push(``, `Track live / ലൈവ് ആയി സ്റ്റാറ്റസ് അറിയാം:`, trackingLink(job));
  }
  if (shopPhone) lines.push(``, `📞 ${shopPhone}`);
  return lines.join('\n');
};

export interface ShopDetails {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
}

/** Shop details for messages. The current branch's own phone and address win over the company's. */
export const shopDetails = (business: ShopDetails, branch?: Pick<ShopDetails, 'phone' | 'address'>): ShopDetails => ({
  name: business.name?.trim(),
  phone: (branch?.phone || business.phone)?.trim(),
  address: (branch?.address || business.address)?.trim(),
});

/** Ready-for-pickup message from the reception desk. Shop details that are not filled in are left out. */
export const buildPickupMessage = (job: Job, shop: ShopDetails, language: string) => {
  const total = job.finalCost || job.estimatedCost;
  const balance = Math.max(0, total - job.advancePaid);
  const parts = language === 'ml'
    ? [
        `പ്രിയ ${job.customerName}, ${shop.name ? `${shop.name}-ൽ` : 'ഞങ്ങളുടെ സർവീസ് സെന്ററിൽ'} നൽകിയ താങ്കളുടെ ${job.deviceBrand} ${job.deviceModel} (ജോബ് #${job.jobNumber}) റിപ്പയർ പൂർത്തിയായി റെഡിയായിരിക്കുന്നു.`,
        `ആകെ ബിൽ: ₹${total}, അടയ്ക്കാനുള്ള ബാലൻസ്: ₹${balance}.`,
        `ഇന്ന് വൈകിട്ട് 8 മണിക്ക് മുൻപായി കൗണ്ടറിൽ നിന്ന് കൈപ്പറ്റാവുന്നതാണ്.`,
        shop.address && `ലൊക്കേഷൻ: ${shop.address}.`,
        shop.phone && `ഫോൺ: ${shop.phone}.`,
      ]
    : [
        `Dear ${job.customerName}, your ${job.deviceBrand} ${job.deviceModel} (Job #${job.jobNumber}) repair is completed and tested${shop.name ? ` at ${shop.name}` : ''}.`,
        `Total: ₹${total}, Balance to Pay: ₹${balance}.`,
        `You can collect your device today between 9:30 AM - 8:00 PM.`,
        shop.address && `Location: ${shop.address}.`,
        shop.phone && `Call: ${shop.phone}.`,
      ];
  return parts.filter(Boolean).join(' ');
};

/** Message a customer sends to the shop from the repair tracker. */
export const buildStatusQuery = (jobNumber: string, shop: ShopDetails) =>
  `Hi${shop.name ? ` ${shop.name}` : ''}, checking status for Job ${jobNumber}`;

/** Reply to a customer who sent a repair inquiry from the diagnosis search. */
export const buildInquiryReply = (customerName: string | undefined, deviceModel: string | undefined, shop: ShopDetails) =>
  `Hi ${customerName || 'Customer'}, ${shop.name || 'we'} received your repair inquiry for ${deviceModel || 'your device'}. Our technician reviewed the Google diagnostic findings.`;

export const whatsAppUrl = (phone: string, text: string) =>
  `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;

/** Opens WhatsApp (app on phone, WhatsApp Web / Desktop on computer) with the message ready to send. */
export const openWhatsApp = (phone: string, text: string) => {
  window.open(whatsAppUrl(phone, text), '_blank');
};
