import os
import asyncio
import logging
import torch
import aiosqlite
from aiogram import Bot, Dispatcher, types, F
from aiogram.filters import CommandStart, CommandObject
from aiogram.types import (
    InlineKeyboardMarkup, InlineKeyboardButton,
    ReplyKeyboardMarkup, KeyboardButton, FSInputFile
)
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from moviepy.editor import VideoFileClip

BOT_TOKEN = "9106470302:AAHu-znL9W2xEIT2NkEPOOcfgAES0sihUd4"
ADMIN_ID = 5256777474
SUPPORT_USER = "@fwgegs"

START_TOKENS = 5
REF_BONUS = 3
PRICE_TTS = 1
PRICE_CIRCLE = 2

SPONSOR_CHANNEL = None
SPONSOR_URL = "https://t.me"

logging.basicConfig(level=logging.INFO)
bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
local_file = "model_v4_ru.pt"
if not os.path.isfile(local_file):
    torch.hub.download_url_to_file(
        "https://models.silero.ai/models/tts/ru/v4_ru.pt" ,
        local_file
    )

model = torch.package.PackageImporter(local_file).load_pickle("tts_models", "model")
model.to(device)

VOICES = {
    "aidar": "👨 Айдар (Мужской)",
    "baya": "👩 Байя (Мягкий женский)",
    "kseniya": "👱‍♀️ Ксения (Дикторский)",
    "xenia": "👧 Ксюша (Звонкий)",
    "eugene": "🧔 Евгений (Глубокий мужской)"
}


class BotStates(StatesGroup):
    waiting_tts_text = State()
    waiting_video = State()
    waiting_broadcast = State()
    waiting_gift_id = State()


async def init_db():
    async with aiosqlite.connect("bot_database.db") as db:
        await db.execute(
            "CREATE TABLE IF NOT EXISTS users ("
            "user_id INTEGER PRIMARY KEY, "
            "username TEXT, "
            "tokens INTEGER DEFAULT 5, "
            "referrer_id INTEGER, "
            "referrals_count INTEGER DEFAULT 0)"
        )
        await db.commit()


async def get_user(user_id: int):
    async with aiosqlite.connect("bot_database.db") as db:
        async with db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)) as cursor:
            return await cursor.fetchone()


async def add_user(user_id: int, username: str, referrer_id: int = None):
    user = await get_user(user_id)
    if not user:
        async with aiosqlite.connect("bot_database.db") as db:
            await db.execute(
                "INSERT INTO users (user_id, username, tokens, referrer_id) VALUES (?, ?, ?, ?)",
                (user_id, username, START_TOKENS, referrer_id)
            )
            if referrer_id and referrer_id != user_id:
                await db.execute(
                    "UPDATE users SET tokens = tokens + ?, referrals_count = referrals_count + 1 WHERE user_id = ?",
                    (REF_BONUS, referrer_id)
                )
            await db.commit()
        return True
    return False


async def update_tokens(user_id: int, amount: int):
    async with aiosqlite.connect("bot_database.db") as db:
        await db.execute("UPDATE users SET tokens = tokens + ? WHERE user_id = ?", (amount, user_id))
        await db.commit()


def main_menu(user_id: int):
    kb = [
        [KeyboardButton(text="🎙 Озвучить текст"), KeyboardButton(text="⭕️ Видео в кружочек")],
        [KeyboardButton(text="👤 Профиль и Рефералы"), KeyboardButton(text="💎 Купить токены")],
        [KeyboardButton(text="🆘 Поддержка")]
    ]
    if user_id == ADMIN_ID:
        kb.append([KeyboardButton(text="⚙️ Админ-панель")])
    return ReplyKeyboardMarkup(keyboard=kb, resize_keyboard=True)


def voices_kb():
    buttons = [
        [InlineKeyboardButton(text=name, callback_data=f"voice_{code}")]
        for code, name in VOICES.items()
    ]
    return InlineKeyboardMarkup(inline_keyboard=buttons)


def admin_kb():
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="📊 Статистика", callback_data="admin_stats")],
        [InlineKeyboardButton(text="📢 Рассылка всем", callback_data="admin_broadcast")],
        [InlineKeyboardButton(text="🎁 Выдать токены по ID", callback_data="admin_gift")]
    ])


async def check_sub(user_id: int) -> bool:
    if not SPONSOR_CHANNEL or user_id == ADMIN_ID:
        return True
    try:
        member = await bot.get_chat_member(chat_id=SPONSOR_CHANNEL, user_id=user_id)
        return member.status in ["member", "administrator", "creator"]
    except Exception:
        return True


