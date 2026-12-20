import { AbandonedCartItemSnapshot, Order, OrderStatus } from "@/types";
import { formatCOP } from "@/lib/utils";
import { getPublicSiteUrl } from "@/lib/site-url";

interface EmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}

const DEFAULT_ADMIN_EMAIL = "admin@alyshopoficial.com";
const DEFAULT_FROM_EMAIL = "alyshop Colombia <notificaciones@alyshopoficial.com>";

export function getAdminNotificationEmail(): string {
  return process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: "Pendiente",
  confirmado: "Confirmado",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
  ajuste_anterior: "Ajuste de pedido anterior",
};

export function getOrderStatusLabel(status: OrderStatus): string {
  return STATUS_LABELS[status] || status;
}

/**
 * Envía un correo mediante la API de Resend sin lanzar excepciones que bloqueen la tienda.
 */
export async function sendEmailSafe(payload: EmailPayload): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY no configurada; correo omitido:", payload.subject);
    return false;
  }

  const from = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
  const recipients = (Array.isArray(payload.to) ? payload.to : [payload.to])
    .map((e) => e.trim())
    .filter((e) => e.includes("@"));

  if (recipients.length === 0) return false;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: payload.subject,
        html: payload.html,
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(`[email] Error Resend (${res.status}):`, errText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] Error de red enviando correo:", err);
    return false;
  }
}

function renderEmailShell({
  badge,
  title,
  intro,
  bodyHtml,
  ctaLabel,
  ctaUrl,
}: {
  badge: string;
  title: string;
  intro: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#FAF5FB;font-family:'Segoe UI',Arial,sans-serif;color:#2E2A3B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;background-color:#FAF5FB;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #EFE4F4;box-shadow:0 6px 24px rgba(49,16,76,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#3F135E 0%,#260B3E 100%);padding:26px 28px;text-align:center;">
              <div style="font-size:26px;font-weight:800;letter-spacing:0.5px;color:#FFFFFF;">Alyshop</div>
              <div style="font-size:12px;color:#E6C068;margin-top:4px;font-weight:600;">Tu tienda favorita en Colombia</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#FCE4EF;color:#6D4BB8;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;">
                ${escapeHtml(badge)}
              </span>
              <h1 style="margin:14px 0 8px 0;font-size:20px;line-height:1.3;color:#2E2A3B;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.55;color:#5D5770;">
                ${escapeHtml(intro)}
              </p>

              ${bodyHtml}

              ${
                ctaLabel && ctaUrl
                  ? `<div style="margin-top:24px;text-align:center;">
                      <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background-color:#31104C;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
                        ${escapeHtml(ctaLabel)}
                      </a>
                    </div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF5FB;padding:18px 28px;border-top:1px solid #EFE4F4;text-align:center;font-size:12px;color:#7A7590;">
              <div><strong style="color:#31104C;">alyshop Colombia</strong> · <a href="${escapeHtml(siteUrl)}" style="color:#6D4BB8;text-decoration:none;">www.alyshopoficial.com</a></div>
              <div style="margin-top:4px;">Soporte: <a href="mailto:${escapeHtml(adminEmail)}" style="color:#6D4BB8;text-decoration:none;">${escapeHtml(adminEmail)}</a> · WhatsApp +57 321 305 2913</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderOrderItemsTable(order: Order): string {
  const rows = (order.order_items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;color:#2E2A3B;">
          ${escapeHtml(item.product_name)}
        </td>
        <td align="center" style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;color:#5D5770;">
          x${item.quantity}
        </td>
        <td align="right" style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;font-weight:700;color:#2E2A3B;">
          ${escapeHtml(formatCOP(item.subtotal))}
        </td>
      </tr>`
    )
    .join("");

  return `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #F0E8F2;border-radius:12px;overflow:hidden;margin-top:14px;">
    <thead>
      <tr style="background-color:#FAF5FB;">
        <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Producto</th>
        <th align="center" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Cant.</th>
        <th align="right" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="2" align="right" style="padding:8px 10px;font-size:12px;color:#7A7590;">Envío</td>
        <td align="right" style="padding:8px 10px;font-size:12px;color:#2E2A3B;">${
          order.delivery_method === "recoger"
            ? "Gratis (Recoger)"
            : order.total >= 90000 && order.shipping_cost === 0
            ? "GRATIS (≥ $90.000)"
            : order.shipping_cost > 0
            ? escapeHtml(formatCOP(order.shipping_cost))
            : "Por confirmar"
        }</td>
      </tr>
      ${
        order.discount_amount && order.discount_amount > 0
          ? `<tr>
              <td colspan="2" align="right" style="padding:8px 10px;font-size:12px;color:#059669;font-weight:700;">Cupón ${escapeHtml(
                order.coupon_code || ""
              )}</td>
              <td align="right" style="padding:8px 10px;font-size:12px;color:#059669;font-weight:700;">-${escapeHtml(
                formatCOP(order.discount_amount)
              )}</td>
            </tr>`
          : ""
      }
      <tr style="background-color:#FFF5F9;">
        <td colspan="2" align="right" style="padding:10px;font-size:14px;font-weight:800;color:#31104C;">TOTAL</td>
        <td align="right" style="padding:10px;font-size:15px;font-weight:800;color:#31104C;">${escapeHtml(formatCOP(order.total))}</td>
      </tr>
    </tfoot>
  </table>`;
}

function renderCustomerBox(order: Order): string {
  const deliveryLabel =
    order.delivery_method === "recoger"
      ? "Recoger en punto / Acordado"
      : "Envío a domicilio";

  return `
  <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
    <div><strong>Cliente:</strong> ${escapeHtml(order.customer_name)}</div>
    <div><strong>Celular:</strong> ${escapeHtml(order.customer_phone)}</div>
    ${order.customer_id_number ? `<div><strong>Cédula / Doc:</strong> ${escapeHtml(order.customer_id_number)}</div>` : ""}
    ${order.customer_email ? `<div><strong>Correo:</strong> ${escapeHtml(order.customer_email)}</div>` : ""}
    <div><strong>Entrega:</strong> ${escapeHtml(deliveryLabel)}</div>
    <div><strong>Dirección:</strong> ${escapeHtml(order.address)}${order.neighborhood ? `, Barrio ${escapeHtml(order.neighborhood)}` : ""} — ${escapeHtml(order.city)}</div>
    ${order.notes ? `<div><strong>Notas:</strong> ${escapeHtml(order.notes)}</div>` : ""}
  </div>`;
}

export async function sendNewOrderEmails(order: Order): Promise<void> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();
  const invoiceUrl = `${siteUrl}/pedido/${order.code}?token=${order.public_token}`;
  const adminOrdersUrl = `${siteUrl}/admin/pedidos`;

  const bodyHtml = `${renderCustomerBox(order)}${renderOrderItemsTable(order)}`;

  const tasks: Promise<boolean>[] = [
    sendEmailSafe({
      to: adminEmail,
      subject: `[PEDIDO NUEVO] ${order.code} — ${order.customer_name} (${formatCOP(order.total)})`,
      replyTo: order.customer_email || undefined,
      html: renderEmailShell({
        badge: "Nuevo Pedido",
        title: `Pedido ${order.code} registrado`,
        intro: `Recibiste un nuevo pedido por ${formatCOP(order.total)} a nombre de ${order.customer_name}.`,
        bodyHtml,
        ctaLabel: "Gestionar pedidos en Admin",
        ctaUrl: adminOrdersUrl,
      }),
    }),
  ];

  if (order.customer_email && order.customer_email.includes("@")) {
    tasks.push(
      sendEmailSafe({
        to: order.customer_email,
        subject: `¡Recibimos tu pedido ${order.code} en Alyshop!`,
        replyTo: adminEmail,
        html: renderEmailShell({
          badge: "Confirmación de recibo",
          title: `¡Gracias por tu pedido, ${order.customer_name}!`,
          intro: `Registramos tu pedido ${order.code}. Puedes consultar tu recibo y el seguimiento de estado en cualquier momento desde el enlace de abajo.`,
          bodyHtml,
          ctaLabel: "Ver estado de mi pedido",
          ctaUrl: invoiceUrl,
        }),
      })
    );
  }

  await Promise.allSettled(tasks);
}

