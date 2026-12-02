import { config } from '../config.js';

export default {
  command: ['منيو', 'اوامر'],
  description: 'عرض قائمة أوامر البوت',
  async execute(sock, msg, { prefix, commands }) {
    const chatId = msg.key.remoteJid;
    const seen = new Set();
    const lines = [];

    for (const plugin of commands.values()) {
      if (seen.has(plugin)) continue;
      seen.add(plugin);
      const mainCmd = Array.isArray(plugin.command) ? plugin.command[0] : plugin.command;
      const desc = plugin.description ? ` — ${plugin.description}` : '';
      lines.push(`• *${prefix}${mainCmd}*${desc}`);
    }

    await sock.sendMessage(
      chatId,
      {
        text: `🐺 *${config.name}*\n\n📋 *قائمة الأوامر:*\n${lines.join('\n')}`
      },
      { quoted: msg }
    );
  }
};