@dp.message(CommandStart())
async def cmd_start(message: types.Message, command: CommandObject, state: FSMContext):
    await state.clear()
    ref_id = None
    if command.args and command.args.isdigit():
        ref_id = int(command.args)

    is_new = await add_user(message.from_user.id, message.from_user.username or "NoName", ref_id)
    if is_new and ref_id:
        try:
            await bot.send_message(ref_id, f"🎉 По вашей ссылке зашел друг! Начислено +{REF_BONUS} токенов.")
        except Exception:
            pass

    welcome_text = (
        f"👋 Добро пожаловать в AI Voice & Circle Studio!\n\n"
        f"Я превращаю текст в студийную озвучку и делаю Telegram-кружочки из видео.\n\n"
        f"🎁 Вам начислено {START_TOKENS} бесплатных токенов!"
    )
    await message.answer(welcome_text, reply_markup=main_menu(message.from_user.id))
@dp.message(F.text == "👤 Профиль и Рефералы")
async def profile_handler(message: types.Message):
    user = await get_user(message.from_user.id)
    bot_info = await bot.get_me()
    ref_link = f"https://t.me{bot_info.username}?start={message.from_user.id}"

    text = (
        f"👤 Ваш личный кабинет\n\n"
        f"🆔 ID: {user[0]}\n"
        f"💰 Баланс: {user[2]} токенов\n"
        f"👥 Приглашено друзей: {user[4]}\n\n"
        f"🔗 Ваша реферальная ссылка:\n{ref_link}\n\n"
        f"Приглашайте друзей и получайте +{REF_BONUS} токенов за каждого!"
    )
    await message.answer(text)


@dp.message(F.text == "💎 Купить токены")
async def buy_handler(message: types.Message):
    text = (
        f"💎 Тарифы на пополнение баланса:\n\n"
        f"🔹 50 токенов — 149 ₽\n"
        f"🔹 150 токенов — 349 ₽ (Выгодно)\n"
        f"🔹 500 токенов — 890 ₽ (VIP)\n\n"
        f"Для пополнения напишите менеджеру: {SUPPORT_USER}\n"
        f"Укажите ваш ID: {message.from_user.id}"
    )
    await message.answer(text)


@dp.message(F.text == "🆘 Поддержка")
async def support_handler(message: types.Message):
    await message.answer(f"🛠 Техническая поддержка: {SUPPORT_USER}")


@dp.message(F.text == "🎙 Озвучить текст")
async def tts_start(message: types.Message, state: FSMContext):
    if not await check_sub(message.from_user.id):
        kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="📢 Подписаться", url=SPONSOR_URL)]])
        return await message.answer("❌ Подпишитесь на наш канал для доступа!", reply_markup=kb)

    user = await get_user(message.from_user.id)
    if user[2] < PRICE_TTS:
        return await message.answer(f"❌ Недостаточно токенов! Нужно: {PRICE_TTS}, у вас: {user[2]}.")

    await message.answer("🎭 Выберите голос диктора:", reply_markup=voices_kb())


@dp.callback_query(F.data.startswith("voice_"))
async def voice_selected(callback: types.CallbackQuery, state: FSMContext):
    voice_code = callback.data.split("_")[1]
    await state.update_data(voice=voice_code)
    await state.set_state(BotStates.waiting_tts_text)
    await callback.message.edit_text(
        f"✅ Выбран голос: {VOICES[voice_code]}\n\n"
        f"✍️ Отправьте текст для озвучки (до 800 символов):"
    )


@dp.message(BotStates.waiting_tts_text)
async def process_tts(message: types.Message, state: FSMContext):
    if not message.text:
        return await message.answer("⚠️ Отправьте именно текстовое сообщение.")
    if len(message.text) > 800:
        return await message.answer("⚠️ Текст слишком длинный! Максимум 800 символов.")

    data = await state.get_data()
    voice = data.get("voice", "xenia")
    wait_msg = await message.answer("⏳ Нейросеть синтезирует голос...")

    audio_path = f"tts_{message.from_user.id}.wav"
    try:
        model.save_wav(
            text=message.text,
            speaker=voice,
            sample_rate=48000,
            audio_path=audio_path
        )
        await update_tokens(message.from_user.id, -PRICE_TTS)
        await message.answer_voice(
            voice=FSInputFile(audio_path),
            caption=f"🎙 Озвучено: {VOICES[voice]}\nСписано: {PRICE_TTS} токен."
        )
    except Exception as e:
        await message.answer("❌ Ошибка генерации. Уберите сложные символы из текста.")
        logging.error(e)
    finally:
        await wait_msg.delete()
        if os.path.exists(audio_path):
            os.remove(audio_path)
        await state.clear()