export async function sendOrderStatusChangedEmails(
  order: Order,
  oldStatus: OrderStatus,
  newStatus: OrderStatus
): Promise<void> {
  if (oldStatus === newStatus) return;

  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();
  const oldLabel = getOrderStatusLabel(oldStatus);
  const newLabel = getOrderStatusLabel(newStatus);
  const invoiceUrl = `${siteUrl}/pedido/${order.code}?token=${order.public_token}`;

  const statusBox = `
  <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
    <div><strong>Pedido:</strong> ${escapeHtml(order.code)}</div>
    <div><strong>Cliente:</strong> ${escapeHtml(order.customer_name)} (${escapeHtml(order.customer_phone)})</div>
    <div><strong>Estado anterior:</strong> ${escapeHtml(oldLabel)}</div>
    <div><strong>Nuevo estado:</strong> <strong style="color:#6D4BB8;">${escapeHtml(newLabel)}</strong></div>
    <div><strong>Total:</strong> ${escapeHtml(formatCOP(order.total))}</div>
  </div>`;

  const tasks: Promise<boolean>[] = [
    sendEmailSafe({
      to: adminEmail,
      subject: `[ESTADO: ${newLabel.toUpperCase()}] Pedido ${order.code} — ${order.customer_name}`,
      replyTo: order.customer_email || undefined,
      html: renderEmailShell({
        badge: "Cambio de Estado",
        title: `Pedido ${order.code}: ${oldLabel} → ${newLabel}`,
        intro: "Se actualizó el estado de este pedido en el panel administrativo de alyshop.",
        bodyHtml: statusBox,
        ctaLabel: "Abrir panel de pedidos",
        ctaUrl: `${siteUrl}/admin/pedidos`,
      }),
    }),
  ];

  const customerNotifyStatuses: OrderStatus[] = [
    "confirmado",
    "enviado",
    "entregado",
    "cancelado",
  ];
  if (
    customerNotifyStatuses.includes(newStatus) &&
    order.customer_email &&
    order.customer_email.includes("@")
  ) {
    tasks.push(
      sendEmailSafe({
        to: order.customer_email,
        subject: `Actualización de tu pedido ${order.code}: ${newLabel}`,
        replyTo: adminEmail,
        html: renderEmailShell({
          badge: `Pedido ${newLabel}`,
          title: `Tu pedido ${order.code} ahora está: ${newLabel}`,
          intro: `Hola ${order.customer_name}, te informamos que el estado de tu compra en alyshop cambió a ${newLabel}.`,
          bodyHtml: statusBox,
          ctaLabel: "Ver detalle de mi pedido",
          ctaUrl: invoiceUrl,
        }),
      })
    );
  }

  await Promise.allSettled(tasks);
}

