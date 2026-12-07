import type { PlanLimits } from "@dio-sys-be/db/schema";
import { FEATURE_KEYS, type FeatureKey, LIMIT_KEYS, type LimitKey } from "./features";

export const FEATURE_LABELS: Record<FeatureKey, { en: string; id: string }> = {
  qr_ordering: { en: "QR table ordering", id: "Pemesanan QR di meja" },
  kitchen_display: { en: "Kitchen display", id: "Layar dapur (Kitchen Display)" },
  split_bill: { en: "Split bill", id: "Split bill" },
  online_payment: { en: "Online payment", id: "Pembayaran online" },
  attendance: { en: "Staff attendance", id: "Absensi karyawan" },
  branches: { en: "Multiple branches", id: "Multi cabang" },
  customers: { en: "Customer records", id: "Data pelanggan" },
  feedback: { en: "Guest feedback", id: "Ulasan pelanggan" },
  inventory: { en: "Inventory", id: "Inventori" },
  menu_design: { en: "Guest menu design", id: "Desain menu tamu" },
};

export const LIMIT_LABELS: Record<LimitKey, string> = {
  maxBranches: "Cabang",
  maxUsers: "Pengguna",
  maxTables: "Meja per outlet",
  maxMenus: "Menu per outlet",
};

const KIND_LABEL = { new: "Pendaftaran baru", upgrade: "Upgrade paket", renewal: "Perpanjangan" };
const CYCLE_LABEL = { monthly: "Bulanan", yearly: "Tahunan" };

/** Escapes user-supplied text for HTML email bodies. */
export function esc(value: string | null | undefined) {
  return (value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function rupiah(amount: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(amount)}`;
}

type RequestEmailInput = {
  request: {
    kind: "new" | "upgrade" | "renewal";
    billingCycle: "monthly" | "yearly";
    contactName: string;
    contactEmail: string;
    contactPhone: string | null;
    message: string | null;
    createdAt: Date;
  };
  tenant: {
    name: string;
    slug: string;
    address: string | null;
    city: string | null;
    province: string | null;
    businessType: string | null;
  };
  plan: {
    name: string;
    priceMonthly: number;
    priceYearly: number;
    features: string[];
    limits: PlanLimits;
  };
  adminUrl: string;
  appUrl: string;
};

/** The plan details both emails share. */
function planSummary({ request, plan }: RequestEmailInput) {
  const price = request.billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly;
  const features = FEATURE_KEYS.filter((f) => plan.features.includes(f))
    .map((f) => `<li>${FEATURE_LABELS[f].id}</li>`)
    .join("");
  const limits = LIMIT_KEYS.map((k) => {
    const value = plan.limits[k];
    return `<li>${LIMIT_LABELS[k]}: ${value === null || value === undefined ? "Tanpa batas" : value}</li>`;
  }).join("");
  return `<table cellpadding="4" style="border-collapse:collapse">
<tr><td>Jenis</td><td><b>${KIND_LABEL[request.kind]}</b></td></tr>
<tr><td>Paket</td><td><b>${esc(plan.name)}</b></td></tr>
<tr><td>Periode tagihan</td><td>${CYCLE_LABEL[request.billingCycle]}</td></tr>
<tr><td>Harga</td><td><b>${rupiah(price)}</b> / ${request.billingCycle === "yearly" ? "tahun" : "bulan"}</td></tr>
</table>
<p><b>Fitur:</b></p><ul>${features || "<li>Fitur inti POS</li>"}</ul>
<p><b>Kuota:</b></p><ul>${limits}</ul>`;
}

export function requestEmails(input: RequestEmailInput) {
  const { request, tenant, plan } = input;
  const team = {
    subject: `[Langganan] ${KIND_LABEL[request.kind]}: ${tenant.name} — ${plan.name}`,
    html: `<h2>Permintaan langganan baru</h2>
${planSummary(input)}
<p><b>Bisnis:</b></p>
<table cellpadding="4" style="border-collapse:collapse">
<tr><td>Nama</td><td>${esc(tenant.name)} (${esc(tenant.slug)})</td></tr>
<tr><td>Jenis usaha</td><td>${esc(tenant.businessType)}</td></tr>
<tr><td>Alamat</td><td>${esc(tenant.address)}${tenant.city ? `, ${esc(tenant.city)}` : ""}${tenant.province ? `, ${esc(tenant.province)}` : ""}</td></tr>
</table>
<p><b>Kontak:</b></p>
<table cellpadding="4" style="border-collapse:collapse">
<tr><td>Nama</td><td>${esc(request.contactName)}</td></tr>
<tr><td>Email</td><td>${esc(request.contactEmail)}</td></tr>
<tr><td>Telepon</td><td>${esc(request.contactPhone) || "-"}</td></tr>
</table>
${request.message ? `<p><b>Pesan:</b><br/>${esc(request.message).replace(/\n/g, "<br/>")}</p>` : ""}
<p>Langkah berikutnya: hubungi klien, siapkan sub-domain, lalu kirim invoice resmi.</p>
<p><a href="${input.adminUrl}">Buka di panel admin</a></p>`,
  };
  const client = {
    subject: `Permintaan paket ${plan.name} Oryx POS diterima`,
    html: `<p>Halo ${esc(request.contactName)},</p>
<p>Terima kasih! Permintaan langganan untuk <b>${esc(tenant.name)}</b> sudah kami terima dengan rincian berikut:</p>
${planSummary(input)}
<p>Tim Oryx akan menghubungi Anda untuk konfirmasi, lalu mengirimkan invoice resmi.${
      request.kind === "new" ? " Sementara itu, Anda bisa mencoba semua fitur paket ini selama masa trial." : ""
    }</p>
<p><a href="${input.appUrl}">Lihat status langganan</a></p>
<p>Salam,<br/>Tim Oryx</p>`,
  };
  return { team, client };
}

export function invoiceSentEmail(input: {
  ownerName: string;
  tenantName: string;
  invoiceNumber: string;
  amount: number;
  appUrl: string;
}) {
  return {
    subject: `Invoice ${input.invoiceNumber} untuk ${input.tenantName}`,
    html: `<p>Halo ${esc(input.ownerName)},</p>
<p>Invoice resmi <b>${esc(input.invoiceNumber)}</b> sebesar <b>${rupiah(input.amount)}</b> untuk langganan Oryx POS <b>${esc(input.tenantName)}</b> sudah tersedia.</p>
<p><a href="${input.appUrl}">Lihat dan unduh invoice</a></p>
<p>Terima kasih,<br/>Tim Oryx</p>`,
  };
}
