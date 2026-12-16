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
  lines.push(``, `Track live / ലൈവ് ആയി സ്റ്റാറ്റസ് അറിയാം:`, trackingLink(job));
  if (shopPhone) lines.push(``, `📞 ${shopPhone}`);
  return lines.join('\n');
};

/** Opens WhatsApp (app on phone, WhatsApp Web / Desktop on computer) with the message ready to send. */
export const openWhatsApp = (phone: string, text: string) => {
  const url = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
};