export async function sendOrderUpdatedAdminEmail(
  order: Order,
  reasonSummary: string
): Promise<void> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();

  await sendEmailSafe({
    to: adminEmail,
    subject: `[PEDIDO EDITADO] ${order.code} — ${order.customer_name}`,
    html: renderEmailShell({
      badge: "Auditoría de Pedido",
      title: `Se modificó el pedido ${order.code}`,
      intro: reasonSummary,
      bodyHtml: `${renderCustomerBox(order)}${renderOrderItemsTable(order)}`,
      ctaLabel: "Revisar pedido en Admin",
      ctaUrl: `${siteUrl}/admin/pedidos`,
    }),
  });
}

export async function sendOrderDeletedAdminEmail(orderInfo: {
  code: string;
  customer_name?: string;
  customer_phone?: string;
  total?: number;
  status?: OrderStatus;
}): Promise<void> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();

  await sendEmailSafe({
    to: adminEmail,
    subject: `[PEDIDO ELIMINADO] ${orderInfo.code}${
      orderInfo.customer_name ? ` — ${orderInfo.customer_name}` : ""
    }`,
    html: renderEmailShell({
      badge: "Alerta de Eliminación",
      title: `Pedido eliminado: ${orderInfo.code}`,
      intro:
        "Se eliminó un pedido desde el panel administrativo. Te enviamos este correo como respaldo de auditoría.",
      bodyHtml: `
      <div style="background-color:#FEF2F2;border:1px solid #FECACA;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;color:#7F1D1D;">
        <div><strong>Código eliminado:</strong> ${escapeHtml(orderInfo.code)}</div>
        ${orderInfo.customer_name ? `<div><strong>Cliente:</strong> ${escapeHtml(orderInfo.customer_name)}</div>` : ""}
        ${orderInfo.customer_phone ? `<div><strong>Celular:</strong> ${escapeHtml(orderInfo.customer_phone)}</div>` : ""}
        ${orderInfo.status ? `<div><strong>Último estado:</strong> ${escapeHtml(getOrderStatusLabel(orderInfo.status))}</div>` : ""}
        ${orderInfo.total !== undefined ? `<div><strong>Valor total:</strong> ${escapeHtml(formatCOP(orderInfo.total))}</div>` : ""}
      </div>`,
      ctaLabel: "Ir al panel de pedidos",
      ctaUrl: `${siteUrl}/admin/pedidos`,
    }),
  });
}

export async function sendLowStockAlertEmail({
  productName,
  previousStock,
  newStock,
  reason,
}: {
  productName: string;
  previousStock: number;
  newStock: number;
  reason: string;
}): Promise<void> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();
  const isOut = newStock <= 0;

  await sendEmailSafe({
    to: adminEmail,
    subject: isOut
      ? `[STOCK AGOTADO] ${productName}`
      : `[STOCK BAJO: ${newStock} uds] ${productName}`,
    html: renderEmailShell({
      badge: isOut ? "Producto Agotado" : "Stock Bajo",
      title: isOut
        ? `Se agotó "${productName}"`
        : `Quedan pocas unidades de "${productName}"`,
      intro: "Te avisamos para que puedas reponer inventario a tiempo y no perder ventas.",
      bodyHtml: `
      <div style="background-color:${isOut ? "#FEF2F2" : "#FFFBEB"};border:1px solid ${
        isOut ? "#FECACA" : "#FDE68A"
      };border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
        <div><strong>Producto:</strong> ${escapeHtml(productName)}</div>
        <div><strong>Stock anterior:</strong> ${previousStock}</div>
        <div><strong>Stock actual:</strong> <strong>${newStock}</strong></div>
        <div><strong>Motivo del movimiento:</strong> ${escapeHtml(reason)}</div>
      </div>`,
      ctaLabel: "Gestionar inventario",
      ctaUrl: `${siteUrl}/admin/inventario`,
    }),
  });
}