@dp.message(F.text == "⭕️ Видео в кружочек")
async def circle_start(message: types.Message, state: FSMContext):
    if not await check_sub(message.from_user.id):
        kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="📢 Подписаться", url=SPONSOR_URL)]])
        return await message.answer("❌ Подпишитесь на канал для доступа!", reply_markup=kb)

    user = await get_user(message.from_user.id)
    if user[2] < PRICE_CIRCLE:
        return await message.answer(f"❌ Недостаточно токенов! Нужно: {PRICE_CIRCLE}, у вас: {user[2]}.")

    await state.set_state(BotStates.waiting_video)
    await message.answer("📹 Отправьте обычное видео (до 60 секунд и до 20 МБ):")


@dp.message(BotStates.waiting_video, F.video)
async def process_circle(message: types.Message, state: FSMContext):
    if message.video.duration > 60:
        return await message.answer("⚠️ Видео должно быть короче 60 секунд!")

    wait_msg = await message.answer("⏳ Рендеринг кружочка... Подождите 5-15 секунд.")
    in_path = f"in_{message.from_user.id}.mp4"
    out_path = f"out_{message.from_user.id}.mp4"

    try:
        file = await bot.get_file(message.video.file_id)
        await bot.download_file(file.file_path, in_path)

        clip = VideoFileClip(in_path)
        w, h = clip.size
        min_side = min(w, h)
        cropped = clip.crop(x_center=w / 2, y_center=h / 2, width=min_side, height=min_side)
        resized = cropped.resize((640, 640))
        resized.write_videofile(out_path, codec="libx264", audio_codec="aac", logger=None)
        clip.close()

        await update_tokens(message.from_user.id, -PRICE_CIRCLE)
        await message.answer_video_note(video_note=FSInputFile(out_path))
        await message.answer(f"✅ Готово! Списано {PRICE_CIRCLE} токена.")
    except Exception as e:
        await message.answer("❌ Не удалось обработать видео.")
        logging.error(e)
    finally:
        await wait_msg.delete()
        for p in [in_path, out_path]:
            if os.path.exists(p):
                os.remove(p)
        await state.clear()


@dp.message(F.text == "⚙️ Админ-панель")
async def admin_panel(message: types.Message):
    if message.from_user.id != ADMIN_ID:
        return
    await message.answer("🛠 Панель управления администратора:", reply_markup=admin_kb())


@dp.callback_query(F.data == "admin_stats")
async def admin_stats(callback: types.CallbackQuery):
    if callback.from_user.id != ADMIN_ID:
        return
    async with aiosqlite.connect("bot_database.db") as db:
        async with db.execute("SELECT COUNT(*), SUM(tokens) FROM users") as cursor:
            count, total_tokens = await cursor.fetchone()
            await callback.message.answer(
                f"📊 Статистика проекта:\n\n"
                f"👥 Всего пользователей: {count}\n"
                f"💰 Токенов на балансах: {total_tokens or 0}"
            )
    await callback.answer()


@dp.callback_query(F.data == "admin_gift")
async def admin_gift_start(callback: types.CallbackQuery, state: FSMContext):
    if callback.from_user.id != ADMIN_ID:
        return
    await state.set_state(BotStates.waiting_gift_id)
    await callback.message.answer("✍️ Введите ID и токены через пробел (пример: 5256777474 100):")
    await callback.answer()


@dp.message(BotStates.waiting_gift_id)
async def admin_gift_process(message: types.Message, state: FSMContext):
    try:
        uid, amount = map(int, message.text.split())
        await update_tokens(uid, amount)
        await message.answer(f"✅ Пользователю {uid} начислено {amount} токенов!")
        await bot.send_message(uid, f"🎁 Администратор начислил вам +{amount} токенов!")
    except Exception:
        await message.answer("❌ Неверный формат. Пример: 5256777474 50")
    finally:
        await state.clear()


@dp.callback_query(F.data == "admin_broadcast")
async def admin_broadcast_start(callback: types.CallbackQuery, state: FSMContext):
    if callback.from_user.id != ADMIN_ID:
        return
    await state.set_state(BotStates.waiting_broadcast)
    await callback.message.answer("📢 Отправьте сообщение для рассылки всем пользователям:")
    await callback.answer()


@dp.message(BotStates.waiting_broadcast)
async def admin_broadcast_process(message: types.Message, state: FSMContext):
    await state.clear()
    async with aiosqlite.connect("bot_database.db") as db:
        async with db.execute("SELECT user_id FROM users") as cursor:
            users = await cursor.fetchall()

    sent = 0
    for (uid,) in users:
        try:
            await message.copy_to(chat_id=uid)
            sent += 1
            await asyncio.sleep(0.05)
        except Exception:
            pass
    await message.answer(f"✅ Рассылка завершена! Доставлено: {sent} из {len(users)}.")


async def main():
    await init_db()
    await bot.delete_webhook(drop_pending_updates=True)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
