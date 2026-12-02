import { downloadContentFromMessage, jidNormalizedUser } from '@whiskeysockets/baileys';

// استخراج محتوى وسائط العرض لمرة واحدة من مختلف أشكال الرسائل المقتبسة
function unwrapViewOnce(quotedMessage) {
  if (!quotedMessage) return null;

  const viewOnceContainer =
    quotedMessage.viewOnceMessage?.message ||
    quotedMessage.viewOnceMessageV2?.message ||
    quotedMessage.viewOnceMessageV2Extension?.message ||
    quotedMessage.ephemeralMessage?.message ||
    quotedMessage;

  if (viewOnceContainer?.imageMessage?.viewOnce) {
    return { type: 'image', media: viewOnceContainer.imageMessage };
  }
  if (viewOnceContainer?.videoMessage?.viewOnce) {
    return { type: 'video', media: viewOnceContainer.videoMessage };
  }
  if (viewOnceContainer?.audioMessage?.viewOnce) {
    return { type: 'audio', media: viewOnceContainer.audioMessage };
  }

  if (quotedMessage.viewOnceMessage?.message?.imageMessage) {
    return { type: 'image', media: quotedMessage.viewOnceMessage.message.imageMessage };
  }
  if (quotedMessage.viewOnceMessage?.message?.videoMessage) {
    return { type: 'video', media: quotedMessage.viewOnceMessage.message.videoMessage };
  }
  if (quotedMessage.viewOnceMessage?.message?.audioMessage) {
    return { type: 'audio', media: quotedMessage.viewOnceMessage.message.audioMessage };
  }

  if (quotedMessage.viewOnceMessageV2?.message?.imageMessage) {
    return { type: 'image', media: quotedMessage.viewOnceMessageV2.message.imageMessage };
  }
  if (quotedMessage.viewOnceMessageV2?.message?.videoMessage) {
    return { type: 'video', media: quotedMessage.viewOnceMessageV2.message.videoMessage };
  }
  if (quotedMessage.viewOnceMessageV2?.message?.audioMessage) {
    return { type: 'audio', media: quotedMessage.viewOnceMessageV2.message.audioMessage };
  }

  return null;
}

export default {
  command: ['كشف', 'viewonce', 'vo'],
  description: 'كشف وسائط العرض لمرة واحدة بالريبلاي وإرسالها إلى خاص البوت',
  async execute(sock, msg, { prefix = '.' } = {}) {
    const chatId = msg.key.remoteJid;

    const contextInfo =
      msg.message?.extendedTextMessage?.contextInfo ||
      msg.message?.imageMessage?.contextInfo ||
      msg.message?.videoMessage?.contextInfo ||
      msg.message?.documentMessage?.contextInfo ||
      msg.message?.audioMessage?.contextInfo ||
      msg.message?.stickerMessage?.contextInfo;

    const quotedMessage = contextInfo?.quotedMessage;

    if (!quotedMessage) {
      await sock.sendMessage(
        chatId,
        { text: `⚠️ اعمل ريبلاي على رسالة عرض لمرة واحدة ثم اكتب *${prefix}كشف*.` },
        { quoted: msg }
      );
      return;
    }

    const extracted = unwrapViewOnce(quotedMessage);

    if (!extracted) {
      await sock.sendMessage(
        chatId,
        { text: '❌ الرسالة المردود عليها ليست من نوع «عرض لمرة واحدة» أو تم فتحها/حذف وسائطها.' },
        { quoted: msg }
      );
      return;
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
    const senderName =
      contextInfo?.pushName ||
      (contextInfo?.participant ? contextInfo.participant.split('@')[0] : 'غير معروف');
    const originalCaption = extracted.media?.caption
      ? `\n• النص المرفق: ${extracted.media.caption}`
      : '';
    const infoCaption = `👁️ *كشف وسائط العرض لمرة واحدة*\n\n• المرسل: ${senderName}\n• المصدر: ${chatId}${originalCaption}`;

    try {
      const stream = await downloadContentFromMessage(extracted.media, extracted.type);
      const chunks = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);

      if (!buffer.length) {
        throw new Error('Empty media buffer');
      }

      if (extracted.type === 'image') {
        await sock.sendMessage(botDmJid, {
          image: buffer,
          mimetype: extracted.media.mimetype || 'image/jpeg',
          caption: infoCaption
        });
      } else if (extracted.type === 'video') {
        await sock.sendMessage(botDmJid, {
          video: buffer,
          mimetype: extracted.media.mimetype || 'video/mp4',
          caption: infoCaption
        });
      } else if (extracted.type === 'audio') {
        await sock.sendMessage(botDmJid, { text: infoCaption });
        await sock.sendMessage(botDmJid, {
          audio: buffer,
          mimetype: extracted.media.mimetype || 'audio/ogg; codecs=opus',
          ptt: Boolean(extracted.media.ptt)
        });
      }

      await sock.sendMessage(
        chatId,
        { text: '✅ تم كشف الوسائط وإرسالها إلى خاص البوت.' },
        { quoted: msg }
      );
    } catch (err) {
      console.error('❌ ViewOnce Error:', err?.message || err);
      await sock.sendMessage(
        chatId,
        { text: '❌ تعذر تحميل أو فك تشفير الوسائط. تأكد من أن الوسائط لم تنتهِ صلاحيتها بعد.' },
        { quoted: msg }
      );
    }
  }
};