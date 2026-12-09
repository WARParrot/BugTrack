# BugTrack — нативный Android-клиент

Нативное приложение (Kotlin, мин. Android 8.0 / API 26, целевой API 36),
работающее с REST API [WARParrot/BugTrack](https://github.com/WARParrot/BugTrack) без изменений бэкенда.

## Экраны

| Экран | Что делает |
|---|---|
| Login | Адрес сервера + email/пароль. Сессия — cookie, сохраняется между запусками (`/auth/me` при старте) |
| Projects | Список проектов с числом участников |
| Queue | Очередь тикетов проекта, FAB «новый тикет» |
| New ticket | Заголовок, описание, шаги, приоритет (LOW…CRITICAL) |
| Ticket | Детали, статус/приоритет, комментарии (+отправка), действия: Взять / Фикс готов / На ревью / Закрыть / Переоткрыть / В архив |
| Notifications | Лента уведомлений, отметка о прочтении, переход к тикету |

Технически: 0 сторонних зависимостей (только AndroidX/Material), `HttpURLConnection` +
`org.json`, cookie-сессия через `CookieManager`. Никаких лишних разрешений, кроме `INTERNET`.

## Сборка

```bash
# требуется JDK 21+, Android SDK (ANDROID_HOME), Gradle 9.9.3+
gradle assembleDebug
# результат: app/build/outputs/apk/debug/app-debug.apk
```

Версии (проверены на актуальность, stable-канал): AGP 9.5.3 (Kotlin встроен, отдельный
плагин не нужен), Gradle 9.9.3, core-ktx 1.19.1, appcompat 1.8.0, material 1.14.0,
recyclerview 1.4.0. compileSdk 37 (требование AndroidX 1.19+), minSdk 26, targetSdk 36.

Готовый debug-APK лежит в `../artifacts/BugTrack-debug.apk` — устанавливается
напрямую («разрешить установку из неизвестных источников») или через `adb install`.

## Важно

- **HTTPS в проде обязателен.** `usesCleartextTraffic="true"` включён только для
  локальной отладки по http (localhost/тестовый сервер) — перед релизом убрать.
- Debug-сборка подписана debug-ключом; для Google Play нужен release-билд
  с вашим ключом (`gradle assembleRelease` + подпись).
- Сервер задаётся на экране входа — приложение работает с любым деплоем BugTrack.
- Пушей нет (по решению — позже); уведомления видны при открытии экрана «Уведомления».

## Проверено

- Сборка: `gradle assembleDebug` (AGP 9.5.3 / Gradle 9.9.3) — BUILD SUCCESSFUL,
  APK валиден (`aapt2 dump badging`, compileSdk 37).
- Живой прогон всего клиентского цикла против реального бэкенда (API-вызовы 1:1 с кодом приложения):
  register/login → /auth/me → /projects → очередь проекта → тикет → комментарий →
  assign/take → submit-fix (статусы OPEN → IN_PROGRESS → READY_FOR_REVIEW) →
  уведомления у адресата → logout (204) → сессия инвалидирована.
- Не проверено на реальном устройстве/эмуляторе (в окружении нет KVM/эмулятора) —
  UI-слой (layout, RecyclerView) проверен только компиляцией. Смоко-тест на телефоне:
  установить APK, указать адрес сервера, войти.
