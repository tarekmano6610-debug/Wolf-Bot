import { jidNormalizedUser } from '@whiskeysockets/baileys';

export default {
  command: 'بروفايل',
  description: 'سحب صورة البروفايل بالريبلاي أو المنشن وإرسالها إلى خاص البوت',
  async execute(sock, msg, { prefix }) {
    const chatId = msg.key.remoteJid;

    const contextInfo =
      msg.message?.extendedTextMessage?.contextInfo ||
      msg.message?.imageMessage?.contextInfo ||
      msg.message?.videoMessage?.contextInfo ||
      msg.message?.documentMessage?.contextInfo ||
      msg.message?.audioMessage?.contextInfo ||
      msg.message?.stickerMessage?.contextInfo;

    const mentionedJid = contextInfo?.mentionedJid?.[0];
    const quotedParticipant = contextInfo?.participant;
    const senderJid = msg.key.participant || msg.key.remoteJid;

    const targetRaw = mentionedJid || quotedParticipant || senderJid;

    if (!targetRaw) {
      await sock.sendMessage(
        chatId,
        { text: `⚠️ استخدم *${prefix}بروفايل* بالمنشن (@شخص) أو بالريبلاي على رسالة.` },
        { quoted: msg }
      );
      return;
    }

    const targetJid = jidNormalizedUser(targetRaw);

    let profileUrl = null;
    try {
      profileUrl = await sock.profilePictureUrl(targetJid, 'image');
    } catch {
      try {
        profileUrl = await sock.profilePictureUrl(targetJid, 'preview');
      } catch {
        profileUrl = null;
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
    const displayName = contextInfo?.pushName || targetJid.split('@')[0];

    if (!profileUrl) {
      await sock.sendMessage(botDmJid, {
        text: `🖼️ *فحص صورة البروفايل*\n\n• المستخدم: ${displayName}\n• المعرّف: ${targetJid}\n• الحالة: لا توجد صورة بروفايل أو الصورة مخفية بسبب إعدادات الخصوصية.`
      });

      await sock.sendMessage(
        chatId,
        { text: '🔒 تعذر جلب صورة البروفايل (مخفية أو غير موجودة)، وتم إرسال التفاصيل لخاص البوت.' },
        { quoted: msg }
      );
      return;
    }

    await sock.sendMessage(botDmJid, {
      image: { url: profileUrl },
      caption: `🖼️ *صورة البروفايل*\n\n• المستخدم: ${displayName}\n• المعرّف: ${targetJid}\n• المصدر: ${chatId}`
    });

    await sock.sendMessage(
      chatId,
      { text: '✅ تم إرسال صورة البروفايل إلى خاص البوت.' },
      { quoted: msg }
    );
  }
};