export async function sendAccountDeletedAdminEmail({
  email,
  userId,
}: {
  email?: string | null;
  userId: string;
}): Promise<void> {
  const adminEmail = getAdminNotificationEmail();

  await sendEmailSafe({
    to: adminEmail,
    subject: `[CUENTA ELIMINADA] ${email || userId}`,
    html: renderEmailShell({
      badge: "Privacidad / Cuenta",
      title: "Un usuario eliminó su cuenta de alyshop",
      intro:
        "El usuario ejecutó la eliminación definitiva de su cuenta desde Mi Cuenta.",
      bodyHtml: `
      <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
        <div><strong>Correo:</strong> ${escapeHtml(email || "Sin correo")}</div>
        <div><strong>ID Usuario:</strong> ${escapeHtml(userId)}</div>
        <div><strong>Fecha:</strong> ${escapeHtml(new Date().toLocaleString("es-CO", { timeZone: "America/Bogota" }))}</div>
      </div>`,
    }),
  });
}

export interface SupportTicketEmailData {
  ticketId: string;
  typeLabel: string;
  name: string;
  email: string;
  phone: string;
  orderCode?: string;
  subject: string;
  message: string;
}

export async function sendSupportTicketEmails(
  ticket: SupportTicketEmailData
): Promise<boolean> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();

  const detailBox = `
  <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
    <div><strong>Ticket:</strong> ${escapeHtml(ticket.ticketId)}</div>
    <div><strong>Tipo:</strong> ${escapeHtml(ticket.typeLabel)}</div>
    <div><strong>Nombre:</strong> ${escapeHtml(ticket.name)}</div>
    <div><strong>Correo:</strong> ${escapeHtml(ticket.email)}</div>
    <div><strong>Celular:</strong> ${escapeHtml(ticket.phone)}</div>
    ${ticket.orderCode ? `<div><strong>Pedido relacionado:</strong> ${escapeHtml(ticket.orderCode)}</div>` : ""}
    <div><strong>Asunto:</strong> ${escapeHtml(ticket.subject)}</div>
  </div>
  <div style="margin-top:14px;background-color:#FFFFFF;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;white-space:pre-line;">
    ${escapeHtml(ticket.message)}
  </div>`;

  const adminSent = await sendEmailSafe({
    to: adminEmail,
    subject: `[${ticket.typeLabel.toUpperCase()}] ${ticket.ticketId} — ${ticket.subject}`,
    replyTo: ticket.email,
    html: renderEmailShell({
      badge: ticket.typeLabel,
      title: `Nueva solicitud de ${ticket.name}`,
      intro:
        "Puedes responder este mismo correo desde Zoho Mail y tu respuesta llegará directo al cliente.",
      bodyHtml: detailBox,
      ctaLabel: "Ir a la tienda",
      ctaUrl: siteUrl,
    }),
  });

  if (ticket.email.includes("@")) {
    await sendEmailSafe({
      to: ticket.email,
      subject: `Recibimos tu ${ticket.typeLabel.toLowerCase()} (${ticket.ticketId}) — alyshop`,
      replyTo: adminEmail,
      html: renderEmailShell({
        badge: "Soporte alyshop",
        title: `¡Hola ${ticket.name}, recibimos tu mensaje!`,
        intro: `Registramos tu solicitud con el número ${ticket.ticketId}. Nuestro equipo la revisará y te responderá pronto a este correo o por WhatsApp.`,
        bodyHtml: detailBox,
        ctaLabel: "Volver a alyshop",
        ctaUrl: siteUrl,
      }),
    });
  }

  return adminSent;
}

export async function sendNewReviewAdminEmail({
  productName,
  productSlug,
  customerName,
  rating,
  comment,
  orderCode,
  photosCount,
}: {
  productName: string;
  productSlug?: string;
  customerName: string;
  rating: number;
  comment: string;
  orderCode?: string;
  photosCount: number;
}): Promise<void> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();
  const stars = "★".repeat(rating) + "☆".repeat(Math.max(0, 5 - rating));

  await sendEmailSafe({
    to: adminEmail,
    subject: `[NUEVA RESEÑA ${rating}★] ${productName} — ${customerName}`,
    html: renderEmailShell({
      badge: "Reseña Verificada",
      title: `${customerName} calificó "${productName}" con ${rating}/5`,
      intro: "Un comprador verificado dejó una nueva opinión en tu tienda.",
      bodyHtml: `
      <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;">
        <div><strong>Calificación:</strong> <span style="color:#EAB308;font-size:15px;">${stars}</span> (${rating}/5)</div>
        ${orderCode ? `<div><strong>Pedido verificado:</strong> ${escapeHtml(orderCode)}</div>` : ""}
        <div><strong>Fotos adjuntas:</strong> ${photosCount}</div>
        <div style="margin-top:8px;"><strong>Opinión:</strong><br/>${escapeHtml(comment)}</div>
      </div>`,
      ctaLabel: "Ver producto en tienda",
      ctaUrl: productSlug ? `${siteUrl}/producto/${productSlug}` : siteUrl,
    }),
  });
}

