# Silent Commands · V1

Open the GitHub Pages link in Safari on iPhone or a current desktop browser. Camera access needs HTTPS or localhost. An in-app preview might not support the camera. The single `index.html` bundles the camera model, code and styles.

## Add it to your home screen

- On iPhone, open the site in Safari. Tap **Share** (it may be under the page menu), then **Add to Home Screen**. If **Open as Web App** appears, turn it on, then tap **Add**.
- On Android, open the site in Chrome and tap **Install app** when available. You can also look in the Chrome menu for **Install app** or **Add to Home screen**.

After an online visit finishes caching the app, its camera and practice flow can open offline. Weather, news and public quotes still need a connection. The app caches its own files, not camera frames, contact data or lookup results.

## Use the app

- **Quick start:** Pick any action on screen, no camera or practice needed except for PHOTO. Start the camera if you want to try silent commands. After a brief neutral pose, synthetic starter shapes can suggest matches; their accuracy on real people is untested. Use the menu if they miss.
- **Train for accuracy:** Select words, start your camera and set a neutral pose. Record three samples per word. Wait for Go, mouth the word and return to relaxed lips. You can stop practice at any time and use the same action menu.
- All actions show a frozen preview. Tap **Yes, approve**, or use a clear trained silent YES. Starter or partial guesses never approve anything on their own. Camera suggestions may appear with only part of your face visible if enough landmarks remain; if your lips or eyes are out of view, use the menu. Confirmed usable camera samples refine matches in the current tab only.

Supported action words: CALL, TEXT, EMAIL, CALENDAR, NAVIGATE, MUSIC, NOTE, REMINDER, WEATHER, PHOTO, NEWS, INVESTMENTS. The old four-cue Color practice is still available under optional camera practice.

- CALL and TEXT open Phone or Messages; SMS prefill can vary. EMAIL opens Gmail compose with a default mail-app fallback. Nothing sends on its own.
- CALENDAR pre-fills a Google Calendar event and offers an `.ics` file. REMINDER opens a 15-minute calendar event draft; add your notification and save it in Google Calendar. The app does not read your calendar or choose a Google account.
- NAVIGATE goes to a locally saved destination in Google Maps. MUSIC opens a locally saved Spotify, Apple Music or YouTube link. NOTE copies or exports the current text without saving or syncing to a notes account.
- Photos come from the open front camera and are not uploaded.
- Weather fetches from [Open-Meteo](https://open-meteo.com/). Approximate coordinates are sent only when chosen and permitted. The default uses Dallas, TX.
- News shows selected headlines from [Wikipedia Current events](https://en.wikipedia.org/wiki/Portal:Current_events).
- The watchlist uses public, potentially delayed quotes via [TradingView](https://www.tradingview.com/widget-docs/widgets/tickers/single-ticker/). Enter up to five exchange-prefixed symbols (for example `NASDAQ:AAPL`). It does not show personal holdings or balances. No bank or broker connection, trades, or payments.

The page never opens a microphone. Camera frames and practice samples are processed on the device. The page saves contacts, watchlist, the saved destination and the saved music link in this browser's storage, shared with other pages on the same origin. Use the in-app clear button to remove this data. Lookups contact the stated provider only after approval.

V1 changes the controls and workflow around the existing MediaPipe model. The embedded MediaPipe runtime is licensed under Apache 2.0; attribution and license are included in the HTML source.
