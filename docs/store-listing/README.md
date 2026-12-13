# Store listing translations

The extension name stays **Netflix Enhanced Controls** in every language.
The manifest uses `public/_locales/*/messages.json` for the localized name and
short description (the Chrome Web Store's title and summary). The default locale
is English. Vite copies these files into both browser builds.

The extension's interface translations and manual language preference remain in
`src/shared/i18n.ts`; these metadata files do not change the interface language.

## Descriptions and screenshots

Each row links to the complete store description and a 1280 × 800 PNG from the
Chromium build. The screenshots show the dual subtitle settings with a sample
language, 90% size and 55% background opacity. These files stay outside the
extension package.

| Package locale | Language | Description | Dual subtitles |
| --- | --- | --- | --- |
| `en` | English | [en.txt](en.txt) | [Screenshot](screenshots/dual-subtitles-en.png) |
| `zh_TW` | Traditional Chinese | [zh-TW.txt](zh-TW.txt) | [Screenshot](screenshots/dual-subtitles-zh-TW.png) |
| `zh_CN` | Simplified Chinese | [zh-CN.txt](zh-CN.txt) | [Screenshot](screenshots/dual-subtitles-zh-CN.png) |
| `ja` | Japanese | [ja.txt](ja.txt) | [Screenshot](screenshots/dual-subtitles-ja.png) |
| `ko` | Korean | [ko.txt](ko.txt) | [Screenshot](screenshots/dual-subtitles-ko.png) |
| `es` | Spanish | [es.txt](es.txt) | [Screenshot](screenshots/dual-subtitles-es.png) |
| `pt_BR` | Brazilian Portuguese | [pt-BR.txt](pt-BR.txt) | [Screenshot](screenshots/dual-subtitles-pt-BR.png) |
| `fr` | French | [fr.txt](fr.txt) | [Screenshot](screenshots/dual-subtitles-fr.png) |
| `de` | German | [de.txt](de.txt) | [Screenshot](screenshots/dual-subtitles-de.png) |
| `id` | Indonesian | [id.txt](id.txt) | [Screenshot](screenshots/dual-subtitles-id.png) |

Upload the updated extension package, then select each language in the Chrome
Web Store Developer Dashboard's **Store listing** page. Replace the entire
description to avoid duplicate text. Add the matching screenshot and review the
listing before submission.
Building locally does not update the published store page.

The descriptions cover both browser builds and identify the Chrome/Edge-only
Picture-in-Picture feature explicitly.

## Search terms

The [Microsoft Edge Add-ons search terms](search-terms.md) contain seven suggested
terms for each supported language, plus the dashboard's character and word
limits. Enter these separately in Partner Center's **Search terms** field.

Reference: [Chrome Web Store listing localization](https://developer.chrome.com/docs/webstore/cws-dashboard-listing#localize_your_listing).
