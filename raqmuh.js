import { jidNormalizedUser } from '@whiskeysockets/baileys';

export default {
  command: 'رقمه',
  description: 'كشف الرقم المتاح بالريبلاي وإرساله إلى خاص البوت',
  async execute(sock, msg, { prefix }) {
    const chatId = msg.key.remoteJid;

    const contextInfo =
      msg.message?.extendedTextMessage?.contextInfo ||
      msg.message?.imageMessage?.contextInfo ||
      msg.message?.videoMessage?.contextInfo ||
      msg.message?.documentMessage?.contextInfo ||
      msg.message?.audioMessage?.contextInfo ||
      msg.message?.stickerMessage?.contextInfo;

    const quotedParticipant = contextInfo?.participant;

    if (!quotedParticipant) {
      await sock.sendMessage(
        chatId,
        { text: `⚠️ اعمل ريبلاي على رسالة الشخص المطلوب ثم اكتب *${prefix}رقمه*.` },
        { quoted: msg }
      );
      return;
    }

    const normalized = jidNormalizedUser(quotedParticipant);
    let phoneNumber = null;
    let resolvedJid = normalized;

    if (normalized.endsWith('@s.whatsapp.net')) {
      phoneNumber = normalized.split('@')[0];
    } else if (normalized.endsWith('@lid')) {
      try {
        const mappedPn = await sock.signalRepository?.lidMapping?.getPNForLID?.(normalized);
        if (mappedPn) {
          const cleanPn = jidNormalizedUser(mappedPn);
          if (cleanPn.endsWith('@s.whatsapp.net')) {
            phoneNumber = cleanPn.split('@')[0];
            resolvedJid = cleanPn;
          }
        }
      } catch {}

      if (!phoneNumber && typeof sock.onWhatsApp === 'function') {
        try {
          const [info] = await sock.onWhatsApp(normalized);
          if (info?.jid && info.jid.endsWith('@s.whatsapp.net')) {
            phoneNumber = info.jid.split('@')[0];
            resolvedJid = info.jid;
          }
        } catch {}
      }
    }

    const botRawId = sock.user?.id || sock.authState?.creds?.me?.id;
    if (!botRawId) {
      await sock.sendMessage(
        chatId,
        { text: '❌ تعذر تحديد خاص البوت حالياً.' },
        { quoted: msg }
      );
      return;
    }

    const botDmJid = jidNormalizedUser(botRawId);
    const pushName = contextInfo?.pushName || 'غير متوفر';

    const reportText = phoneNumber
      ? `📲 *نتيجة فحص الرقم*\n\n• الاسم الظاهر: ${pushName}\n• الرقم: +${phoneNumber}\n• المعرّف: ${resolvedJid}\n• المصدر: ${chatId}`
      : `🔒 *تعذر استخراج الرقم*\n\n• الاسم الظاهر: ${pushName}\n• المعرّف الحالي: ${quotedParticipant}\n• السبب: الحساب يستخدم معرّف مخفي (LID) أو أن واتساب لا يشارك الرقم في هذه الحالة.`;

    await sock.sendMessage(botDmJid, { text: reportText });

    await sock.sendMessage(
      chatId,
      { text: '✅ تم إرسال نتيجة الفحص إلى خاص البوت.' },
      { quoted: msg }
    );
  }
};