export async function sendAbandonedCartReminderEmail({
  email,
  name,
  items,
  subtotal,
}: {
  email: string;
  name?: string | null;
  items: AbandonedCartItemSnapshot[];
  subtotal: number;
}): Promise<boolean> {
  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();
  const cartUrl = `${siteUrl}/carrito`;
  const greetingName = name?.trim() || "cliente";

  const rowsHtml = items
    .slice(0, 5)
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;color:#2E2A3B;">
          ${escapeHtml(item.name)}
        </td>
        <td align="center" style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;color:#5D5770;">
          x${item.quantity}
        </td>
        <td align="right" style="padding:8px 10px;border-bottom:1px solid #F0E8F2;font-size:13px;font-weight:700;color:#2E2A3B;">
          ${escapeHtml(formatCOP(item.price * item.quantity))}
        </td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #F0E8F2;border-radius:12px;overflow:hidden;">
    <thead>
      <tr style="background-color:#FAF5FB;">
        <th align="left" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Producto</th>
        <th align="center" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Cant.</th>
        <th align="right" style="padding:9px 10px;font-size:11px;text-transform:uppercase;color:#6D4BB8;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr style="background-color:#FFF5F9;">
        <td colspan="2" align="right" style="padding:10px;font-size:13px;font-weight:800;color:#31104C;">Subtotal guardado</td>
        <td align="right" style="padding:10px;font-size:14px;font-weight:800;color:#31104C;">${escapeHtml(formatCOP(subtotal))}</td>
      </tr>
    </tfoot>
  </table>
  <p style="margin:14px 0 0 0;font-size:12px;color:#6D4BB8;font-weight:600;">
    ${
      subtotal >= 90000
        ? "🎉 ¡Tu carrito ya califica para ENVÍO GRATIS!"
        : `🚚 Recuerda que en compras desde ${escapeHtml(formatCOP(90000))} tienes ENVÍO GRATIS a toda Colombia.`
    }
  </p>`;

  return sendEmailSafe({
    to: email,
    subject: `¡${greetingName}, dejaste productos esperándote en Alyshop!`,
    replyTo: adminEmail,
    html: renderEmailShell({
      badge: "Tu Carrito Te Espera",
      title: `¡Hola ${greetingName}! Tus productos siguen disponibles`,
      intro:
        "Guardamos los artículos que dejaste en tu carrito para que completes tu compra antes de que se agoten.",
      bodyHtml,
      ctaLabel: "Volver a mi carrito",
      ctaUrl: cartUrl,
    }),
  });
}

const BETA_ANDROID_PLAY_URL =
  "https://play.google.com/store/apps/details?id=co.alyshop.app";
const BETA_WEB_TESTING_URL =
  "https://play.google.com/apps/testing/co.alyshop.app";

export async function sendBetaTesterSignupEmails(input: {
  name: string;
  email: string;
  phone?: string;
  deviceNote?: string;
  rewardCode?: string;
}): Promise<boolean> {
  const adminEmail = getAdminNotificationEmail();
  const siteUrl = getPublicSiteUrl();

  const adminBodyHtml = `
  <div style="background-color:#FAF5FB;border:1px solid #EFE4F4;border-radius:14px;padding:16px 18px;font-size:13px;line-height:1.7;">
    <p style="margin:0;"><strong>Nombre:</strong> ${escapeHtml(input.name)}</p>
    <p style="margin:6px 0 0 0;"><strong>Correo Gmail para Google Play Console:</strong> <span style="color:#6D4BB8;font-weight:800;">${escapeHtml(input.email)}</span></p>
    ${input.phone ? `<p style="margin:6px 0 0 0;"><strong>WhatsApp:</strong> ${escapeHtml(input.phone)}</p>` : ""}
    ${input.deviceNote ? `<p style="margin:6px 0 0 0;"><strong>Celular / Comentario:</strong> ${escapeHtml(input.deviceNote)}</p>` : ""}
    ${input.rewardCode ? `<p style="margin:6px 0 0 0;"><strong>Código único enviado al cliente (5% OFF):</strong> <span style="color:#10B981;font-weight:800;">${escapeHtml(input.rewardCode)}</span></p>` : ""}
  </div>
  <p style="margin:14px 0 0 0;font-size:12px;color:#5D5770;">
    <strong>Acción pendiente:</strong> Ya le enviamos al cliente la plantilla con los dos enlaces de descarga y su código único. Ahora agrega este Gmail en <strong>Google Play Console → Prueba cerrada → Testers</strong> para habilitarle la descarga.
  </p>`;

  const rewardBlockHtml = input.rewardCode
    ? `
    <div style="margin-top:14px;background:linear-gradient(135deg,#FAF5FB,#FFF5F9);border:2px dashed #6D4BB8;border-radius:16px;padding:16px;text-align:center;">
      <p style="margin:0;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#6D4BB8;">
        Tu Código Exclusivo de Recompensa (5% OFF • Uso único)
      </p>
      <p style="margin:8px 0;font-size:22px;font-weight:900;letter-spacing:2px;color:#31104C;font-family:monospace;">
        ${escapeHtml(input.rewardCode)}
      </p>
      <p style="margin:0;font-size:11px;color:#5D5770;line-height:1.5;">
        Redímelo en tu cuenta (<a href="${siteUrl}/mi-cuenta" style="color:#6D4BB8;font-weight:700;">Billetera / Redimir</a>) o directamente en el checkout de <a href="${siteUrl}" style="color:#6D4BB8;font-weight:700;">alyshopoficial.com</a>. Se inactiva automáticamente al usarse.
      </p>
    </div>`
    : "";

  const userBodyHtml = `
  <div style="background-color:#FFF5F9;border:1px solid #F7D6E6;border-radius:16px;padding:18px;font-size:13px;line-height:1.7;color:#2E2A3B;">
    <p style="margin:0 0 8px 0;font-size:15px;color:#31104C;"><strong>¡Gracias por ser parte de la App Beta de alyshop! 💜</strong></p>
    <p style="margin:0 0 14px 0;">
      Registramos tu correo <strong>${escapeHtml(input.email)}</strong>. Aquí tienes tus accesos oficiales de descarga en Google Play para unirte al programa de prueba cerrada:
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0;">
      <tr>
        <td style="padding-bottom:10px;">
          <a href="${BETA_ANDROID_PLAY_URL}" style="display:block;text-align:center;background:linear-gradient(135deg,#6D4BB8,#F472A8);color:#FFFFFF;text-decoration:none;font-weight:800;font-size:13px;padding:13px 18px;border-radius:14px;">
            📱 Unirse y Descargar en Android (Google Play)
          </a>
        </td>
      </tr>
      <tr>
        <td>
          <a href="${BETA_WEB_TESTING_URL}" style="display:block;text-align:center;background-color:#FFFFFF;color:#6D4BB8;border:2px solid #6D4BB8;text-decoration:none;font-weight:800;font-size:13px;padding:11px 18px;border-radius:14px;">
            🌐 Unirse como Beta Tester desde la Web
          </a>
        </td>
      </tr>
    </table>

    <div style="margin-top:12px;background-color:#FFFFFF;border:1px solid #EFE4F4;border-radius:12px;padding:12px 14px;font-size:12px;color:#5D5770;">
      <strong style="color:#6D4BB8;">⏳ Activación manual en curso:</strong> Estamos agregando tu correo Gmail en Google Play Console en este momento. Si al abrir los enlaces todavía te aparece que la app no está disponible, espera unos minutos mientras activamos tu acceso e intenta de nuevo desde esa misma cuenta Gmail.
    </div>
  </div>
  ${rewardBlockHtml}`;

  const [adminSent, userSent] = await Promise.all([
    sendEmailSafe({
      to: adminEmail,
      replyTo: input.email,
      subject: `[Alyshop Beta] Agregar a Play Store: ${input.email}`,
      html: renderEmailShell({
        badge: "Nuevo Beta Tester",
        title: `${input.name} solicitó acceso Beta`,
        intro:
          "El sistema ya le respondió con los links de Google Play y su código único. Agrégalo en Play Console.",
        bodyHtml: adminBodyHtml,
        ctaLabel: "Ver Beta Testers en Admin",
        ctaUrl: `${siteUrl}/admin/beta-testers`,
      }),
    }),
    sendEmailSafe({
      to: input.email,
      replyTo: adminEmail,
      subject: "¡Bienvenido(a) a la App Beta de Alyshop! Tus enlaces y código exclusivo 🎁",
      html: renderEmailShell({
        badge: "Beta Tester Oficial",
        title: `¡Gracias por unirte, ${input.name}!`,
        intro:
          "Aquí tienes tus enlaces oficiales para descargar la app de alyshop en Android y tu cupón de regalo por acompañarnos en la Beta.",
        bodyHtml: userBodyHtml,
        ctaLabel: "Visitar tienda online alyshop",
        ctaUrl: siteUrl,
      }),
    }),
  ]);

  return adminSent || userSent;
}

export async function sendSingleUseCouponEmail({
  recipientEmail,
  coupon,
}: {
  recipientEmail: string;
  coupon: {
    code: string;
    discount_type: string;
    discount_value: number;
    min_order_amount?: number;
    expires_at?: string | null;
    description?: string | null;
  };
}): Promise<boolean> {
  const cleanEmail = recipientEmail.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) return false;

  const siteUrl = getPublicSiteUrl();
  const adminEmail = getAdminNotificationEmail();

  let benefitTitle = "";
  let benefitSubtitle = "";
  let redeemStepsHtml = "";

  if (coupon.discount_type === "free_shipping") {
    benefitTitle = "🚚 Envío GRATIS en tu compra";
    benefitSubtitle = "Válido por 1 único uso en toda la tienda Alyshop.";
    redeemStepsHtml = `
      <ol style="margin:0;padding-left:18px;color:#4b5563;font-size:13px;line-height:1.7;">
        <li>Entra a <a href="${escapeHtml(siteUrl)}" style="color:#db2777;font-weight:700;text-decoration:none;">alyshopoficial.com</a> o a la app de Alyshop e inicia sesión con este correo.</li>
        <li>Agrega tus productos favoritos al carrito y ve al finalizar compra (<strong>Checkout</strong>).</li>
        <li>Ingresa tu código <strong>${escapeHtml(coupon.code)}</strong> en el campo de cupón y disfruta de tu envío gratis.</li>
      </ol>
    `;
  } else if (coupon.discount_type === "wallet_credit") {
    benefitTitle = `💳 ${formatCOP(coupon.discount_value)} de regalo en tu Monedero Virtual`;
    benefitSubtitle = "Saldo real acumulable para usar en tus compras de Alyshop.";
    redeemStepsHtml = `
      <ol style="margin:0;padding-left:18px;color:#4b5563;font-size:13px;line-height:1.7;">
        <li>Inicia sesión en <a href="${escapeHtml(siteUrl)}/mi-cuenta" style="color:#db2777;font-weight:700;text-decoration:none;">alyshopoficial.com/mi-cuenta</a> o abre el botón <strong>Billetera / Redimir</strong> en la parte superior.</li>
        <li>Pega tu código <strong>${escapeHtml(coupon.code)}</strong> y presiona <strong>Redimir código</strong>.</li>
        <li>¡Listo! Los <strong>${formatCOP(coupon.discount_value)}</strong> quedarán cargados inmediatamente en tu Monedero Virtual para descontarlos en tu próximo pedido.</li>
      </ol>
    `;
  } else if (coupon.discount_type === "percent") {
    benefitTitle = `✨ ${coupon.discount_value}% DE DESCUENTO exclusivo`;
    benefitSubtitle = "Aplica una sola vez en tu próximo pedido en Alyshop.";
    redeemStepsHtml = `
      <ol style="margin:0;padding-left:18px;color:#4b5563;font-size:13px;line-height:1.7;">
        <li>Inicia sesión en <a href="${escapeHtml(siteUrl)}" style="color:#db2777;font-weight:700;text-decoration:none;">alyshopoficial.com</a> o en nuestra app Android.</li>
        <li>Elige tus productos favoritos y dirígete al carrito / Checkout.</li>
        <li>Aplica el código <strong>${escapeHtml(coupon.code)}</strong> antes de confirmar tu pedido para obtener el ${coupon.discount_value}% de descuento.</li>
      </ol>
    `;
  } else {
    benefitTitle = `🎁 ${formatCOP(coupon.discount_value)} DE DESCUENTO en tu compra`;
    benefitSubtitle = "Bono único y personal válido por una compra en Alyshop.";
    redeemStepsHtml = `
      <ol style="margin:0;padding-left:18px;color:#4b5563;font-size:13px;line-height:1.7;">
        <li>Entra a <a href="${escapeHtml(siteUrl)}" style="color:#db2777;font-weight:700;text-decoration:none;">alyshopoficial.com</a> o a nuestra app Android e inicia sesión.</li>
        <li>Agrega tus productos al carrito y abre el Checkout.</li>
        <li>Ingresa tu código <strong>${escapeHtml(coupon.code)}</strong> para descontar ${formatCOP(coupon.discount_value)} al instante.</li>
      </ol>
    `;
  }

  const extraConditions: string[] = [
    "Uso exclusivo: <strong>1 único uso</strong> (se desactiva automáticamente al redimirlo).",
  ];
  if (coupon.min_order_amount && coupon.min_order_amount > 0) {
    extraConditions.push(`Compra mínima requerida: <strong>${formatCOP(coupon.min_order_amount)}</strong>.`);
  }
  if (coupon.expires_at) {
    const expDate = new Date(coupon.expires_at).toLocaleDateString("es-CO", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    extraConditions.push(`Válido hasta: <strong>${escapeHtml(expDate)}</strong>.`);
  }

  const bodyHtml = `
    <div style="background:linear-gradient(135deg,#fff1f7,#f5f3ff);border:1px solid #f5d0fe;border-radius:16px;padding:22px;text-align:center;margin-bottom:20px;">
      <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#a21caf;">
        Tu regalo exclusivo Alyshop
      </p>
      <p style="margin:0 0 6px 0;font-size:20px;font-weight:800;color:#111827;">
        ${benefitTitle}
      </p>
      <p style="margin:0 0 16px 0;font-size:13px;color:#6b7280;">
        ${benefitSubtitle}
      </p>
      <div style="display:inline-block;background:#ffffff;border:2px dashed #ec4899;border-radius:14px;padding:12px 24px;">
        <span style="display:block;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#9d174d;margin-bottom:4px;">
          Código de un solo uso
        </span>
        <span style="font-family:monospace;font-size:24px;font-weight:900;letter-spacing:0.12em;color:#be185d;">
          ${escapeHtml(coupon.code)}
        </span>
      </div>
      ${
        coupon.description
          ? `<p style="margin:14px 0 0 0;font-size:12px;color:#6b7280;font-style:italic;">"${escapeHtml(coupon.description)}"</p>`
          : ""
      }
    </div>

    <div style="background:#ffffff;border:1px solid #f3e8ff;border-radius:14px;padding:18px;margin-bottom:16px;">
      <h2 style="margin:0 0 10px 0;font-size:14px;font-weight:800;color:#1f2937;">
        ¿Cómo redimir tu cupón?
      </h2>
      ${redeemStepsHtml}
    </div>

    <div style="background:#fdf4ff;border-left:4px solid #d946ef;border-radius:10px;padding:12px 14px;font-size:12px;color:#4a044e;">
      <p style="margin:0 0 6px 0;font-weight:700;">Condiciones de uso:</p>
      <ul style="margin:0;padding-left:16px;line-height:1.6;">
        ${extraConditions.map((line) => `<li>${line}</li>`).join("")}
      </ul>
    </div>
  `;

  return sendEmailSafe({
    to: cleanEmail,
    replyTo: adminEmail,
    subject: `🎁 ¡Tienes un cupón exclusivo de Alyshop! Código: ${coupon.code}`,
    html: renderEmailShell({
      badge: "Cupón Exclusivo",
      title: "¡Un regalo especial te espera en Alyshop! 💖",
      intro:
        "Hemos generado este cupón personal de un solo uso especialmente para ti. Aprovéchalo en papelería kawaii, cosméticos, perfumes y mucho más.",
      bodyHtml,
      ctaLabel:
        coupon.discount_type === "wallet_credit"
          ? "Redimir en mi Billetera Virtual"
          : "Ir a comprar en Alyshop",
      ctaUrl: coupon.discount_type === "wallet_credit" ? `${siteUrl}/mi-cuenta` : siteUrl,
    }),
  });
}

export async function sendBetaAppUpdateEmail(input: {
  name?: string;
  email: string;
  versionLabel?: string;
  customMessage?: string;
}): Promise<boolean> {
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) return false;

  const adminEmail = getAdminNotificationEmail();
  const friendlyName = input.name?.trim() || "Cliente Alyshop";
  const versionText = input.versionLabel?.trim() || "v1.3.0";
  const messageText =
    input.customMessage?.trim() ||
    "Ya está disponible una nueva actualización de la app Alyshop en Google Play con mejoras importantes: notificaciones push con foto del producto, sesión guardada y navegación más rápida.";

  const bodyHtml = `
  <div style="background-color:#FFF5F9;border:1px solid #F7D6E6;border-radius:16px;padding:18px;font-size:13px;line-height:1.7;color:#2E2A3B;">
    <p style="margin:0 0 8px 0;font-size:15px;color:#31104C;">
      <strong>¡Ya puedes actualizar la App de alyshop (${escapeHtml(versionText)})! 🚀</strong>
    </p>
    <p style="margin:0 0 14px 0;">
      ${escapeHtml(messageText)}
    </p>

    <div style="background-color:#FFFFFF;border:1px solid #EFE4F4;border-radius:12px;padding:14px 16px;margin-bottom:14px;font-size:12px;color:#4B5563;">
      <p style="margin:0 0 6px 0;font-weight:800;color:#6D4BB8;">¿Cómo actualizar en 10 segundos?</p>
      <ol style="margin:0;padding-left:18px;line-height:1.7;">
        <li>Abre el botón <strong>Actualizar en Google Play</strong> desde tu celular Android (asegúrate de tener iniciada tu cuenta <strong>${escapeHtml(cleanEmail)}</strong> en Play Store).</li>
        <li>Toca el botón verde <strong>Actualizar</strong>.</li>
        <li>Abre la app una vez para activar tus notificaciones y sesión guardada.</li>
      </ol>
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:10px 0;">
      <tr>
        <td style="padding-bottom:10px;">
          <a href="${BETA_ANDROID_PLAY_URL}" style="display:block;text-align:center;background:linear-gradient(135deg,#6D4BB8,#F472A8);color:#FFFFFF;text-decoration:none;font-weight:800;font-size:13px;padding:13px 18px;border-radius:14px;">
            📲 Actualizar App en Android (Google Play)
          </a>
        </td>
      </tr>
      <tr>
        <td>
          <a href="${BETA_WEB_TESTING_URL}" style="display:block;text-align:center;background-color:#FFFFFF;color:#6D4BB8;border:2px solid #6D4BB8;text-decoration:none;font-weight:800;font-size:13px;padding:11px 18px;border-radius:14px;">
            🌐 Abrir enlace de Prueba Cerrada en Web
          </a>
        </td>
      </tr>
    </table>
  </div>
  <p style="margin:14px 0 0 0;font-size:11px;color:#7A7590;text-align:center;">
    Si ya tienes la versión ${escapeHtml(versionText)} instalada o activaste las actualizaciones automáticas en Play Store, puedes omitir este mensaje. 💜
  </p>`;

  return sendEmailSafe({
    to: cleanEmail,
    replyTo: adminEmail,
    subject: `📲 ¡Actualiza tu App de Alyshop (${versionText}) en Google Play!`,
    html: renderEmailShell({
      badge: `Actualización ${versionText}`,
      title: `¡Hola, ${friendlyName}! Hay nueva versión disponible`,
      intro:
        "Como haces parte de nuestra prueba oficial en Google Play, ya puedes actualizar a la versión más reciente desde el mismo enlace de instalación.",
      bodyHtml,
      ctaLabel: "Ir a Google Play Store",
      ctaUrl: BETA_ANDROID_PLAY_URL,
    }),
  });
}
