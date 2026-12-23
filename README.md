# Silent Commands · V1

Open the GitHub Pages link in Safari on iPhone or a current desktop browser. Camera access needs HTTPS or localhost. An in-app preview might not support the camera. The single `index.html` bundles the camera model, code and styles.

## Add it to your home screen

- On iPhone, open the site in Safari. Tap **Share** (it may be under the page menu), then **Add to Home Screen**. If **Open as Web App** appears, turn it on, then tap **Add**.
- On Android, open the site in Chrome and tap **Install app** when available. You can also look in the Chrome menu for **Install app** or **Add to Home screen**.

After an online visit finishes caching the app, its camera and practice flow can open offline. Weather, news and public quotes still need a connection. The app caches its own files, not camera frames, contact data or lookup results.

## Use the app

1. Choose the words you want to train. YES and NO are required. Start with a few action words before trying the whole set.
2. Tap **Start camera**, allow access, and set a relaxed neutral pose. Record three samples of each word. For a sample, wait for **Go**, mouth the word without speaking, then relax again.
3. In Live mode, mouth a trained action word to preview that action. You can also select the action on screen. Fill in the contact, draft or event details first. Read the preview, then mouth **YES** to approve or **NO** to cancel. No clear YES, no action. The preview also cancels if tracking drops, inputs change, or the preview expires.

Supported action words: CALL, TEXT, EMAIL, CALENDAR, WEATHER, PHOTO, NEWS, INVESTMENTS. The old four-cue color demo is available separately as Color practice. The app learns individual mouth motions from your samples. It is not a general lip reader, and accuracy depends on the person, camera and lighting.

- Calls and editable text/email drafts use links to the native app. The page does not call or send on its own. Some iOS versions may ignore the SMS body, so the draft is also available to copy.
- Calendar creates a local `.ics` event file. Import it and add any guests yourself.
- Photos come from the open front camera and are not uploaded.
- Weather fetches from [Open-Meteo](https://open-meteo.com/). Approximate coordinates are sent only when chosen and permitted. The default uses Dallas, TX.
- News shows selected headlines from [Wikipedia Current events](https://en.wikipedia.org/wiki/Portal:Current_events).
- The watchlist uses public, potentially delayed quotes via [TradingView](https://www.tradingview.com/widget-docs/widgets/tickers/single-ticker/). Enter up to five exchange-prefixed symbols (for example `NASDAQ:AAPL`). It does not show personal holdings or balances. No bank or broker connection, trades, or payments.

The page never opens a microphone. Camera frames and practice samples are processed on the device. The page saves contacts and watchlist in this browser's storage, shared with other pages on the same origin. Use the in-app clear button to remove this data. Lookups contact the stated provider only after approval.

V1 changes the controls and workflow around the existing MediaPipe model. The embedded MediaPipe runtime is licensed under Apache 2.0; attribution and license are included in the HTML source.
