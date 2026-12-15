export const PRODUCTION_APP_ORIGIN = 'https://christmastree.equanimoustech.com';
export const SHARE_BRAND_TITLE = 'Christmas Tree Creator';
export const SHARE_BRAND_DESCRIPTION =
  'Create your free 3D Christmas tree, invite friends, decorate together and share Christmas wishes.';
export const SHARE_OG_IMAGE_URL = `${PRODUCTION_APP_ORIGIN}/christmas-tree-social-preview.webp`;

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getCanonicalAppOrigin() {
  if (typeof window !== 'undefined') {
    const hostname = String(window.location?.hostname || '').toLowerCase();
    if (
      import.meta.env.DEV &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return window.location.origin;
    }
  }
  return PRODUCTION_APP_ORIGIN;
}

export function buildInvitationUrl(shareId) {
  const cleanId = String(shareId || '').trim();
  if (!cleanId) return '';
  return `${getCanonicalAppOrigin()}/join/${encodeURIComponent(cleanId)}`;
}

export function buildOpenTreeUrl(shareId) {
  const cleanId = String(shareId || '').trim();
  if (!cleanId) return '';
  return `${getCanonicalAppOrigin()}/tree/${encodeURIComponent(cleanId)}`;
}

export function buildWhatsAppShareUrl(shareId) {
  const invitationUrl = buildInvitationUrl(shareId);
  if (!invitationUrl) return '';
  return `https://wa.me/?text=${encodeURIComponent(
    `${SHARE_BRAND_DESCRIPTION} Join my Christmas tree here: ${invitationUrl}`
  )}`;
}

export function buildInvitationMailtoUrl(shareId) {
  const invitationUrl = buildInvitationUrl(shareId);
  if (!invitationUrl) return '';
  const body = `${SHARE_BRAND_DESCRIPTION}\n\nJoin and decorate my Christmas tree here:\n${invitationUrl}`;
  return `mailto:?subject=${encodeURIComponent(
    SHARE_BRAND_TITLE
  )}&body=${encodeURIComponent(body)}`;
}

export function buildNativeSharePayload(shareId) {
  const invitationUrl = buildInvitationUrl(shareId);
  if (!invitationUrl) return null;
  return {
    title: SHARE_BRAND_TITLE,
    text: SHARE_BRAND_DESCRIPTION,
    url: invitationUrl,
  };
}

/**
 * Branded emerald-and-gold HTML email template for future server-side / provider email delivery.
 * Note: Client-side mailto: links support plain text only and cannot guarantee rich HTML rendering.
 */
export function buildInvitationEmailHtml(shareId) {
  const invitationUrl = buildInvitationUrl(shareId);
  const safeUrl = escapeHtml(invitationUrl);
  const safeTitle = escapeHtml(SHARE_BRAND_TITLE);
  const safeDescription = escapeHtml(SHARE_BRAND_DESCRIPTION);
  const safeOgImage = escapeHtml(SHARE_OG_IMAGE_URL);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#04110D;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#F7F3E9;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#04110D;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#071C16;border:1px solid rgba(214,173,67,0.38);border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:0;">
                <img src="${safeOgImage}" alt="${safeTitle}" width="600" style="display:block;width:100%;height:auto;border:0;" />
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:28px 28px 32px;">
                <h1 style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:#F5D78E;font-weight:600;">
                  ${safeTitle}
                </h1>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#E2ECE8;">
                  ${safeDescription}
                </p>
                <a href="${safeUrl}" style="display:inline-block;padding:13px 28px;border-radius:999px;background-color:#D6AD43;color:#061812;font-size:14px;font-weight:700;text-decoration:none;">
                  Join &amp; Decorate Together
                </a>
                <p style="margin:22px 0 0;font-size:12px;line-height:1.5;color:#8BA399;word-break:break-all;">
                  Or open this link: <a href="${safeUrl}" style="color:#F5D78E;text-decoration:underline;">${safeUrl}</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
