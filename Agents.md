# AI Agents Reference

This document provides a reference to AI agents used in the BarberWebApp-frontend project.

## Available Agents

The project uses [Kilo](https://kilo.ai/) as its AI-powered software engineering assistant.

## Project-Specific Guidelines

1. **Context Awareness**: Always inspect related services, stores, and i18n files before making changes.
2. **Conventions**: Follow existing Vue 3 Composition API patterns. Use `ref`/`computed`/`onMounted` and Pinia stores.
3. **Validation**: Prefer `npm run build` to verify changes; do not rely on uncommitted or cached module state during troubleshooting.
4. **Localization**: The admin interface ships **English, Malay and Simplified Chinese** — add every key to `src/locales/en.json`, `src/locales/ms.json` **and** `src/locales/zh.json` before using `$t()` in templates (vue-i18n falls back to English for a missing key). The language switchers (`LanguageChanger`, `SidebarAccount`, the BM/EN/中文 toggles on Login/Signup/Onboarding, `signup/LanguageStep`) list those three. **System notifications** are written in all five customer-app languages — `en` (required), `ms`, `zh`, `ta`, `bn` (`LANGUAGES` in `SystemNotificationsView.vue`, matching the backend's `NotificationTranslationService::SUPPORTED_LOCALES`); Tamil and Bangla are notification languages only, not interface languages.
5. **API Services**: Place endpoints in `src/services/*Service.js` files and call them from views; never call `axios` directly from a view.
6. **Broadcasting**: Use the shared Echo instance from `src/services/echo.js`; clean up listeners in `onUnmounted`.
7. **No Console Logs**: Remove debug `console.log` statements before completing a task.
8. **Component Imports**: Use the package's documented import style for third-party UI components (e.g., `@vuepic/vue-datepicker`). Do not change the import style without verifying the installed package version supports it.
9. **Customer Jobs**: Same rules as the shop app. `useServiceCart.js` is the one cart for a customer's bill (scan page, phone number, `JobCloseDialog`): at least one service is required, but a branch without services or a failed load falls back to a typed amount and never blocks a job. While a job runs, changes are saved to `/customer-job-services`; call `pause()` before closing the job. `JobCloseDialog` without a `cart` loads the job's saved services itself.
10. **Active Jobs**: `HomeView.vue` shows `active_jobs` of `/business-dashboard/{id}` (every open job of the business or chosen branch) and refreshes on the private channel `business-jobs.{businessId}` (`customer.job.started|completed|cancelled`).

## Maintenance

Update this document as project workflows or agent capabilities change.
