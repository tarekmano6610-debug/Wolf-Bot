import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser
} from '@whiskeysockets/baileys';

import P from 'pino';
import readline from 'readline';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { config } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_DIR = path.join(__dirname, 'session');
const PLUGINS_DIR = path.join(__dirname, 'plugins');
const DATABASE_DIR = path.join(__dirname, 'database');

for (const dir of [SESSION_DIR, PLUGINS_DIR, DATABASE_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]:', err?.message || err);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]:', reason);
});

const commands = new Map();

async function loadPlugins() {
  commands.clear();
  const files = fs.readdirSync(PLUGINS_DIR).filter((file) => file.endsWith('.js'));

  for (const file of files) {
    try {
      const filePath = path.join(PLUGINS_DIR, file);
      const fileUrl = `${pathToFileURL(filePath).href}?update=${Date.now()}`;
      const mod = await import(fileUrl);
      const plugin = mod.default;

      if (!plugin || !plugin.command || typeof plugin.execute !== 'function') {
        console.warn(`⚠️ تم تخطي الملف ${file}: بنية الأمر غير مكتملة.`);
        continue;
      }

      const cmdList = Array.isArray(plugin.command) ? plugin.command : [plugin.command];
      for (const cmd of cmdList) {
        commands.set(cmd.trim().toLowerCase(), plugin);
      }
    } catch (err) {
      console.error(`❌ خطأ أثناء تحميل الإضافة ${file}:`, err.message);
    }
  }

  console.log(`📦 تم تحميل ${commands.size} أمر بنجاح.`);
}

function askQuestion(questionText) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      resolve('');
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question(questionText, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function extractMessageBody(message) {
  if (!message) return '';
  return (
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    ''
  );
}

function isOwnerUser(senderJid, botJid) {
  const cleanSender = jidNormalizedUser(senderJid || '').split('@')[0];
  const cleanBot = jidNormalizedUser(botJid || '').split('@')[0];

  if (cleanSender && cleanBot && cleanSender === cleanBot) return true;

  const normalizedOwners = (config.owner || []).map((num) =>
    String(num).replace(/\D/g, '')
  );
  return normalizedOwners.includes(cleanSender);
}

let isConnecting = false;
let pairingRequested = false;

async function startBot() {
  if (isConnecting) return;
  isConnecting = true;

  try {
    await loadPlugins();

    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }

    const sock = makeWASocket({
      version,
      auth: state,
      logger: P({ level: 'silent' }),
      printQRInTerminal: false,
      browser: [config.name, 'Chrome', config.version],
      syncFullHistory: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false
    });

    const botStartTime = Math.floor(Date.now() / 1000);

    sock.ev.on('creds.update', saveCreds);

    if (!state.creds.registered && !pairingRequested) {
      pairingRequested = true;
      setTimeout(async () => {
        try {
          let number = String(config.pairingNumber || '').replace(/\D/g, '');
          if (!number) {
            const input = await askQuestion('📱 اكتب رقم واتساب بكود الدولة بدون +: ');
            number = input.replace(/\D/g, '');
          }

          if (!number) {
            console.error('❌ لم يتم إدخال رقم للربط. ضع الرقم في config.js أو متغير PAIRING_NUMBER ثم أعد التشغيل.');
            pairingRequested = false;
            return;
          }

          const code = await sock.requestPairingCode(number);
          console.log(`\n🔑 كود الربط الخاص بك: ${code}\n`);
        } catch (err) {
          pairingRequested = false;
          console.error('❌ فشل طلب كود الربط:', err?.message || err);
        }
      }, 2500);
    }

    sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
      if (connection === 'open') {
        isConnecting = false;
        pairingRequested = false;
        console.log(`🐺 ${config.name} متصل ويعمل بنجاح!`);
      }

      if (connection === 'close') {
        isConnecting = false;
        const status = lastDisconnect?.error?.output?.statusCode;

        if (status !== DisconnectReason.loggedOut) {
          console.log('🔄 انقطع الاتصال، جاري إعادة المحاولة بعد 4 ثوانٍ...');
          setTimeout(() => startBot(), 4000);
        } else {
          console.log('⚠️ تم تسجيل الخروج من الجلسة. احذف مجلد session وأعد الربط.');
        }
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        try {
          if (!msg?.message || msg.key.remoteJid === 'status@broadcast') continue;

          const msgTimestamp = Number(msg.messageTimestamp || 0);
          if (msgTimestamp && msgTimestamp < botStartTime - 5) continue;

          const body = extractMessageBody(msg.message).trim();
          if (!body.startsWith(config.prefix)) continue;

          const withoutPrefix = body.slice(config.prefix.length).trim();
          if (!withoutPrefix) continue;

          const parts = withoutPrefix.split(/\s+/);
          const commandName = parts[0].toLowerCase();
          const args = parts.slice(1);

          const plugin = commands.get(commandName);
          if (!plugin) continue;

          const chatId = msg.key.remoteJid;
          const isGroup = chatId.endsWith('@g.us');
          const senderJid = isGroup
            ? (msg.key.participant || msg.key.remoteJid)
            : (msg.key.fromMe ? sock.user?.id : msg.key.remoteJid);

          const botJid = sock.user?.id || sock.authState?.creds?.me?.id || '';
          const isOwner = isOwnerUser(senderJid, botJid);

          if (msg.key.fromMe && !isOwner) continue;

          if (plugin.owner && !isOwner) {
            await sock.sendMessage(
              chatId,
              { text: '🔒 هذا الأمر مخصص لمالك البوت فقط.' },
              { quoted: msg }
            );
            continue;
          }

          if (plugin.group && !isGroup) {
            await sock.sendMessage(
              chatId,
              { text: '⚠️ هذا الأمر يعمل داخل المجموعات فقط.' },
              { quoted: msg }
            );
            continue;
          }

          await plugin.execute(sock, msg, {
            args,
            text: args.join(' '),
            prefix: config.prefix,
            isOwner,
            isGroup,
            senderJid,
            commands
          });
        } catch (err) {
          console.error('❌ خطأ أثناء معالجة رسالة:', err?.message || err);
        }
      }
    });
  } catch (err) {
    isConnecting = false;
    console.error('❌ خطأ في تشغيل البوت:', err?.message || err);
    setTimeout(() => startBot(), 5000);
  }
}

startBot();
